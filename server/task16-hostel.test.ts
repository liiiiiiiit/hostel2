import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { Database } from './database.js';
import { createApi } from './api.js';
import { completeHostel, translatedFixture } from './property-fixtures.js';
import { addCalendarDays, yerevanToday } from '../src/utils/dates.js';
import { financeSummary } from '../src/utils/finance.js';
import { Store } from './domain.js';
import { operate } from './operations.js';

async function fixture(t: TestContext) {
  const dir = await mkdtemp(tmpdir() + '/yh-task16-');
  const oldEnv = { ...process.env };
  for (const key of Object.keys(process.env)) delete process.env[key];
  Object.assign(process.env, { PATH: oldEnv.PATH, LANG: 'C.UTF-8', APP_ENV: 'testing', NODE_ENV: 'test',
    DATABASE_URL: `file:${dir}/test.db`, MEDIA_DIRECTORY: `${dir}/media`, MEDIA_STORAGE: 'local',
    DEMO_MODE: 'false', NOTIFICATION_DELIVERY: 'disabled' });
  const password = randomBytes(24).toString('base64url');
  const db = new Database({ demo: false, adminEmail: 'qa16.admin@example.test', adminPassword: password });
  await db.waitUntilReady();
  const server = createApi(db).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = `http://127.0.0.1:${(server.address() as { port: number }).port}/api/app`;
  t.after(async () => {
    server.closeAllConnections(); await new Promise<void>(r => server.close(() => r())); await db.close();
    for (const key of Object.keys(process.env)) delete process.env[key]; Object.assign(process.env, oldEnv);
    await rm(dir, { recursive: true, force: true });
  });
  function client() {
    let cookie = '';
    return {
      async get(token = '') {
        const r = await fetch(url, { headers: { cookie, 'X-Booking-Token': token }, signal: AbortSignal.timeout(20000) });
        assert.equal(r.status, 200); return (await r.json()).state;
      },
      async action(action: string, args: unknown[]) {
        const r = await fetch(url, { method: 'POST', headers: { cookie, 'Content-Type': 'application/json', 'X-Requested-With': 'YerevanHub' },
          body: JSON.stringify({ action, args }), signal: AbortSignal.timeout(20000) });
        const next = r.headers.get('set-cookie'); if (next) cookie = next.split(';')[0];
        return { status: r.status, data: await r.json() };
      },
      async ok(action: string, args: unknown[]) {
        const result = await this.action(action, args); assert.equal(result.data.success, true, action); return result.data;
      },
    };
  }
  const admin = client(); await admin.ok('login', ['qa16.admin@example.test', password]);
  async function property(label: string, published = true) {
    const h = completeHostel(); h.name = translatedFixture(label); h.isPublished = published;
    h.listingStatus = published ? 'published' : 'draft';
    h.commissionRule = { type: 'percent', value: 10, appliesOn: 'confirmed' };
    await admin.ok('saveHostel', [h]); return h;
  }
  async function integrity() {
    assert.equal((await db.client.execute('PRAGMA integrity_check')).rows[0].integrity_check, 'ok');
    assert.deepEqual((await db.client.execute('PRAGMA foreign_key_check')).rows, []);
  }
  return { db, admin, client, property, integrity };
}

test('QA16: occupied overdue bed cannot be blocked or allocated today despite a spare bed', async t => {
  const { db, admin, property, integrity } = await fixture(t), hostel = await property('QA16 reception');
  const room = hostel.roomTypes[0], [occupied, spare] = room.physicalUnits!, today = yerevanToday();
  let historicalId = '';
  // Controlled historical clock: a genuine domain/operation lifecycle on a disposable database.
  await db.transaction(async state => {
    const past = addCalendarDays(today, -3);
    const store = new Store(state, true, { now: () => new Date(past + 'T08:00:00Z') });
    store.getState().currentUser = state.users.find(u => u.role === 'admin')!;
    const result = store.createBooking({ acceptedTerms: true, hostelId: hostel.id, roomTypeId: room.id,
      guestName: 'Historical synthetic guest', guestContact: 'historical@example.test', contactType: 'email',
      checkIn: past, checkOut: addCalendarDays(past, 1), quantity: 1, guestsCount: 1 });
    assert.equal(result.success, true); historicalId = result.booking!.id;
    assert.equal(store.updateBookingStatus(historicalId, 'confirmed').success, true);
    await operate(store, 'assignUnits', [historicalId, [occupied.id]]);
    await operate(store, 'recordStayEvent', [historicalId, 'check_in', 'Historical arrival']);
    Object.assign(state, store.getState());
  });
  const block = { hostelId: hostel.id, roomTypeId: room.id, unitIds: [occupied.id], from: today,
    to: addCalendarDays(today, 1), reason: 'Maintenance' };
  assert.equal((await admin.action('blockUnits', [block])).data.success, false, 'occupied bed must not be blocked');
  assert.equal((await db.client.execute('SELECT COUNT(*) AS n FROM unit_blocks')).rows[0].n, 0);
  const external = await admin.ok('recordExternalBooking', [{ ...block, guestName: 'New guest', guestContact: 'new@example.test',
    contactType: 'email', checkIn: today, checkOut: block.to, quantity: 1, guestsCount: 1,
    source: 'telephone', acceptedTerms: true, reason: 'Telephone reservation', idempotencyKey: randomUUID() }]);
  assert.equal((await admin.action('assignUnits', [external.booking.id, [occupied.id]])).data.success, false);
  await admin.ok('assignUnits', [external.booking.id, [spare.id]]);
  await admin.ok('recordStayEvent', [historicalId, 'check_out', 'Actual departure']);
  await admin.ok('blockUnits', [block]);
  assert.equal((await db.client.execute('SELECT COUNT(*) AS n FROM unit_block_units')).rows[0].n, 1);
  await integrity();
});

test('QA16: three properties, two managers, pending competition, coupon, reception and integer finance persist', async t => {
  const { db, admin, client, property, integrity } = await fixture(t);
  const h1 = await property('QA16 A'), h2 = await property('QA16 B'), h3 = await property('QA16 C', false);
  const managerA = client(), managerB = client(), traveler = client(), visitor = client();
  const passwordA = randomBytes(24).toString('base64url'), passwordB = randomBytes(24).toString('base64url');
  await admin.ok('createHostelManager', [{ name: 'QA16 manager A', email: 'manager-a@example.test', initialPassword: passwordA, assignedHostelIds: [h1.id, h2.id] }]);
  await admin.ok('createHostelManager', [{ name: 'QA16 manager B', email: 'manager-b@example.test', initialPassword: passwordB, assignedHostelIds: [h3.id] }]);
  await managerA.ok('login', ['manager-a@example.test', passwordA]); await managerB.ok('login', ['manager-b@example.test', passwordB]);
  await traveler.ok('registerTraveler', ['QA16 traveler', 'traveler@example.test', null, randomBytes(24).toString('base64url')]);
  const publicState = await visitor.get();
  assert.deepEqual(publicState.hostels.map((h: { id: string }) => h.id).sort(), [h1.id, h2.id].sort());
  const room = h1.roomTypes[1], from = addCalendarDays(yerevanToday(), 2), to = addCalendarDays(from, 2);
  const listing = publicState.hostels.find((h: { id: string }) => h.id === h1.id);
  await managerA.ok('setCapacity', [h2.id, h2.roomTypes[0].id, from, 1]);
  await managerB.ok('setCapacity', [h3.id, h3.roomTypes[0].id, from, 1]);
  await admin.ok('addCoupon', [{ code: 'QA16-TEN', percent: 10, minAmountAMD: 0, maxUses: 1, usedCount: 0, active: true,
    startsAt: new Date(Date.now() - 60000).toISOString(), expiresAt: new Date(Date.now() + 86400000).toISOString(), description: 'Synthetic' }]);
  const input = { acceptedTerms: true, expectedHostelUpdatedAt: listing.updatedAt, idempotencyKey: randomUUID(), hostelId: h1.id,
    roomTypeId: room.id, guestName: 'QA16 guest', contactType: 'email', guestContact: 'traveler@example.test',
    checkIn: from, checkOut: to, guestsCount: 2, quantity: 1, couponCode: 'QA16-TEN' };
  const a = (await traveler.ok('createBooking', [input])).booking;
  assert.equal(a.status, 'pending'); assert.equal(a.finalAmountAMD, 32400);
  assert.equal((await traveler.ok('createBooking', [input])).booking.id, a.id);
  const b = (await visitor.ok('createBooking', [{ ...input, idempotencyKey: randomUUID(), guestName: 'QA16 second guest', couponCode: undefined }])).booking;
  const results = await Promise.all([managerA.action('updateBookingStatus', [a.id, 'confirmed']), managerA.action('updateBookingStatus', [b.id, 'confirmed'])]);
  assert.equal(results.filter(x => x.data.success).length, 1);
  const rows = (await db.client.execute({ sql: 'SELECT id,status,final_amount_amd FROM bookings WHERE hostel_id=?', args: [h1.id] })).rows;
  assert.equal(rows.length, 2); assert.equal(rows.filter(r => r.status === 'confirmed').length, 1);
  const winner = String(rows.find(r => r.status === 'confirmed')!.id);
  const loser = winner === a.id ? b.id : a.id;
  await managerA.ok('updateBookingStatus', [loser, 'rejected', 'No remaining room']);
  assert.equal((await managerA.action('setCapacity', [h1.id, room.id, from, 0])).data.success, false);
  const manual = (await managerA.ok('recordExternalBooking', [{ hostelId: h2.id, roomTypeId: h2.roomTypes[0].id,
    guestName: 'Walk-in guest', guestContact: 'walkin@example.test', contactType: 'email', checkIn: yerevanToday(),
    checkOut: addCalendarDays(yerevanToday(), 1), guestsCount: 1, quantity: 1, source: 'walk_in', reason: 'Conditions accepted',
    acceptedTerms: true, idempotencyKey: randomUUID() }])).booking;
  await managerA.ok('assignUnits', [manual.id, [h2.roomTypes[0].physicalUnits![0].id]]);
  assert.equal((await managerA.action('recordStayEvent', [manual.id, 'check_out', 'Not arrived'])).data.success, false);
  await managerA.ok('recordStayEvent', [manual.id, 'check_in', 'Arrived']);
  await managerA.ok('recordStayEvent', [manual.id, 'check_out', 'Departed']);
  const payment = [manual.id, 'property_payment', 5000, 'Cash collected', randomUUID()];
  await managerA.ok('recordFinanceEntry', payment); await managerA.ok('recordFinanceEntry', payment);
  await managerA.ok('recordFinanceEntry', [manual.id, 'property_payment', -1000, 'Refund', randomUUID()]);
  await admin.ok('recordFinanceEntry', [manual.id, 'settlement', 200, 'Commission transfer', randomUUID()]);
  const state = await admin.get(), saved = state.bookings.find((b: { id: string }) => b.id === manual.id);
  assert.equal(saved.status, 'completed'); assert.equal(saved.finalAmountAMD, 5000);
  const report = financeSummary([saved], state.financeEntries.filter((e: { bookingId: string }) => e.bookingId === manual.id));
  assert.equal(report.reservationValue, 5000); assert.equal(report.propertyPayment, 4000);
  assert.equal(report.expected, 500); assert.equal(report.received, 200); assert.equal(report.balance, 300);
  assert.equal((await db.client.execute('SELECT COUNT(*) AS n FROM finance_entries')).rows[0].n, 3);
  const absent = (await managerA.ok('recordExternalBooking', [{ hostelId: h2.id, roomTypeId: h2.roomTypes[0].id,
    guestName: 'Absent guest', guestContact: 'absent@example.test', contactType: 'email', checkIn: yerevanToday(),
    checkOut: addCalendarDays(yerevanToday(), 1), guestsCount: 1, quantity: 1, source: 'telephone',
    reason: 'Conditions accepted', acceptedTerms: true, idempotencyKey: randomUUID() }])).booking;
  await managerA.ok('recordStayEvent', [absent.id, 'no_show', 'Guest did not arrive']);
  const absentRow = (await db.client.execute({ sql: 'SELECT status,checked_in_at FROM bookings WHERE id=?', args: [absent.id] })).rows[0];
  assert.equal(absentRow.status, 'no_show'); assert.equal(absentRow.checked_in_at, null);
  assert.equal((await visitor.get()).bookings.length, 0);
  assert.equal((await traveler.get()).bookings.some((booking: { id: string }) => booking.id === a.id), true);
  await integrity();
});
