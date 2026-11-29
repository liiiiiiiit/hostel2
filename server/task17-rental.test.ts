import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import sharp from 'sharp';
import { Database } from './database.js';
import { createApi } from './api.js';
import { completeRental, translatedFixture } from './property-fixtures.js';
import { addCalendarDays, yerevanToday } from '../src/utils/dates.js';
import type { RentalProperty } from '../src/types/index.js';

async function fixture(t: TestContext) {
  const dir = await mkdtemp(tmpdir() + '/yh-task17-'), old = { ...process.env };
  for (const key of Object.keys(process.env)) delete process.env[key];
  Object.assign(process.env, { PATH: old.PATH, APP_ENV: 'testing', NODE_ENV: 'test', LANG: 'C.UTF-8',
    DATABASE_URL: `file:${dir}/test.db`, MEDIA_STORAGE: 'local', MEDIA_DIRECTORY: `${dir}/media`,
    DEMO_MODE: 'false', NOTIFICATION_DELIVERY: 'disabled' });
  const password = randomBytes(24).toString('base64url');
  let db = new Database({ demo: false, adminEmail: 'qa17.admin@example.test', adminPassword: password });
  await db.waitUntilReady();
  let server = createApi(db).listen(0, '127.0.0.1'); await once(server, 'listening');
  let url = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  async function restart() {
    server.closeAllConnections(); await new Promise<void>(r=>server.close(()=>r())); await db.close();
    db=new Database({demo:false}); await db.waitUntilReady();
    server=createApi(db).listen(0,'127.0.0.1'); await once(server,'listening');
    url=`http://127.0.0.1:${(server.address() as {port:number}).port}`;
  }
  t.after(async () => {
    server.closeAllConnections(); await new Promise<void>(r => server.close(() => r())); await db.close();
    for (const key of Object.keys(process.env)) delete process.env[key]; Object.assign(process.env, old);
    await rm(dir, { recursive: true, force: true });
  });
  function client() {
    let cookie = '';
    return {
      async request(path: string, init: RequestInit = {}) {
        const response = await fetch(url + path, { ...init, headers: { cookie, 'X-Requested-With': 'YerevanHub', ...init.headers }, signal: AbortSignal.timeout(20000) });
        const next = response.headers.get('set-cookie'); if (next) cookie = next.split(';')[0]; return response;
      },
      async get(path = '/api/app', token = '') { const r = await this.request(path, { headers: { 'X-Inquiry-Token': token } }); assert.equal(r.status, 200); return r.json(); },
      async action(action: string, args: unknown[]) { const r = await this.request('/api/app', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, args }) }); return { status: r.status, data: await r.json() }; },
      async ok(action: string, args: unknown[]) { const r = await this.action(action, args); assert.equal(r.data.success, true, action); return r.data; },
    };
  }
  const admin = client(); await admin.ok('login', ['qa17.admin@example.test', password]);
  async function published() { const p = completeRental(); p.status = 'published'; await admin.ok('saveRental', [p]); return p; }
  function request(propertyId: string, patch: Record<string, unknown> = {}) { return { propertyId, requestId: randomUUID(), guestName: 'Synthetic tenant', contact: 'tenant@example.test', requestType: 'rent', desiredStartDate: addCalendarDays(yerevanToday(), 2), desiredDurationText: '1 month', residentsCount: 1, shareWithOwner: false, ...patch }; }
  async function owner(name: string) { const email = `${name}@example.test`, c = client(); await admin.ok('saveRentalOwnerAccount', [{ version: 0, name, email, password, phone: '', organization: '', bio: '', city: 'Yerevan', status: 'active' }]); await c.ok('login', [email, password]); return { c, email, userId: (await c.get()).state.currentUser.id }; }
  async function moderate(id: string, status: string) { const results = await admin.get('/api/admin/moderation?module=rental&status=all&search=QA17'); const item = results.items.find((r: {id: string}) => r.id === id); assert.ok(item); await admin.ok('moderateContent', [{ targets: [{ module: 'rental', id, version: item.version, contentVersion: item.contentVersion }], status, note: 'QA17 reviewed', confirmed: true }]); }
  async function integrity() { assert.equal((await db.client.execute('PRAGMA integrity_check')).rows[0].integrity_check, 'ok'); assert.deepEqual((await db.client.execute('PRAGMA foreign_key_check')).rows, []); }
  return { get db(){return db;}, admin, client, published, request, owner, moderate, integrity, password, restart };
}

test('QA17: rental contact accepts phone/email and rejects an unusable contact', async t => {
  const f = await fixture(t), p = await f.published(), customer = f.client();
  const invalid = await customer.action('createRentalInquiry', [f.request(p.id, { contact: 'not a contact' })]);
  assert.equal(invalid.data.success, false, 'invalid contact must not be stored');
  await customer.ok('createRentalInquiry', [f.request(p.id, { contact: 'tenant@example.test' })]);
  await customer.ok('createRentalInquiry', [f.request(p.id, { contact: '+374 91 234 567' })]);
  assert.equal((await f.db.client.execute('SELECT COUNT(*) AS n FROM rental_inquiries')).rows[0].n, 2);
  await f.integrity();
});

test('QA17: repeated identical inquiry submission has one persisted receipt', async t => {
  const f = await fixture(t), p = await f.published(), customer = f.client(), input = f.request(p.id);
  const [a,b] = await Promise.all([customer.ok('createRentalInquiry', [input]), customer.ok('createRentalInquiry', [input])]);
  assert.equal(a.inquiry.id === b.inquiry.id, true, 'retry should return the existing receipt');
  assert.equal(a.inquiry.privateToken === b.inquiry.privateToken, true);
  assert.equal((await f.db.client.execute('SELECT COUNT(*) AS n FROM rental_inquiries')).rows[0].n, 1);
  const different = await customer.ok('createRentalInquiry', [{...input,requestId: randomUUID()}]);
  assert.notEqual(different.inquiry.id, a.inquiry.id);
  assert.equal((await customer.action('createRentalInquiry',[{...input,desiredDurationText:'2 months'}])).data.success,false);
  await f.restart();
  assert.equal((await customer.ok('createRentalInquiry',[input])).inquiry.id,a.inquiry.id);
  assert.equal((await f.db.client.execute('SELECT COUNT(*) AS n FROM rental_inquiries')).rows[0].n, 2);
  assert.equal((await f.db.client.execute('SELECT COUNT(*) AS n FROM rental_owner_inquiry_requests')).rows[0].n, 2);
  assert.equal((await customer.get('/api/app',a.inquiry.privateToken)).state.rentalInquiries.some((i: {id:string}) => i.id === a.inquiry.id),true);
  await f.integrity();
});

test('QA17: administrator follows existing inquiry transition policy and agreement never creates a booking', async t => {
  const f = await fixture(t), p = await f.published(), customer = f.client();
  const {inquiry} = await customer.ok('createRentalInquiry', [f.request(p.id)]);
  assert.equal((await f.admin.action('updateRentalInquiryStatus',[inquiry.id,'completed'])).data.success, false, 'pending cannot jump to completed');
  for (const status of ['coordinating','proposed_terms','agreed','completed']) await f.admin.ok('updateRentalInquiryStatus',[inquiry.id,status]);
  assert.equal((await f.admin.action('updateRentalInquiryStatus',[inquiry.id,'pending_review'])).data.success,false);
  assert.equal((await f.db.client.execute('SELECT status FROM rental_inquiries')).rows[0].status,'completed');
  assert.equal((await f.db.client.execute('SELECT COUNT(*) AS n FROM bookings')).rows[0].n,0);
  assert.equal((await f.db.client.execute('SELECT COUNT(*) AS n FROM finance_entries')).rows[0].n,0);
  await f.integrity();
});

test('QA17: two owners create five property types, submit for moderation, and consensual inquiries remain scoped after reassignment', async t => {
  const f=await fixture(t), a=await f.owner('qa17-owner-a'), b=await f.owner('qa17-owner-b');
  await f.admin.ok('grantServiceProvider',[{userId:a.userId,businessName:'QA17 synthetic service',reason:'Additional capability'}]);
  await a.c.ok('login',[a.email,f.password]);
  const multi=(await a.c.get()).state.currentUser;
  assert.equal(multi.rentalOwnerAuthorized,true);assert.equal(multi.serviceProviderAuthorized,true);
  const types=['apartment','studio','house','villa','room'] as const, properties: RentalProperty[]=[];
  const bytes=await sharp({create:{width:16,height:16,channels:3,background:'#123456'}}).png().toBuffer();
  for (const [index,type] of types.entries()) {
    const owner=index<3?a:b, p={...completeRental(),propertyType:type, title:{fa:`QA17 ${type} فارسی`,en:`QA17 ${type}`,ru:`QA17 ${type} русский`,hy:`QA17 ${type} հայերեն`},
      landlordInternalNotes:'',verifiedBadge:false,verifiedExplanation:'',lastCheckedAt:'',photos:[],media:[],status:'draft' as const,publicCoordinates:{lat:40.1785,lng:44.5152},
      refundableDepositAMD:40000,cleaningFeeAMD:1500,rentalType:'both' as const,pricePerMonthAMD:220000,minStayMonths:1};
    let row=(await owner.c.ok('saveOwnerRental',[{property:p,mode:'draft',expectedUpdatedAt:null}])).rental;
    const imageResponse=await owner.c.request('/api/rental-owner/media?propertyId='+p.id,{method:'POST',headers:{'Content-Type':'image/png'},body:bytes}); assert.equal(imageResponse.status,201);
    const image=(await imageResponse.json()).image; image.alt=translatedFixture('QA17 image');
    const media=[image];
    if(index===1){const response=await owner.c.request('/api/rental-owner/media?propertyId='+p.id,{method:'POST',headers:{'Content-Type':'image/png'},body:bytes});assert.equal(response.status,201);const second=(await response.json()).image;second.alt=translatedFixture('QA17 gallery');media.push(second);}
    row=(await owner.c.ok('saveOwnerRental',[{property:{...row,media,photos:media.map(i=>i.url)},mode:'pending_review',expectedUpdatedAt:row.updatedAt}])).rental;
    assert.equal(row.moderationStatus,'pending_review'); properties.push(row);
  }
  assert.equal((await f.client().get()).state.rentals.length,0);
  for(const p of properties) await f.moderate(p.id,'published');
  const listed=(await f.client().get()).state.rentals;
  assert.deepEqual(listed.map((p:RentalProperty)=>p.propertyType).sort(),[...types].sort());
  for(const p of listed){assert.equal(p.addressExactInternal,'');assert.equal(p.landlordInternalNotes,'');assert.equal(p.refundableDepositAMD,40000);assert.equal(p.cleaningFeeAMD,1500);assert.ok(p.title.hy);assert.deepEqual(p.publicCoordinates,{lat:40.1785,lng:44.5152});}
  assert.equal((await a.c.get('/api/rental-owner')).properties.length,3);assert.equal((await b.c.get('/api/rental-owner')).properties.length,2);
  const p=properties[0], customer=f.client(), sharedInput=f.request(p.id,{shareWithOwner:true}), shared=(await customer.ok('createRentalInquiry',[sharedInput])).inquiry;
  await f.client().ok('createRentalInquiry',[f.request(p.id,{contact:'private@example.test',shareWithOwner:false})]);
  assert.equal((await a.c.get('/api/rental-owner')).inquiries.length,1);assert.equal((await b.c.get('/api/rental-owner')).inquiries.length,0);
  const row=(await a.c.get('/api/rental-owner')).properties.find((r:{id:string})=>r.id===p.id);
  await f.admin.ok('assignRentalOwner',[{propertyId:p.id,ownerId:b.userId,version:row.ownerVersion,reason:'QA17 reviewed reassignment'}]);
  await a.c.ok('login',[a.email,f.password]);await b.c.ok('login',[b.email,f.password]);
  assert.equal((await customer.ok('createRentalInquiry',[sharedInput])).inquiry.id,shared.id);
  assert.equal((await a.c.get('/api/rental-owner')).properties.length,2);assert.equal((await b.c.get('/api/rental-owner')).properties.length,3);
  assert.equal((await b.c.get('/api/rental-owner')).inquiries.length,0);assert.equal((await f.admin.get()).state.rentalInquiries.some((r:{id:string})=>r.id===shared.id),true);
  assert.equal((await f.client().get()).state.rentals.some((r:{id:string})=>r.id===p.id),false);
  // A published property is edited and re-reviewed, then suspended and archived.
  const edited=properties[1];let relevant=(await a.c.get('/api/rental-owner')).properties.find((r:{id:string})=>r.id===edited.id);
  assert.equal(relevant.media.length,2);const detached=relevant.media[1];
  relevant=(await a.c.ok('saveOwnerRental',[{property:{...relevant,media:[relevant.media[0]],photos:[relevant.media[0].url],pricePerMonthAMD:230000},mode:'pending_review',expectedUpdatedAt:relevant.updatedAt}])).rental;
  assert.equal((await a.c.request('/api/rental-owner/media?propertyId='+edited.id+'&deleteMedia='+detached.id,{method:'POST'})).status,200);
  assert.equal((await f.db.client.execute({sql:'SELECT COUNT(*) AS n FROM media_assets WHERE id=?',args:[detached.id]})).rows[0].n,0);
  assert.equal((await f.client().get()).state.rentals.some((r:{id:string})=>r.id===edited.id),false);
  await f.moderate(edited.id,'changes_requested');
  relevant=(await a.c.get('/api/rental-owner')).properties.find((r:{id:string})=>r.id===edited.id);
  assert.equal(relevant.moderationStatus,'changes_requested');
  await a.c.ok('saveOwnerRental',[{property:relevant,mode:'pending_review',expectedUpdatedAt:relevant.updatedAt}]);
  await f.moderate(edited.id,'rejected');
  relevant=(await a.c.get('/api/rental-owner')).properties.find((r:{id:string})=>r.id===edited.id);
  assert.equal(relevant.moderationStatus,'rejected');
  await a.c.ok('saveOwnerRental',[{property:relevant,mode:'pending_review',expectedUpdatedAt:relevant.updatedAt}]);
  await f.moderate(edited.id,'approved');
  assert.equal((await f.client().get()).state.rentals.some((r:{id:string})=>r.id===edited.id),false);
  await f.moderate(edited.id,'published');
  assert.equal((await f.client().get()).state.rentals.find((r:{id:string})=>r.id===edited.id).pricePerMonthAMD,230000);
  await f.moderate(edited.id,'suspended');await f.moderate(edited.id,'archived');
  assert.equal((await f.client().get()).state.rentals.some((r:{id:string})=>r.id===edited.id),false);
  await f.integrity();
});

test('QA17: additive retry migration preserves existing inquiry and supports application restart',async t=>{
  const f=await fixture(t),p=await f.published(),customer=f.client();
  const {requestId:_noKey,...legacyInput}=f.request(p.id);
  const prior=(await customer.ok('createRentalInquiry',[legacyInput])).inquiry;
  // Reconstruct only the prior synthetic schema, never a deployed database.
  await f.db.client.batch(['DROP TABLE rental_owner_inquiry_requests',"DELETE FROM module_migrations WHERE name='rental-owner-inquiry-retry-v2'"],'write');
  await f.restart();
  assert.equal((await customer.get('/api/app',prior.privateToken)).state.rentalInquiries.some((r:{id:string})=>r.id===prior.id),true);
  assert.equal((await f.db.client.execute('SELECT COUNT(*) AS n FROM rental_owner_inquiry_requests')).rows[0].n,0);
  const input=f.request(p.id);const next=(await customer.ok('createRentalInquiry',[input])).inquiry;
  await f.restart();assert.equal((await customer.ok('createRentalInquiry',[input])).inquiry.id,next.id);
  assert.equal((await f.db.client.execute('SELECT COUNT(*) AS n FROM rental_inquiries')).rows[0].n,2);
  await f.integrity();
});
