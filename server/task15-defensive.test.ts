import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { Database } from './database.js';
import { createApi, schemas } from './api.js';
import { actionPolicies } from './action-authorization.js';
import { DemoManager } from './demo/manager.js';
import { Store } from './domain.js';
import { publicState } from './public-state.js';
import { completeHostel } from './property-fixtures.js';
import { createPasswordCredential, verifyPassword } from './passwords.js';
import { sessionCookiePolicy } from './session-config.js';
import { can } from '../src/utils/authorization.js';
import type { User } from '../src/types/index.js';

// Only routine authenticated operations against a newly generated private
// fixture. No target URLs, live credentials or external delivery are accepted.
async function fixture(t: TestContext) {
  const root = await mkdtemp('/tmp/yh-task15-defensive-'), previous = { ...process.env };
  for (const key of Object.keys(process.env)) delete process.env[key];
  Object.assign(process.env, { PATH: previous.PATH, LANG: 'C.UTF-8', APP_ENV: 'testing', NODE_ENV: 'test',
    DEMO_MODE: 'false', DEMO_TOOLS_ENABLED: 'true', DEMO_SANDBOX_ROOT: root, DEMO_DIRECTORY: root + '/demo',
    DATABASE_URL: 'file:' + root + '/staging.db', MEDIA_DIRECTORY: root + '/uploads', MEDIA_STORAGE: 'local',
    NOTIFICATION_DELIVERY: 'disabled', APP_URL: 'http://127.0.0.1', DOTENV_CONFIG_PATH: root + '/absent.env' });
  const password = randomBytes(24).toString('base64url');
  const email = 'task15.admin@example.test';
  const db = new Database({ demo: false, adminEmail: email, adminPassword: password });
  await db.waitUntilReady();
  const server = createApi(db).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + (server.address() as { port: number }).port;
  t.after(async () => {
    server.closeAllConnections(); await new Promise<void>(r => server.close(() => r()));
    await db.close();
    for (const key of Object.keys(process.env)) delete process.env[key];
    Object.assign(process.env, previous);
    await rm(root, { recursive: true, force: true });
  });
  function client() {
    let cookie = '';
    return {
      async get(path = '/api/app') {
        const r = await fetch(origin + path, { headers: { Cookie: cookie }, signal: AbortSignal.timeout(20_000) });
        assert.equal(r.status, 200, 'ordinary API read'); return await r.json();
      },
      async action(name: string, args: unknown[]) {
        const r = await fetch(origin + '/api/app', { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json', 'X-Requested-With': 'YerevanHub' }, body: JSON.stringify({ action: name, args }), signal: AbortSignal.timeout(20_000) });
        const set = r.headers.get('set-cookie'); if (set) cookie = set.split(';')[0];
        const data = await r.json(); assert.equal(data.success, true, 'ordinary ' + name);
        return { data, cookiePolicy: set ? { httpOnly: /httponly/i.test(set), sameSite: /samesite=lax/i.test(set) } : null };
      },
    };
  }
  return { root, db, origin, email, password, client };
}

test('TASK15: password verifier salt uniqueness, compatible verification and explicit session policy', async () => {
  const password = randomBytes(24).toString('base64url');
  const first = await createPasswordCredential(password), second = await createPasswordCredential(password);
  assert.equal(first.salt === second.salt, false);
  assert.equal(first.hash === second.hash, false);
  assert.equal(await verifyPassword(password, first), true);
  assert.equal(await verifyPassword(password, second), true);
  assert.deepEqual(sessionCookiePolicy({ APP_ENV: 'production', APP_URL: 'https://example.test' }), { secure: true, name: '__Host-yh_session' });
  assert.deepEqual(sessionCookiePolicy({ APP_ENV: 'staging' }), { secure: true, name: '__Host-yh_staging_session' });
  assert.deepEqual(Object.keys(schemas).sort(), Object.keys(actionPolicies).sort());
});

test('TASK15: normal public verification presentation preserves status and explanation while minimizing internal staff metadata', () => {
  const state = new Store(undefined, true).getState(), h = completeHostel();
  h.isPublished = true;
  h.verification = { status: 'verified', checkedAt: '2026-01-01', checkedBy: 'Synthetic reviewer', note: 'Verified property' };
  h.locationVerification = { status: 'verified', checkedAt: '2026-01-01', checkedBy: 'Synthetic reviewer', note: 'Verified location' };
  state.hostels = [h]; state.bookings = [];
  const publicListing = publicState(state, null, false).hostels[0];
  assert.equal(publicListing.verification?.status, 'verified');
  assert.equal(publicListing.verification?.note, 'Verified property');
  assert.equal(publicListing.verification?.checkedBy, undefined);
  assert.equal(publicListing.locationVerification?.checkedBy, undefined);
  const admin = { id: 'synthetic-admin', email: 'reviewer@example.test', name: 'Synthetic reviewer', role: 'admin', isActive: true, createdAt: '2026-01-01' } as User;
  assert.equal(publicState(state, admin, false).hostels[0].verification?.checkedBy, 'Synthetic reviewer');
  assert.equal(state.hostels[0].verification?.checkedBy, 'Synthetic reviewer');
});

test('TASK15: ordinary API responses share privacy headers and normal registration/login/logout persists identity', async t => {
  const f = await fixture(t);
  for (const route of ['/api', '/api/app', '/api/environment', '/api/health']) {
    const r = await fetch(f.origin + route);
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(r.headers.get('referrer-policy'), 'no-referrer');
    assert.equal(r.headers.get('x-frame-options'), 'DENY');
    assert.equal(r.headers.get('x-powered-by'), null);
    assert.equal(r.headers.get('x-robots-tag'), 'noindex, nofollow, noarchive');
    assert.equal(r.headers.get('cache-control'), 'no-store');
  }
  const guest = f.client(), state = (await guest.get()).state;
  assert.equal(state.currentUser, null);
  assert.equal(state.users.length, 0); assert.equal(state.bookings.length, 0); assert.equal(state.rentalInquiries.length, 0);
  assert.equal(Object.hasOwn(state, 'credentials'), false);
  const password = randomBytes(24).toString('base64url'), email = 'task15.traveler@example.test';
  const registered = await guest.action('registerTraveler', ['QA traveler', email, null, password]);
  assert.deepEqual(registered.cookiePolicy, { httpOnly: true, sameSite: true });
  const id = registered.data.state.currentUser.id;
  assert.equal((await guest.get()).state.currentUser.id === id, true);
  await guest.action('logout', []);
  assert.equal((await guest.get()).state.currentUser, null);
  const ownClient = f.client();
  assert.equal((await ownClient.action('login', [email, password])).data.state.currentUser.id === id, true);
});

test('TASK15: routine owned dashboard reads match two independent fixture owners per provider category', async t => {
  const f = await fixture(t);
  const admin = await f.db.transaction(async state => state.users.find(u => u.role === 'admin')!);
  const manager = new DemoManager(f.db), batch = await manager.generate(admin, { seed: 'task15-defensive-owner-reads' });
  const seeded = await manager.seed(admin, batch.id);
  assert.equal(seeded.imported, true);
  const accounts = JSON.parse(await readFile(f.root + '/demo/' + batch.manifest, 'utf8')).accounts as {id:string;email:string;password:string;role:string;capabilities?:string[]}[];
  // The same identity can hold several capabilities. Reuse its ordinary
  // session across workspaces, as an actual user does; retain auth limits.
  const signedIn = new Map<string, { client: ReturnType<typeof f.client>; user: User }>();
  async function ownSession(a: typeof accounts[number]) {
    const existing = signedIn.get(a.id);
    if (existing) return existing;
    const client = f.client();
    const user = (await client.action('login', [a.email, a.password])).data.state.currentUser as User;
    const session = { client, user };
    signedIn.set(a.id, session);
    return session;
  }
  const ids = async (sql: string, user: string) => new Set((await f.db.client.execute({ sql, args: [user] })).rows.map(r => String(r.id)));
  const categories = [
    { name: 'hostel manager', select: (a: typeof accounts[number]) => a.role==='hostel_manager', sql: 'SELECT hostel_id AS id FROM manager_properties WHERE user_id=?', read: async (c: ReturnType<typeof f.client>, u: User) => { const {state}=await c.get(); return { records: u.assignedHostelIds??[], related: state.bookings.map((b:{hostelId:string})=>b.hostelId) }; } },
    { name: 'employer', select: (a: typeof accounts[number]) => a.role==='job_provider', sql: 'SELECT id FROM job_postings WHERE owner_id=?', read: async (c: ReturnType<typeof f.client>) => { const {state}=await c.get(); return { records: state.jobs.filter((j:{manageable:boolean})=>j.manageable).map((j:{id:string})=>j.id), related: state.jobApplications.map((a:{jobId:string})=>a.jobId) }; } },
    { name: 'tour provider', select: (a: typeof accounts[number]) => a.role==='tour_provider', sql: 'SELECT id FROM tour_listings WHERE owner_id=?', read: async (c: ReturnType<typeof f.client>) => { const {state}=await c.get(); return { records: state.tours.filter((r:{owned:boolean})=>r.owned).map((r:{id:string})=>r.id), related: state.tourBookings.map((b:{tourId:string})=>b.tourId) }; } },
    { name: 'rental owner', select: (a: typeof accounts[number]) => !!a.capabilities?.includes('rental_owner'), sql: 'SELECT property_id AS id FROM rental_owner_properties WHERE owner_id=?', read: async (c: ReturnType<typeof f.client>) => { const s=await c.get('/api/rental-owner'); return { records: s.properties.map((p:{id:string})=>p.id), related: s.inquiries.map((i:{propertyId:string})=>i.propertyId) }; } },
    { name: 'service provider', select: (a: typeof accounts[number]) => !!a.capabilities?.includes('service_provider'), sql: 'SELECT service_id AS id FROM service_provider_listings WHERE owner_id=?', read: async (c: ReturnType<typeof f.client>) => { const s=await c.get('/api/service-provider'); return { records: s.listings.map((p:{id:string})=>p.id), related: s.requests.map((i:{serviceId:string})=>i.serviceId) }; } },
  ];
  for (const category of categories) {
    const candidates = accounts.filter(category.select), chosen: { id: string; resources: Set<string> }[] = [];
    for (const a of candidates) {
      const expected = await ids(category.sql, a.id);
      if (!expected.size) continue;
      const {client:c,user} = await ownSession(a);
      assert.equal(user.id === a.id, true);
      const received = await category.read(c, user);
      assert.equal(received.records.length, expected.size, category.name + ' owned projection size');
      assert.equal(received.records.every((id:string) => expected.has(id)), true, category.name + ' own listing scope');
      assert.equal(received.related.every((id:string) => expected.has(id)), true, category.name + ' own related records');
      chosen.push({ id: a.id, resources: expected });
      if (chosen.length === 2) break;
    }
    assert.equal(chosen.length, 2, category.name + ' fixture coverage');
    assert.equal([...chosen[0].resources].every(id => !chosen[1].resources.has(id)), true, category.name + ' independent assignments');
    t.diagnostic(category.name + ': two normal owner sessions, ' + (chosen[0].resources.size + chosen[1].resources.size) + ' owned records matched');
  }
  const multi = accounts.find(a => a.capabilities?.includes('rental_owner') && a.capabilities.includes('service_provider'))!;
  assert.ok(multi);
  const {client:both,user:principal} = await ownSession(multi);
  assert.equal(can(principal, 'account.self'), true);
  assert.equal(can(principal, 'rentals.manage'), true);
  assert.equal(can(principal, 'services.provide'), true);
  assert.equal((await both.get('/api/rental-owner')).profile.userId === multi.id, true);
  assert.equal((await both.get('/api/service-provider')).profile.userId === multi.id, true);
  const seeker = await both.get('/api/job-seeker');
  assert.ok(seeker.profile);
  const administrator = f.client();
  assert.equal((await administrator.action('login', [f.email, f.password])).data.state.currentUser.role, 'admin');
  assert.equal((await f.db.client.execute('PRAGMA foreign_key_check')).rows.length, 0);
});
