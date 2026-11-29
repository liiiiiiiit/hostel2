import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { spawn, type ChildProcess } from 'node:child_process';
import type { Server } from 'node:http';
import { Database } from './database.js';
import { createApi } from './api.js';
import { completeHostel } from './property-fixtures.js';
import { addCalendarDays, yerevanToday } from '../src/utils/dates.js';
import type { DatabaseOptions } from './database.js';

async function fixture(t: TestContext) {
  const root = await mkdtemp(tmpdir() + '/yh-task14-');
  const previous = { ...process.env };
  const env = { PATH: process.env.PATH, LANG: 'C.UTF-8', APP_ENV: 'testing', NODE_ENV: 'test',
    DATABASE_URL: 'file:' + root + '/test.db', MEDIA_DIRECTORY: root + '/media', MEDIA_STORAGE: 'local',
    DEMO_MODE: 'false', NOTIFICATION_DELIVERY: 'disabled', DOTENV_CONFIG_PATH: root + '/absent.env' };
  // Keep this test independent of any deployment or external-service credentials.
  for (const key of Object.keys(process.env)) delete process.env[key];
  Object.assign(process.env, env);
  const databases: Database[] = [];
  const servers: Server[] = [];
  const children: ChildProcess[] = [];
  t.after(async () => {
    for (const child of children) if (child.exitCode === null && child.signalCode === null) {
      const exited = once(child, 'exit'); child.kill('SIGKILL'); await exited;
    }
    for (const server of servers) { server.closeAllConnections(); await new Promise<void>(r => server.close(() => r())); }
    for (const db of databases) await db.close().catch(() => {});
    for (const key of Object.keys(process.env)) delete process.env[key];
    Object.assign(process.env, previous);
    await rm(root, { recursive: true, force: true });
  });
  async function database(options: DatabaseOptions = {}) { const db = new Database({ ...options, demo: false }); databases.push(db); await db.waitUntilReady(); return db; }
  async function api(db: Database) { const server = createApi(db).listen(0, '127.0.0.1'); servers.push(server); await once(server, 'listening');
    return 'http://127.0.0.1:' + (server.address() as { port: number }).port + '/api/app'; }
  return { root, env, databases, children, database, api };
}

async function action(url: string, name: string, args: unknown[], cookie = '') {
  const response = await fetch(url, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json', 'X-Requested-With': 'YerevanHub' },
    body: JSON.stringify({ action: name, args }), signal: AbortSignal.timeout(20_000) });
  return { status: response.status, data: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] ?? '' };
}

test('TASK14: simultaneous registration through two API instances persists exactly one account and credential', async t => {
  const f = await fixture(t), first = await f.database(), second = await f.database();
  const urls = [await f.api(first), await f.api(second)];
  const email = 'task14.duplicate@example.test', password = randomBytes(20).toString('base64url');
  const outcomes = await Promise.all(urls.map((url, i) => action(url, 'registerTraveler', ['QA traveler ' + i, email, null, password])));
  assert.equal(outcomes.filter(x => x.data.success === true).length, 1);
  const users = (await first.client.execute({ sql: 'SELECT id FROM users WHERE email=? COLLATE NOCASE', args: [email] })).rows;
  assert.equal(users.length, 1);
  assert.equal((await first.client.execute({ sql: 'SELECT COUNT(*) AS n FROM user_credentials WHERE user_id=?', args: [users[0].id] })).rows[0].n, 1);
  // Independent client credentials authenticate the committed identity, not a browser cache.
  const login = await action(urls[1], 'login', [email, password]);
  assert.equal(login.data.success, true);
  assert.equal(login.data.state.currentUser.id, users[0].id);
  assert.deepEqual((await first.client.execute('PRAGMA foreign_key_check')).rows, []);
  assert.equal((await first.client.execute('PRAGMA integrity_check')).rows[0].integrity_check, 'ok');
});

test('TASK14: concurrent capacity reduction and confirmation cannot overbook; finance retains exact integer AMD', async t => {
  const f = await fixture(t), email = 'task14.admin@example.test', password = randomBytes(20).toString('base64url');
  const first = await f.database({ adminEmail: email, adminPassword: password }), second = await f.database();
  const a = await f.api(first), b = await f.api(second);
  const admin = await action(a, 'login', [email, password]);
  assert.equal(admin.data.success, true);
  const hostel = completeHostel(); hostel.isPublished = true; hostel.listingStatus = 'published';
  assert.equal((await action(a, 'saveHostel', [hostel], admin.cookie)).data.success, true);
  const publicState = (await (await fetch(a)).json()).state;
  const listing = publicState.hostels.find((h: { id: string }) => h.id === hostel.id);
  assert.ok(listing);
  const room = hostel.roomTypes[1], day = addCalendarDays(yerevanToday(), 2);
  const created = await action(a, 'createBooking', [{ acceptedTerms: true, expectedHostelUpdatedAt: listing.updatedAt,
    idempotencyKey: crypto.randomUUID(), hostelId: hostel.id, roomTypeId: room.id, guestName: 'QA14 Guest', contactType: 'email',
    guestContact: 'task14.guest@example.test', checkIn: day, checkOut: addCalendarDays(day, 1), guestsCount: 1, quantity: 1 }]);
  assert.equal(created.data.success, true);
  const [confirmation, reduction] = await Promise.all([
    action(a, 'updateBookingStatus', [created.data.booking.id, 'confirmed'], admin.cookie),
    action(b, 'setCapacity', [hostel.id, room.id, day, 0], admin.cookie),
  ]);
  assert.equal([confirmation, reduction].filter(r => r.data.success === true).length, 1);
  const booking = (await first.client.execute({ sql: 'SELECT status,quantity FROM bookings WHERE id=?', args: [created.data.booking.id] })).rows[0];
  const capacity = (await first.client.execute({ sql: 'SELECT capacity FROM capacity_overrides WHERE hostel_id=? AND room_type_id=? AND date=?', args: [hostel.id, room.id, day] })).rows[0];
  assert.equal(booking.status === 'confirmed', confirmation.data.success === true);
  assert.equal(capacity?.capacity === 0, reduction.data.success === true);
  assert.ok((booking.status === 'confirmed' ? Number(booking.quantity) : 0) <= Number(capacity?.capacity ?? room.totalBedsOrRooms));
  // The ledger is independent from property occupancy. Reject fractional AMD
  // at the API boundary and preserve the exact integer with an idempotent retry.
  const financeId = crypto.randomUUID(), bookingId = created.data.booking.id;
  const entry = [bookingId, 'adjustment', 12501, 'QA14 integer AMD', financeId];
  assert.equal((await action(a, 'recordFinanceEntry', [bookingId, 'adjustment', 1.5, 'QA14 fractional AMD', crypto.randomUUID()], admin.cookie)).status, 400);
  assert.equal((await action(a, 'recordFinanceEntry', entry, admin.cookie)).data.success, true);
  assert.equal((await action(b, 'recordFinanceEntry', entry, admin.cookie)).data.success, true);
  const amounts = (await first.client.execute({ sql: 'SELECT amount_amd,typeof(amount_amd) AS storage_type FROM finance_entries WHERE booking_id=?', args: [bookingId] })).rows;
  assert.equal(amounts.length, 1);
  assert.equal(amounts[0].amount_amd, 12501);
  assert.equal(amounts[0].storage_type, 'integer');
  assert.equal((await first.client.execute('PRAGMA integrity_check')).rows[0].integrity_check, 'ok');
  assert.deepEqual((await first.client.execute('PRAGMA foreign_key_check')).rows, []);
});

const lockWorker = `
const { Database } = await import('./server/database.ts');
const db = new Database({ demo: false });
await db.waitUntilReady();
try {
  await db.sqlTransaction(async tx => {
    await tx.execute({sql:'INSERT INTO app_settings(key,value) VALUES(?,?)',args:['qa14-uncommitted-a','1']});
    await tx.execute({sql:'INSERT INTO app_settings(key,value) VALUES(?,?)',args:['qa14-uncommitted-b','2']});
    process.stdout.write('TASK14_LOCKED\\n');
    await new Promise(resolve => setTimeout(resolve, Number(process.env.QA14_HOLD_MS)));
  });
} finally { await db.close(); }
`;

async function holdWrite(f: Awaited<ReturnType<typeof fixture>>, milliseconds: number) {
  const child = spawn(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', lockWorker], {
    env: { ...f.env, QA14_HOLD_MS: String(milliseconds) }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  f.children.push(child);
  // Only a non-sensitive synchronization marker is read; never print child environment or data.
  await new Promise<void>((resolve, reject) => {
    let output = '';
    const timer = setTimeout(() => { cleanup(); reject(Error('Isolated lock worker did not become ready')); }, 15_000);
    const onData = (chunk: Buffer) => { output += chunk.toString(); if (output.includes('TASK14_LOCKED')) { cleanup(); resolve(); } };
    const onExit = () => { cleanup(); reject(Error('Isolated lock worker exited before readiness')); };
    function cleanup() { clearTimeout(timer); child.stdout!.off('data', onData); child.off('exit', onExit); child.off('error', onError); }
    const onError = () => { cleanup(); reject(Error('Isolated lock worker failed to start')); };
    child.stdout!.on('data', onData); child.once('exit', onExit); child.once('error', onError);
    child.stderr!.resume();
  });
  return child;
}

async function checkNoPartial(db: Database) {
  assert.equal((await db.client.execute("SELECT COUNT(*) AS n FROM app_settings WHERE key IN ('qa14-uncommitted-a','qa14-uncommitted-b')")).rows[0].n, 0);
  assert.equal((await db.client.execute('PRAGMA integrity_check')).rows[0].integrity_check, 'ok');
  assert.deepEqual((await db.client.execute('PRAGMA foreign_key_check')).rows, []);
}

test('TASK14: process termination during a real SQLite write transaction rolls back both rows, and reopening recovers', async t => {
  const f = await fixture(t), db = await f.database();
  const child = await holdWrite(f, 30_000);
  const exit = once(child, 'exit');
  child.kill('SIGKILL');
  await exit;
  await db.close();
  const reopened = await f.database();
  await checkNoPartial(reopened);
  await reopened.sqlTransaction(tx => tx.execute({ sql: 'INSERT INTO app_settings(key,value) VALUES(?,?)', args: ['qa14-recovered', 'true'] }));
  assert.equal((await reopened.client.execute("SELECT value FROM app_settings WHERE key='qa14-recovered'")).rows[0].value, 'true');
});

test('TASK14: separate-process lock times out without partial writes, then a fresh transaction succeeds', async t => {
  const f = await fixture(t), db = await f.database();
  const child = await holdWrite(f, 12_000);
  const reader = await db.client.transaction('read');
  t.after(() => reader.close());
  await reader.execute('SELECT COUNT(*) AS n FROM app_settings');
  const start = Date.now();
  await assert.rejects(db.sqlTransaction(tx => tx.execute({ sql: 'INSERT INTO app_settings(key,value) VALUES(?,?)', args: ['qa14-contender', 'true'] })), /SQLITE_BUSY|locked|busy/i);
  const elapsed = Date.now() - start;
  t.diagnostic('isolated lock timeout measured ' + elapsed + ' ms');
  assert.ok(elapsed < 10_000, 'SQLite lock wait must be bounded');
  assert.equal((await db.client.execute("SELECT COUNT(*) AS n FROM app_settings WHERE key='qa14-contender'")).rows[0].n, 0);
  const exit = once(child, 'exit'); child.kill('SIGKILL'); await exit;
  await checkNoPartial(db);
  t.diagnostic('lock holder terminated; integrity and atomic rollback confirmed before fresh write');
  await db.sqlTransaction(async tx => {
    assert.equal((await tx.execute('PRAGMA foreign_keys')).rows[0].foreign_keys, 1);
    await tx.execute({ sql: 'INSERT INTO app_settings(key,value) VALUES(?,?)', args: ['qa14-contender', 'true'] });
  });
  // Discarding the failed write connection must not terminate an open reader.
  await reader.execute('SELECT COUNT(*) AS n FROM app_settings');
  await reader.commit();
  reader.close();
  assert.equal((await db.client.execute("SELECT COUNT(*) AS n FROM app_settings WHERE key='qa14-contender'")).rows[0].n, 1);
  t.diagnostic('fresh write committed');
});
