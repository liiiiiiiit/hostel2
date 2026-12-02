// Full database/API/recovery exercise. Always creates its own private temporary
// sandbox; accepts no database, media, endpoint, or credential argument.
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, lstat, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { createClient } from '@libsql/client';
import { addCalendarDays, yerevanToday } from '../src/utils/dates.ts';
import { exportSnapshot } from '../server/backups.ts';
import { snapshotFingerprint } from '../server/backup-files.ts';

const qa24 = process.argv.length === 3 && process.argv[2] === '--qa24';
if (process.argv.length !== 2 && !qa24) throw Error('Harness accepts only the fixed --qa24 synthetic dataset, never external targets');
const root = await mkdtemp(tmpdir() + '/yh-task14-ecosystem-');
const clean = { PATH: process.env.PATH, LANG: 'C.UTF-8', DOTENV_CONFIG_PATH: root + '/absent.env', DOTENV_CONFIG_QUIET:'true', NO_PROXY:'127.0.0.1,localhost', no_proxy:'127.0.0.1,localhost', NODE_USE_ENV_PROXY:'0' };
const source = { ...clean, APP_ENV: 'testing', NODE_ENV: 'test', DEMO_MODE: 'false', DEMO_TOOLS_ENABLED: 'true',
  DEMO_SANDBOX_ROOT: root, DEMO_DIRECTORY: root + '/demo', DATABASE_URL: 'file:' + root + '/staging.db',
  MEDIA_STORAGE: 'local', MEDIA_DIRECTORY: root + '/uploads', NOTIFICATION_DELIVERY: 'disabled',
  BACKUP_DIRECTORY: root + '/backups', BACKUP_ENCRYPTION_KEY: randomBytes(32).toString('base64'), HOST: '127.0.0.1' };
const recovery = { ...source, DEMO_TOOLS_ENABLED: 'false', DATABASE_URL: 'file:' + root + '/recovery/restore.db', MEDIA_DIRECTORY: root + '/recovery/media' };
const execute = promisify(execFile);
const children = new Set();
const sha256 = data => createHash('sha256').update(data).digest('hex');
const evidence = {};
const startedAt = Date.now();
let stage = 'setup';

async function run(label, file, args, env = source, expectedFailure = false) {
  try {
    const result = await execute(file, args, { env, timeout: qa24 ? 240_000 : 120_000, maxBuffer: 8 * 1024 * 1024 });
    if (expectedFailure) throw Error(label + ': expected rejection, got success');
    return result.stdout;
  } catch (error) {
    if (expectedFailure && typeof error.code === 'number' && error.code !== 0) return { exit: error.code };
    // Child output can contain private fixture identifiers; never echo it.
    throw Error(label + ': subprocess failed (exit ' + (error.code ?? 'unknown') + ')');
  }
}
const cli = (label, args, env = source, failure = false) => run(label, process.execPath, ['--import', 'tsx', ...args], env, failure);
const json = text => JSON.parse(text.trim());

async function server(env) {
  const socket = createServer();
  await new Promise(resolve => socket.listen(0, '127.0.0.1', resolve));
  const port = socket.address().port;
  await new Promise(resolve => socket.close(resolve));
  const origin = 'http://127.0.0.1:' + port;
  const child = spawn(process.execPath, ['--import', 'tsx', 'server/dev.ts'], {
    env: { ...env, APP_URL: origin, PORT: String(port), SERVE_BUILT_CLIENT: 'true', DISABLE_HMR: 'true', DEMO_TOOLS_ENABLED: 'false' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  children.add(child);
  child.stderr.resume();
  await new Promise((resolve, reject) => {
    let output = '';
    const timer = setTimeout(() => { cleanup(); reject(Error('Loopback app startup timeout')); }, 30_000);
    const ready = chunk => { output += chunk.toString(); if (output.includes('server ready')) { cleanup(); resolve(); } };
    const exited = () => { cleanup(); reject(Error('Loopback app exited at startup')); };
    const cleanup = () => { clearTimeout(timer); child.stdout.off('data', ready); child.off('exit', exited); };
    child.stdout.on('data', ready); child.once('exit', exited);
  });
  child.stdout.resume();
  return { origin, child };
}
async function stop(app) {
  const child = app.child;
  if (child.exitCode === null && child.signalCode === null) {
    const exited = once(child, 'exit'); child.kill('SIGTERM');
    const deadline = setTimeout(() => child.kill('SIGKILL'), 4000);
    try { await exited; } finally { clearTimeout(deadline); }
  }
  children.delete(child);
}
function browserSession(app, initialCookie = '', shell = false) {
  let cookie = initialCookie;
  return {
    get cookie() { return cookie; },
    async get(path, extraHeaders = {}) {
      const response = await fetch(app.origin + path, { headers: { Cookie: cookie, ...extraHeaders }, signal: AbortSignal.timeout(20_000) });
      assert.equal(response.status, 200, 'state GET');
      return response.json();
    },
    async state() { return (await this.get('/api/app')).state; },
    async action(action, args, expectSuccess = true) {
      const r = await fetch(app.origin + '/api/app', { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json', 'X-Requested-With': 'YerevanHub', Origin: app.origin, ...(shell?{'X-Admin-Workspace':'shell'}:{}) },
        body: JSON.stringify({ action, args }), signal: AbortSignal.timeout(20_000) });
      if (r.headers.get('set-cookie')) cookie = r.headers.get('set-cookie').split(';')[0];
      const data = await r.json();
      assert.equal(data.success, expectSuccess, action + ' unexpected outcome (HTTP ' + r.status + ')');
      return data;
    },
  };
}
async function counts(env) {
  const db = createClient({ url: env.DATABASE_URL });
  try {
    const tables = ['users','user_credentials','properties','room_types','bookings','rental_inquiries','job_postings','job_applications','tour_listings','tour_bookings','service_listings','service_requests','reviews','coupons','articles','media_assets','job_seeker_documents','demo_records',...(qa24?['job_seeker_profiles','rental_owner_accounts','service_provider_accounts','finance_entries','outbox']:[])];
    const result = {};
    for (const table of tables) result[table] = Number((await db.execute('SELECT COUNT(*) AS n FROM ' + table)).rows[0].n);
    return result;
  } finally { db.close(); }
}
async function schema(env) {
  const result = json(await cli('db:check', ['scripts/database.ts', 'check'], env));
  assert.equal(result.schemaReady, true); assert.equal(result.foreignKeyViolations, 0);
  assert.deepEqual(result.integrity.map(row => row.integrity_check), ['ok']);
  const readiness = Object.fromEntries(['releaseReadiness','centralAdmin','serviceProviders','rentalOwners','moderation','recruitment','jobSeekers','authorization','mediaCleanup'].map(key => [key, result[key]]));
  assert.ok(Object.values(readiness).every(Boolean));
  assert.ok(Object.values(result.providers.orphanedRows).every(value => value === 0));
  return { schemaReady: result.schemaReady, versions: result.versions.map(v => v.version), foreignKeyViolations: result.foreignKeyViolations, integrity: result.integrity.map(row => row.integrity_check), missingTables: result.missingTables, missingIndexes: result.missingIndexes, indexes: result.indexes, readiness, providerOrphans: result.providers.orphanedRows };
}
async function snapshot(env) {
  const previous = { ...process.env };
  for (const k of Object.keys(process.env)) delete process.env[k];
  Object.assign(process.env, env);
  const db = createClient({ url: env.DATABASE_URL, intMode: 'bigint' });
  try {
    const data = await exportSnapshot(db);
    return { fingerprint: snapshotFingerprint(data), tables: data.tables.length, rows: data.tables.reduce((n, t) => n + t.rows.length, 0), assets: data.assets.length, extraFiles: data.extraFiles?.length ?? 0 };
  } finally { db.close(); for (const k of Object.keys(process.env)) delete process.env[k]; Object.assign(process.env, previous); }
}

try {
  stage = 'seed';
  const seedArgs = ['scripts/demo.ts','seed','--init','--seed',qa24?'task24-full-ecosystem':'task14-complete-ecosystem'];
  if(qa24){const config={counts:{managers:10,hostels:20,roomTypes:80,travelers:200,rentals:100,rentalInquiries:100,employers:30,applicants:200,jobs:100,jobApplications:300,tourProviders:20,tours:50,tourBookings:150,services:100,serviceRequests:150,reservations:300,articles:50,reviews:100,coupons:20}};await writeFile(root+'/config.json',JSON.stringify(config),{mode:0o600});seedArgs.push('--config',root+'/config.json');evidence.requested=config.counts;}
  const seeded = json(await cli('demo seed', seedArgs));
  assert.equal(seeded.imported, true);
  const replay = json(await cli('demo replay', ['scripts/demo.ts','seed','--batch',seeded.id]));
  assert.equal(replay.imported, false);
  const validated = json(await cli('demo validation', ['scripts/demo.ts','validate','--batch',seeded.id]));
  assert.equal(validated.valid, true);
  evidence.seed = { counts: seeded.counts, trackedRecords: seeded.trackedRecords, physicalInventory: seeded.physicalInventory, replayImported: replay.imported, validated: validated.valid };
  evidence.initialSchema = await schema(source);
  evidence.before = await counts(source);
  if(qa24)console.error('QA24 validated large synthetic seed');
  stage = 'repeated migration';
  const migrationBefore = await snapshot(source);
  for (let run = 0; run < 2; run++) {
    const migrated = json(await cli('repeat db:migrate', ['scripts/database.ts','migrate']));
    assert.equal(migrated.migrated, true);
    assert.deepEqual(migrated.versions, [1,2,3]);
  }
  assert.deepEqual(await snapshot(source), migrationBefore, 'repeated migrations must preserve every row and file');
  const future = { ...source, DEMO_TOOLS_ENABLED: 'false', DATABASE_URL: 'file:' + root + '/future.db', MEDIA_DIRECTORY: root + '/future-media' };
  await cli('future-schema fixture initialization', ['scripts/database.ts','migrate'], future);
  const futureClient = createClient({ url: future.DATABASE_URL });
  try { await futureClient.execute({ sql: 'INSERT INTO schema_migrations(version,applied_at) VALUES(?,?)', args: [4, new Date().toISOString()] }); }
  finally { futureClient.close(); }
  const futureBefore = await snapshot(future);
  const unsupported = await cli('future schema refusal', ['scripts/database.ts','migrate'], future, true);
  assert.deepEqual(await snapshot(future), futureBefore, 'unsupported version must not rewrite the source');
  evidence.migrations = { repeatRuns: 2, versions: [1,2,3], unchangedFingerprint: true, newerSchemaRejectExit: unsupported.exit, newerSchemaUnchanged: true };

  stage = 'actual API operations';
  await run('initial frontend build', 'npm', ['run','build'], clean);
  let web = await server(source);
  const publicSession = browserSession(web), initial = await publicSession.state();
  let admin, manifest, readSql, secondary;
  if(qa24){
    const bootstrap=JSON.parse(await readFile(source.DEMO_DIRECTORY+'/bootstrap.demo-manifest.json','utf8'));
    manifest=JSON.parse(await readFile(source.DEMO_DIRECTORY+'/'+seeded.id+'.demo-manifest.json','utf8')).accounts;
    admin=browserSession(web,'',true);await admin.action('login',[bootstrap.email,bootstrap.password]);
    readSql=async(sql,args=[])=>{const db=createClient({url:source.DATABASE_URL});try{return (await db.execute({sql,args})).rows;}finally{db.close();}};
    const secondEmail='qa24.second-admin@example.test',pass=randomBytes(24).toString('base64url');secondary=browserSession(web);const r=await secondary.action('registerTraveler',['SYNTHETIC second administrator',secondEmail,null,pass]);
    const row=(await admin.get('/api/admin/account-access')).accounts.find(a=>a.id===r.state.currentUser.id);assert(row);
    await admin.action('setAccountAccess',[{id:row.id,version:row.version,role:'admin',isActive:true,assignedHostelIds:[],reason:'SYNTHETIC second administrator'}]);secondary=browserSession(web,'',true);await secondary.action('login',[secondEmail,pass]);assert.equal((await secondary.get('/api/app',{'X-Admin-Workspace':'shell'})).state.currentUser.role,'admin');
    const travelers=manifest.filter(a=>a.role==='traveler');
    // Generator recipes deliberately cap derived owner capabilities at 10/5.
    // Fill the remaining target with supported administrator actions, not direct SQL writes.
    const rentalExtra=travelers.filter(a=>!a.capabilities?.includes('rental_owner')).slice(0,40);
    const serviceExtra=travelers.filter(a=>!a.capabilities?.includes('service_provider')).slice(0,25);
    for(const a of rentalExtra)await admin.action('grantRentalOwner',[{userId:a.id,status:'active',reason:'SYNTHETIC QA24 authorization'}]);
    for(const a of serviceExtra)await admin.action('grantServiceProvider',[{userId:a.id,businessName:'SYNTHETIC QA24 business',reason:'SYNTHETIC QA24 authorization'}]);
    const total=await counts(source);assert.equal(total.rental_owner_accounts,50);assert.equal(total.service_provider_accounts,30);assert.equal(total.job_seeker_profiles,200);assert.equal(Number((await readSql("SELECT COUNT(*) AS n FROM users WHERE role='admin' AND is_active=1"))[0].n),2);
    evidence.expandedAccounts={admins:2,rentalOwners:total.rental_owner_accounts,serviceProviders:total.service_provider_accounts,jobSeekerProfiles:total.job_seeker_profiles,extraCapabilityGrants:rentalExtra.length+serviceExtra.length,method:'validated generator plus actual admin API grants'};
    console.error('QA24 target account capabilities verified');
  }
  const email = 'task14.actual-api@example.test', password = randomBytes(24).toString('base64url');
  const name = 'QA14 فارسی English Русский Հայերեն';
  const account = browserSession(web);
  const registration = await account.action('registerTraveler', ['QA14 profile', email, null, password]);
  const accountId = registration.state.currentUser.id;
  const profile = { name, phone: '', language: 'hy', emailNotifications: false };
  await account.action('updateProfile', [profile]);
  const day = addCalendarDays(yerevanToday(), 10), stayDay=qa24?yerevanToday():day;
  const choice = initial.availability.find(a => a.date === stayDay && a.available > 0 && initial.hostels.some(h => h.id === a.hostelId && h.isPublished && !h.publicPreview));
  assert.ok(choice, 'published synthetic hostel with inventory');
  const hostel = initial.hostels.find(h => h.id === choice.hostelId);
  const coupon=qa24?String((await readSql("SELECT code FROM coupons WHERE active=1 AND code LIKE 'DEMO-%' ORDER BY percent DESC LIMIT 1"))[0].code):undefined;
  const bookingInput={ acceptedTerms: true, expectedHostelUpdatedAt: hostel.updatedAt, idempotencyKey: randomUUID(), hostelId: hostel.id,
    roomTypeId: choice.roomTypeId, guestName: name, contactType: 'email', guestContact: email, checkIn: stayDay, checkOut: addCalendarDays(stayDay, 1), guestsCount: 1, quantity: 1, language: 'en',...(coupon?{couponCode:coupon}:{}) };
  const booking = (await account.action('createBooking', [bookingInput])).booking;
  await account.action('toggleAccountSaved', ['hostel:' + hostel.id]);
  if(qa24){
    assert.equal(booking.couponCode,coupon);assert(booking.discountAmountAMD>0);
    assert.equal((await account.action('createBooking',[bookingInput])).booking.id,booking.id);
    const ownerId=String((await readSql('SELECT user_id FROM manager_properties WHERE hostel_id=?',[hostel.id]))[0].user_id);
    const managerCredentials=manifest.find(a=>a.id===ownerId),manager=browserSession(web);await manager.action('login',[managerCredentials.email,managerCredentials.password]);
    let state=await manager.state();assert(state.bookings.some(b=>b.id===booking.id));assert(state.currentUser.assignedHostelIds.length>=2);
    await manager.action('updateBookingStatus',[booking.id,'confirmed']);
    const available=(await publicSession.state()).availability.find(a=>a.hostelId===hostel.id&&a.roomTypeId===choice.roomTypeId&&a.date===stayDay);assert.equal(available.available,choice.available-1);
    const change={checkIn:stayDay,checkOut:addCalendarDays(stayDay,2),guestsCount:1,quantity:1,reason:'SYNTHETIC extend stay'};
    const proposal=(await account.action('requestBookingChange',[booking.privateToken,change])).proposal;await account.action('acceptBookingChange',[proposal.id,booking.privateToken]);await manager.action('applyBookingChange',[proposal.id,'SYNTHETIC approved']);
    state=await manager.state();const confirmed=state.bookings.find(b=>b.id===booking.id);assert.equal(confirmed.checkOut,change.checkOut);const room=state.hostels.find(h=>h.id===hostel.id).roomTypes.find(r=>r.id===choice.roomTypeId);
    await manager.action('assignUnits',[booking.id,[room.physicalUnits[0].id]]);await manager.action('recordStayEvent',[booking.id,'check_in','SYNTHETIC arrive']);await manager.action('recordStayEvent',[booking.id,'check_out','SYNTHETIC depart']);
    const payment=[booking.id,'property_payment',confirmed.finalAmountAMD,'SYNTHETIC received at property',randomUUID()];await manager.action('recordFinanceEntry',payment);await manager.action('recordFinanceEntry',payment);
    // Early actual departure does not advance the agreed review-eligible date.
    // Do not change the clock or dates through SQL to fake a completed journey.
    await account.action('submitReview',[booking.privateToken,4,'SYNTHETIC completed stay QA24',{cleanliness:4,safety:4,staff:4,location:4}],false);
    const completed=(await account.state()).bookings.find(b=>b.id===booking.id);assert.equal(completed.status,'completed');assert(!completed.reviewId);const historical=(await readSql("SELECT id FROM reviews WHERE status='pending' LIMIT 1"))[0];assert(historical);await admin.action('moderateReview',[String(historical.id),'approved','SYNTHETIC historical stay review approval']);assert((await publicSession.state()).reviews.some(r=>r.id===historical.id));assert.equal(Number((await readSql('SELECT COUNT(*) AS n FROM finance_entries WHERE booking_id=?',[booking.id]))[0].n),1);
    evidence.travelerStay={couponApplied:true,duplicateRetry:true,multiHostelManager:true,capacityDecreased:true,changeAcceptedAndApplied:true,physicalUnitAssigned:true,checkInOut:true,financialEntryOnce:true,earlyReviewRejected:true,historicalReviewPublished:true,sameStayReview:'deferred until agreed checkout date'};console.error('QA24 traveler/manager stay and historical review verified');
  }
  const rental = initial.rentals.find(r => r.status === 'published' && !r.publicPreview);
  assert.ok(rental, 'published synthetic rental');
  const inquiry = (await publicSession.action('createRentalInquiry', [{ propertyId: rental.id, guestName: name, contact: email, requestType: 'visit', proposedVisitDate: day + 'T15:00', residentsCount: 1,...(qa24?{shareWithOwner:true,requestId:randomUUID()}:{}) }])).inquiry;
  const job = initial.jobs.find(j => j.status === 'open' && j.acceptingApplications !== false && j.approved !== false);
  assert.ok(job, 'eligible synthetic job');
  const jobInput = { requestId: randomUUID(), jobId: job.id, version: job.version, name, contact: email, message: 'QA14 application', consent: true };
  const application = await account.action('applyForJob', [jobInput]);
  assert.equal((await account.action('applyForJob', [jobInput])).applicationReference, application.applicationReference);
  const tour = initial.tours.find(t => t.published && !t.hidden && t.approved !== false && (t.capacity ?? 1) > 0);
  assert.ok(tour, 'eligible synthetic tour');
  const tourInput = { requestId: randomUUID(), tourId: tour.id, tourVersion: tour.version, name, contact: email, travelDate: day, guests: 1, notes: 'QA14 tour' };
  const tourBooking = await publicSession.action('bookTour', [tourInput]);
  assert.equal((await publicSession.action('bookTour', [tourInput])).tourReference, tourBooking.tourReference);
  const service = initial.services.find(s => s.isActive !== false);
  assert.ok(service, 'eligible synthetic service');
  const serviceInput = { requestId: randomUUID(), serviceId: service.id, version: service.version, name, contact: email, preferredDate: day, note: 'QA14 service',...(qa24?{shareWithProvider:true}:{}) };
  const serviceRequest = await publicSession.action('requestService', [serviceInput]);
  assert.equal((await publicSession.action('requestService', [serviceInput])).serviceReference, serviceRequest.serviceReference);
  if(qa24){
    const loginRole=async id=>{const actor=manifest.find(a=>a.id===id);assert(actor);const c=browserSession(web);await c.action('login',[actor.email,actor.password]);return c;};
    const rentalOwner=await loginRole(String((await readSql('SELECT owner_id FROM rental_owner_properties WHERE property_id=?',[rental.id]))[0].owner_id));
    const shared=(await rentalOwner.get('/api/rental-owner?propertyId='+rental.id)).inquiries.find(i=>i.id===inquiry.id);assert(shared);await rentalOwner.action('updateOwnerInquiry',[inquiry.id,shared.updatedAt,'pending_review','coordinating']);
    const employer=await loginRole(String((await readSql('SELECT owner_id FROM job_postings WHERE id=?',[job.id]))[0].owner_id));
    assert((await employer.state()).jobApplications.some(a=>a.reference===application.applicationReference));await employer.action('reviewApplication',[application.applicationReference,'received','shortlisted']);await employer.action('scheduleRecruitmentInterview',[{reference:application.applicationReference,previousStatus:'shortlisted',previousId:null,startsAt:day+'T12:00:00.000Z',minutes:30,kind:'video',location:'SYNTHETIC proposed interview'}]);await employer.action('reviewApplication',[application.applicationReference,'interview_scheduled','accepted']);
    const provider=await loginRole(String((await readSql('SELECT owner_id FROM tour_listings WHERE id=?',[tour.id]))[0].owner_id));await provider.action('changeTourBooking',[tourBooking.tourReference,'pending','confirmed']);
    const business=await loginRole(String((await readSql('SELECT owner_id FROM service_provider_listings WHERE service_id=?',[service.id]))[0].owner_id));const pending=(await business.get('/api/service-provider')).requests.find(r=>r.serviceId===service.id&&r.contact===email);assert(pending);await business.action('updateProviderServiceRequest',[pending.id,'new','contacted']);
    evidence.marketplaceTransitions={rental:'coordinating',application:'accepted after interview proposal',tour:'confirmed',service:'contacted',ownerConsent:true,providerConsent:true,providerSessions:true};console.error('QA24 cross-module provider transitions verified');
  }

  async function assertBusinessState(session, app) {
    const state = await session.state();
    assert.equal(state.currentUser.id, accountId); assert.equal(state.currentUser.name, name);
    assert.equal(state.currentUser.language, 'hy'); assert.ok(state.savedPlaces.includes('hostel:' + hostel.id));
    assert.ok(state.bookings.some(b => b.id === booking.id));
    assert.equal((await session.action('trackApplication', [application.applicationReference])).applicationStatus, qa24?'accepted':'received');
    assert.equal((await session.action('trackTour', [tourBooking.tourReference])).tourStatus, qa24?'confirmed':'pending');
    const tracking = await fetch(app.origin + '/api/service-requests/' + encodeURIComponent(serviceRequest.serviceReference));
    assert.equal(tracking.status, 200);
    assert.equal((await tracking.json()).status, qa24?'contacted':'new');
    const receipt = await fetch(app.origin + '/api/app', { headers: { 'X-Inquiry-Token': inquiry.privateToken } });
    assert.equal(receipt.status, 200);
    assert.ok((await receipt.json()).state.rentalInquiries.some(i => i.id === inquiry.id && (!qa24||i.status==='coordinating')));
  }
  await assertBusinessState(account, web);
  await account.action('logout', []);
  const second = browserSession(web);
  await second.action('login', [email, password]);
  await assertBusinessState(second, web);
  evidence.api = { created: ['traveler','hostel booking','rental inquiry','job application','tour booking','service request'], changed: ['multilingual profile','saved hostel'], identicalIdempotentReceipts: 3, refreshEquivalentHTTP: true, logoutAndIndependentLogin: true };

  stage = 'worker, rebuild and process restart';
  await Promise.all([cli('worker process one', ['scripts/worker.ts','--once']), second.action('updateProfile', [profile])]);
  await cli('worker process two', ['scripts/worker.ts','--once']);
  const savedCookie = second.cookie;
  await stop(web);
  await run('frontend rebuild', 'npm', ['run','build'], clean);
  web = await server(source);
  await assertBusinessState(browserSession(web, savedCookie), web);
  evidence.restart = { webProcess: true, workerInvocations: 2, workerAndWebConcurrent: true, frontendRebuild: true, persistentSession: true };
  const raw = createClient({ url: source.DATABASE_URL });
  let assetId;
  try { assetId = String((await raw.execute('SELECT id FROM media_assets LIMIT 1')).rows[0].id); } finally { raw.close(); }
  const originalImage = await fetch(web.origin + '/api/app?media=' + encodeURIComponent(assetId));
  assert.equal(originalImage.status, 200);
  const imageHash = sha256(Buffer.from(await originalImage.arrayBuffer()));
  await stop(web);
  // Extra historical media is part of the archive, even when not a listing asset.
  await mkdir(source.MEDIA_DIRECTORY + '/history', { recursive: true });
  await writeFile(source.MEDIA_DIRECTORY + '/history/fixture.txt', 'QA14 extra media record');
  evidence.updated = await counts(source);
  for (const table of ['users','user_credentials','bookings','rental_inquiries','job_applications','tour_bookings','service_requests'])
    assert.equal(evidence.updated[table], evidence.before[table] + (qa24&&['users','user_credentials'].includes(table)?2:1), table + ' persistent delta');
  evidence.sourceSchema = await schema(source);

  stage = 'encrypted backup, verification and restore';
  const before = await snapshot(source);
  const backup = json(await cli('backup creation', ['scripts/backup.ts']));
  const receipt = json(await cli('backup verification', ['scripts/backup.ts','verify',backup.file]));
  assert.equal(backup.fingerprint, before.fingerprint); assert.equal(receipt.fingerprint, before.fingerprint);
  assert.equal(receipt.sha256, backup.sha256);
  assert.equal((await lstat(backup.file)).mode & 0o777, 0o600);
  const bytes = await readFile(backup.file);
  assert.equal(sha256(bytes), receipt.sha256);
  assert.equal(bytes.includes(Buffer.from(name)), false, 'archive must not expose plaintext profile');
  const corrupt = Buffer.from(bytes); corrupt[corrupt.length-1] ^= 1;
  const corruptFile = root + '/corrupt.yhbak'; await writeFile(corruptFile, corrupt, { mode: 0o600 });
  const bad = await cli('corrupt archive rejection', ['scripts/backup.ts','verify',corruptFile], source, true);
  await mkdir(root + '/recovery', { mode: 0o700 });
  await cli('restore separate empty destination', ['scripts/backup.ts','restore',backup.file], { ...source, RESTORE_DATABASE_URL: recovery.DATABASE_URL, RESTORE_MEDIA_DIRECTORY: recovery.MEDIA_DIRECTORY, RESTORE_MEDIA_STORAGE: 'local' });
  const restored = await snapshot(recovery);
  assert.deepEqual(restored, before, 'exact all-table and media recovery fingerprint');
  assert.deepEqual(await counts(recovery), evidence.updated);
  evidence.restoreSchema = await schema(recovery);
  evidence.backup = { tables: before.tables, rows: before.rows, mediaAssets: before.assets, extraFiles: before.extraFiles, archiveBytes: bytes.length,
    privateMode: '0600', verifiedChecksum: true, encryptedProfileNotVisible: true, sourceRestoreFingerprintEqual: true, corruptedVerificationExit: bad.exit };

  stage = 'restored application behavior';
  const recoveredApp = await server(recovery);
  const restoredSession = browserSession(recoveredApp);
  await restoredSession.action('login', [email, password]);
  await assertBusinessState(restoredSession, recoveredApp);
  const image = await fetch(recoveredApp.origin + '/api/app?media=' + encodeURIComponent(assetId));
  assert.equal(image.status, 200);
  assert.equal(sha256(Buffer.from(await image.arrayBuffer())), imageHash);
  assert.equal(await readFile(recovery.MEDIA_DIRECTORY + '/history/fixture.txt', 'utf8'), 'QA14 extra media record');
  await stop(recoveredApp);
  evidence.recoveredApp = { login: true, profileUnicode: true, savedPlace: true, fiveBusinessRecords: true, assetByteChecksumEqual: true, extraMediaEqual: true };
  if(qa24)evidence.durationMs=Date.now()-startedAt;
  console.log(JSON.stringify(evidence, null, 2));
} catch (error) {
  // Print controlled stage and assertion description, not private response bodies.
  console.error('TASK14 failure at ' + stage + ': ' + (error?.message?.split('\n')[0] ?? 'unknown error'));
  process.exitCode = 1;
} finally {
  for (const child of children) await stop({ child });
  await rm(root, { recursive: true, force: true });
}
