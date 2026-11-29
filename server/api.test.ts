import {migrateAuthorization} from './authorization.js';
import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import { Database } from './database.js';
import { createApi } from './api.js';
import { addCalendarDays, yerevanToday } from '../src/utils/dates.js';
import { deliverNotifications } from './notifications.js';
import type { Article, ClientState } from '../src/types/index.js';

async function fixture(t: TestContext) {
  const directory = await mkdtemp(path.join(tmpdir(), 'yh-api-'));
  const database = new Database({ url: `file:${directory}/test.db`, demo: true });
  const server = createApi(database).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address() as { port: number };
  const base = `http://127.0.0.1:${address.port}/api/app`;
  t.after(async () => { server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve())); await database.close(); await rm(directory, { recursive: true, force: true }); });
  function client() {
    let cookie = '';
    return {
      async get(token = '', inquiryToken = '') { const response = await fetch(base, { headers: { cookie, 'X-Booking-Token': token, 'X-Inquiry-Token': inquiryToken } }); const data = await response.json() as { state: ClientState }; return { response, ...data }; },
      async action(action: string, args: unknown[], extra: Record<string,string> = {}) {
        if(action==='createBooking'){const payload=args[0] as {hostelId:string};const {state}=await this.get();args=[{acceptedTerms:true,idempotencyKey:crypto.randomUUID(),expectedHostelUpdatedAt:state.hostels.find(item=>item.id===payload.hostelId)?.updatedAt??'missing',...payload}];}
        const response = await fetch(base, { method: 'POST', headers: { cookie, 'Content-Type': 'application/json', 'X-Requested-With': 'YerevanHub', ...extra }, body: JSON.stringify({ action, args }) });
        const next = response.headers.get('set-cookie'); if (next) cookie = next.split(';')[0];
        const data = await response.json(); return { response, data };
      },
      get cookie() { return cookie; },
    };
  }
  const visitor = client(); const initial = await visitor.get(); const hostel = initial.state.hostels[0];
  const checkIn = addCalendarDays(yerevanToday(), 2); const checkOut = addCalendarDays(checkIn, 2);
  const booking = { hostelId: hostel.id, roomTypeId: hostel.roomTypes[0].id, guestName: 'API Guest', contactType: 'email', guestContact: 'guest@example.test', checkIn, checkOut, quantity: 1, guestsCount: 1 };
  return { database, databaseUrl:`file:${directory}/test.db`, base, client, visitor, hostel, booking };
}

test('failed password changes consume the rate limit even when their writes roll back', async t => {
  const { client, database } = await fixture(t);
  const admin = client();
  await admin.action('login', ['admin@yerevanhub.com', 'Admin@2026']);
  for (let attempt = 0; attempt < 10; attempt++) {
    const rejected = await admin.action('changePassword', ['Wrong-password-42', 'New-password-42']);
    assert.equal(rejected.response.status, 400);
  }
  const limited = await admin.action('changePassword', ['Admin@2026', 'New-password-42']);
  assert.equal(limited.response.status, 429);
  assert.ok(Number(limited.response.headers.get('retry-after')) > 0);
  await database.sqlTransaction(async tx => { await tx.execute('UPDATE rate_limits SET expires_at=0'); });
  assert.equal((await admin.action('changePassword', ['Admin@2026', 'New-password-42'])).data.success, true);
});

async function receptionFixture(t: TestContext) {
  const fixtureData = await fixture(t);
  const { completeHostel } = await import('./property-fixtures.js');
  const admin = fixtureData.client();
  await admin.action('login', ['admin@yerevanhub.com', 'Admin@2026']);
  const hostel = completeHostel();
  hostel.isPublished = true; hostel.listingStatus = 'published';
  assert.equal((await admin.action('saveHostel', [hostel])).data.success, true);
  const room = hostel.roomTypes[0];
  const request = { hostelId: hostel.id, roomTypeId: room.id, guestName: 'Reception Guest',
    guestContact: 'reception@example.test', contactType: 'email', checkIn: yerevanToday(),
    checkOut: addCalendarDays(yerevanToday(), 2), guestsCount: 1, quantity: 1, source: 'walk_in',
    reason: 'Guest accepted terms', acceptedTerms: true, idempotencyKey: crypto.randomUUID() };
  return { ...fixtureData, admin, hostel, room, request };
}

test('coupon codes are private to admins while guests can validate and redeem a known code', async t => {
  const { admin, visitor, booking, database } = await receptionFixture(t);
  await database.transaction(async state => {
    state.coupons.push({ code: 'INVITE-ONLY-17', percent: 17, minAmountAMD: 0, maxUses: 1,
      usedCount: 0, active: true, startsAt: new Date(Date.now() - 60000).toISOString(),
      expiresAt: new Date(Date.now() + 86400000).toISOString(), description: 'Private promotion' });
  });
  assert.deepEqual((await visitor.get()).state.coupons, []);
  assert.ok((await admin.get()).state.coupons.some(c => c.code === 'INVITE-ONLY-17'));
  const quote = await visitor.action('checkCoupon', ['INVITE-ONLY-17', 100000]);
  assert.equal(quote.data.coupon.percent, 17);
  assert.deepEqual(quote.data.state.coupons, []);
  const created = await visitor.action('createBooking', [{ ...booking, couponCode: 'INVITE-ONLY-17' }]);
  assert.equal(created.data.success, true);
  assert.equal(created.data.booking.discountPercent, 17);
  assert.equal((await visitor.action('checkCoupon', ['INVITE-ONLY-17', 100000])).data.success, false);
});

test('a checked-in stay cannot be cancelled to release an occupied bed', async t => {
  const { admin, room, request } = await receptionFixture(t);
  const b = (await admin.action('recordExternalBooking', [request])).data.booking;
  assert.equal((await admin.action('assignUnits', [b.id, [room.physicalUnits![0].id]])).data.success, true);
  assert.equal((await admin.action('recordStayEvent', [b.id, 'check_in', 'Guest arrived'])).data.success, true);
  assert.equal((await admin.action('updateBookingStatus', [b.id, 'cancelled', 'Cancel after arrival'])).data.success, false);
  const saved = (await admin.get()).state.bookings.find(item => item.id === b.id)!;
  assert.equal(saved.status, 'confirmed');
  assert.equal(saved.checkedOutAt, undefined);
  assert.equal((await admin.action('recordStayEvent', [b.id, 'check_out', 'Guest departed'])).data.success, true);
});

test('moving a checked-in guest cannot take a bed still occupied by an overdue guest', async t => {
  const { admin, room, request, database } = await receptionFixture(t);
  const first = (await admin.action('recordExternalBooking', [request])).data.booking;
  await admin.action('assignUnits', [first.id, [room.physicalUnits![0].id]]);
  await admin.action('recordStayEvent', [first.id, 'check_in', 'Arrived']);
  await database.transaction(async state => {
    const overdue = state.bookings.find(b => b.id === first.id)!;
    overdue.checkIn = addCalendarDays(yerevanToday(), -5);
    overdue.checkOut = addCalendarDays(yerevanToday(), -3);
  });
  const second = (await admin.action('recordExternalBooking', [{ ...request, idempotencyKey: crypto.randomUUID() }])).data.booking;
  await admin.action('assignUnits', [second.id, [room.physicalUnits![1].id]]);
  assert.equal((await admin.action('recordStayEvent', [second.id, 'check_in', 'Arrived'])).data.success, true);
  assert.equal((await admin.action('assignUnits', [second.id, [room.physicalUnits![0].id]])).data.success, false);
  assert.deepEqual((await admin.get()).state.bookings.find(b => b.id === second.id)!.assignedUnitIds, [room.physicalUnits![1].id]);
  await admin.action('recordStayEvent', [first.id, 'check_out', 'Overdue guest left']);
  assert.equal((await admin.action('assignUnits', [second.id, [room.physicalUnits![0].id]])).data.success, true);
});

test('room capacity edits count maintenance blocks together with confirmed reservations', async t => {
  const { admin, hostel, room, request } = await receptionFixture(t);
  const blocked = await admin.action('blockUnits', [{ hostelId: hostel.id, roomTypeId: room.id,
    unitIds: [room.physicalUnits![0].id], from: request.checkIn, to: request.checkOut, reason: 'Maintenance' }]);
  assert.equal(blocked.data.success, true);
  const b = (await admin.action('recordExternalBooking', [request])).data.booking;
  const edited = structuredClone(hostel);
  edited.roomTypes[0].totalBedsOrRooms = 1;
  edited.roomTypes[0].physicalUnits = [room.physicalUnits![0]];
  assert.equal((await admin.action('saveHostel', [edited])).data.success, false);
  assert.equal((await admin.get()).state.hostels.find(h => h.id === hostel.id)!.roomTypes[0].totalBedsOrRooms, 2);
  await admin.action('updateBookingStatus', [b.id, 'cancelled', 'Plans changed']);
  assert.equal((await admin.action('saveHostel', [edited])).data.success, true);
});

test('public property and booking action responses hide internal commission and staff history', async t => {
  const { admin, visitor, hostel, room, request } = await receptionFixture(t);
  hostel.commissionRule = { type: 'percent', value: 17, appliesOn: 'confirmed' };
  await admin.action('saveHostel', [hostel]);
  assert.equal((await visitor.get()).state.hostels.find(h => h.id === hostel.id)!.commissionRule, undefined);
  assert.equal((await admin.get()).state.hostels.find(h => h.id === hostel.id)!.commissionRule?.value, 17);
  const payload = { ...request, source: undefined, reason: undefined };
  const first = (await visitor.action('createBooking', [payload])).data.booking;
  assert.ok(first);
  await admin.action('updateBookingStatus', [first.id, 'confirmed']);
  await admin.action('recordFinanceEntry', [first.id, 'adjustment', 500, 'INTERNAL-FINANCE-NOTE', crypto.randomUUID()]);
  const retry = (await visitor.action('createBooking', [payload])).data.booking;
  assert.equal(retry.id, first.id);
  assert.equal(retry.commissionRule, undefined);
  assert.ok(retry.history.every(event => event.actorId === '' && !event.action.startsWith('finance_')));
  assert.ok(!JSON.stringify(retry).includes('INTERNAL-FINANCE-NOTE'));
});

for (const scenario of [
  { name: 'weekly discount expires after shortening', nights: 7, nextNights: 2, coupon: false, percent: 0, source: 'none' },
  { name: 'monthly discount becomes weekly after shortening', nights: 28, nextNights: 7, coupon: false, percent: 20, source: 'weekly' },
  { name: 'an actual coupon remains on a short stay', nights: 2, nextNights: 3, coupon: true, percent: 10, source: 'coupon' },
  { name: 'a better weekly discount releases the coupon', nights: 2, nextNights: 7, coupon: true, percent: 20, source: 'weekly' },
]) {
  test(`booking changes: ${scenario.name}`, async t => {
    const { completeHostel } = await import('./property-fixtures.js');
    const { client, visitor, booking, database } = await fixture(t);
    const admin = client();
    assert.equal((await admin.action('login', ['admin@yerevanhub.com', 'Admin@2026'])).data.success, true);
    const hostel = completeHostel();
    hostel.isPublished = true; hostel.listingStatus = 'published';
    const room = hostel.roomTypes[1];
    room.pricingRules = { minimumNights: 1, weekendDays: [], weeklyDiscountPercent: 20, monthlyDiscountPercent: 30, overrides: [] };
    assert.equal((await admin.action('saveHostel', [hostel])).data.success, true);
    await database.transaction(async state => {
      state.coupons.push({ code: 'STAY10', percent: 10, minAmountAMD: 0, maxUses: 1, usedCount: 0, active: true,
        startsAt: new Date(Date.now() - 60000).toISOString(), expiresAt: new Date(Date.now() + 86400000).toISOString(), description: 'Change test' });
    });
    const created = await visitor.action('createBooking', [{ ...booking, hostelId: hostel.id, roomTypeId: room.id,
      checkOut: addCalendarDays(booking.checkIn, scenario.nights), ...(scenario.coupon ? { couponCode: 'STAY10' } : {}) }]);
    assert.equal(created.data.success, true);
    const b = created.data.booking;
    const changed = await visitor.action('requestBookingChange', [b.privateToken, {
      checkIn: b.checkIn, checkOut: addCalendarDays(b.checkIn, scenario.nextNights), guestsCount: 1, reason: 'Revised travel dates',
    }]);
    assert.equal(changed.data.success, true);
    const proposal = changed.data.proposal;
    assert.equal(proposal.pricing.discountPercent, scenario.percent);
    assert.equal(proposal.pricing.discountSource, scenario.source);
    assert.equal(proposal.amountAMD, room.pricePerNightAMD * scenario.nextNights * (1 - scenario.percent / 100));
    assert.equal((await visitor.action('acceptBookingChange', [proposal.id, b.privateToken])).data.success, true);
    assert.equal((await admin.action('applyBookingChange', [proposal.id, 'Accepted revised dates'])).data.success, true);
    const saved = (await visitor.get(b.privateToken)).state.bookings[0];
    assert.equal(saved.discountPercent, scenario.percent);
    assert.equal(saved.agreement?.discountSource, scenario.source);
    assert.equal(saved.finalAmountAMD, proposal.amountAMD);
    assert.equal(saved.couponCode, scenario.source === 'coupon' ? 'STAY10' : undefined);
    await database.transaction(async state => {
      assert.equal(state.coupons.find(c => c.code === 'STAY10')!.usedCount, scenario.source === 'coupon' ? 1 : 0);
    });
  });
}

test('arrival guides accept stored media URLs and reject unsupported image URLs without changing the guide', async t => {
  const { client, hostel } = await fixture(t);
  const admin = client();
  await admin.action('login', ['admin@yerevanhub.com', 'Admin@2026']);
  const guide = { addressArmenianForTaxi: 'Երևան', directionsFa: 'ورودی', directionsHy: 'Մուտք',
    entrancePhoto: `/api/app?media=${crypto.randomUUID()}`, floorAndDoorCode: 'PRIVATE-CODE', phone: '+37491123456' };
  const result = await admin.action('updateArrivalGuide', [hostel.id, guide]);
  assert.equal(result.response.status, 200);
  assert.equal(result.data.success, true);
  assert.equal((await admin.get()).state.hostels.find(h => h.id === hostel.id)!.entrancePhoto, guide.entrancePhoto);
  for (const entrancePhoto of ['javascript:alert(1)', '/other-path', 'http://example.test/image.jpg']) {
    assert.equal((await admin.action('updateArrivalGuide', [hostel.id, { ...guide, entrancePhoto }])).response.status, 400);
  }
  assert.equal((await admin.get()).state.hostels.find(h => h.id === hostel.id)!.entrancePhoto, guide.entrancePhoto);
});

test('a consumed coupon cannot be deleted and reused while existing bookings still reserve its uses', async t => {
  const { client, visitor, booking, database } = await fixture(t);
  const admin = client();
  await admin.action('login', ['admin@yerevanhub.com', 'Admin@2026']);
  const coupon = { code: 'LIMITED', percent: 10, minAmountAMD: 0, maxUses: 1, usedCount: 0, active: true,
    startsAt: new Date(Date.now() - 60000).toISOString(), expiresAt: new Date(Date.now() + 86400000).toISOString(), description: 'One use' };
  assert.equal((await admin.action('addCoupon', [coupon])).data.success, true);
  const created = await visitor.action('createBooking', [{ ...booking, couponCode: coupon.code }]);
  assert.equal(created.data.success, true);
  const deletion = await admin.action('deleteCoupon', [coupon.code], { 'X-App-Language': 'en' });
  assert.equal(deletion.response.status, 400);
  assert.match(deletion.data.error, /deactivate/i);
  assert.equal((await admin.action('toggleCoupon', [coupon.code])).data.success, true);
  await database.transaction(async state => {
    const saved = state.coupons.find(c => c.code === coupon.code)!;
    assert.equal(saved.usedCount, 1); assert.equal(saved.active, false);
  });
  assert.equal((await visitor.action('cancelBookingByGuest', [created.data.booking.privateToken, 'Plans changed'])).data.success, true);
  assert.equal((await admin.action('deleteCoupon', [coupon.code])).data.success, true);
  assert.equal((await admin.action('addCoupon', [coupon])).data.success, true);
  assert.equal((await visitor.action('createBooking', [{ ...booking, couponCode: coupon.code }])).data.success, true);
  await visitor.action('cancelBookingByGuest', [created.data.booking.privateToken, 'Repeat cancellation']);
  await database.transaction(async state => assert.equal(state.coupons.find(c => c.code === coupon.code)!.usedCount, 1));
});

test('bootstrap rejects credentials that the login API cannot accept without creating an administrator', async t => {
  const directory = await mkdtemp(path.join(tmpdir(), 'yh-bootstrap-validation-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  for (const [index, credentials] of [
    { adminEmail: 'admin@example.test', adminPassword: 'x'.repeat(129) },
    { adminEmail: 'admin..invalid@example.test', adminPassword: 'Valid-password-42' },
  ].entries()) {
    const database = new Database({ url: `file:${directory}/${index}.db`, demo: false, ...credentials });
    try {
      await assert.rejects(database.publicState(), /Bootstrap admin/);
      const result = await database.client.execute("SELECT COUNT(*) AS count FROM users WHERE role='admin'");
      assert.equal(result.rows[0].count, 0);
    } finally { await database.close().catch(() => {}); }
  }
});

test('the maximum bootstrap password length can log in through the API', async t => {
  const directory = await mkdtemp(path.join(tmpdir(), 'yh-bootstrap-login-'));
  const password = 'x'.repeat(128);
  const database = new Database({ url: `file:${directory}/test.db`, demo: false, adminEmail: 'admin@example.test', adminPassword: password });
  const server = createApi(database).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve()));
    await database.close(); await rm(directory, { recursive: true, force: true });
  });
  const response = await fetch(`http://127.0.0.1:${(server.address() as { port: number }).port}/api/app`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'YerevanHub' },
    body: JSON.stringify({ action: 'login', args: ['admin@example.test', password] }),
  });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).state.currentUser.role, 'admin');
});

for (const history of ['pending', 'completed', 'released_block'] as const) {
  test(`room deletion protects ${history} references with a usable error and preserves records`, async t => {
    const { completeHostel } = await import('./property-fixtures.js');
    const { visitor, client, booking, database } = await fixture(t);
    const admin = client();
    await admin.action('login', ['admin@yerevanhub.com', 'Admin@2026']);
    const hostel = completeHostel();
    hostel.isPublished = true; hostel.listingStatus = 'published';
    assert.equal((await admin.action('saveHostel', [hostel])).data.success, true);
    const room = hostel.roomTypes[0];
    if (history === 'released_block') {
      assert.equal((await admin.action('blockUnits', [{ hostelId: hostel.id, roomTypeId: room.id,
        unitIds: [room.physicalUnits![0].id], from: booking.checkIn, to: booking.checkOut, reason: 'Maintenance' }])).data.success, true);
      await database.transaction(async state => {
        state.unitBlocks!.find(block => block.hostelId === hostel.id)!.releasedAt = new Date().toISOString();
      });
    } else {
      const created = await visitor.action('createBooking', [{ ...booking, hostelId: hostel.id, roomTypeId: room.id }]);
      assert.equal(created.data.success, true);
      if (history === 'completed') {
        assert.equal((await admin.action('updateBookingStatus', [created.data.booking.id, 'confirmed'])).data.success, true);
        assert.equal((await admin.action('assignUnits', [created.data.booking.id, [room.physicalUnits![0].id]])).data.success, true);
        await database.transaction(async state => {
          const saved = state.bookings.find(b => b.id === created.data.booking.id)!;
          saved.status = 'completed'; saved.checkIn = addCalendarDays(yerevanToday(), -5); saved.checkOut = addCalendarDays(yerevanToday(), -3);
        });
      }
    }
    const edited = { ...hostel, roomTypes: hostel.roomTypes.filter(r => r.id !== room.id) };
    const result = await admin.action('saveHostel', [edited], { 'X-App-Language': 'en' });
    assert.equal(result.response.status, 400);
    assert.match(result.data.error, /booking|block/i);
    const saved = (await admin.get()).state;
    assert.ok(saved.hostels.find(h => h.id === hostel.id)!.roomTypes.some(r => r.id === room.id));
    if (history === 'released_block') assert.ok(saved.unitBlocks?.some(b => b.hostelId === hostel.id && b.releasedAt));
    else assert.ok(saved.bookings.some(b => b.hostelId === hostel.id && b.status === history));
    if (history !== 'pending') {
      const removedUnit = structuredClone(hostel);
      removedUnit.roomTypes[0].physicalUnits = [room.physicalUnits![1]];
      removedUnit.roomTypes[0].totalBedsOrRooms = 1;
      const unitResult = await admin.action('saveHostel', [removedUnit], { 'X-App-Language': 'en' });
      assert.equal(unitResult.response.status, 400);
      assert.match(unitResult.data.error, /unit|assigned|block/i);
      assert.equal((await admin.get()).state.hostels.find(h => h.id === hostel.id)!.roomTypes[0].physicalUnits?.length, 2);
    }
    // A different room with no references can still be removed.
    assert.equal((await admin.action('saveHostel', [{ ...hostel, roomTypes: [room] }])).data.success, true);
  });
}

test('public API never returns identities, guest records, internal addresses, credentials or door codes', async t => {
  const { visitor, database } = await fixture(t);
  await database.transaction(async state => { state.hostels[0].floorAndDoorCode = 'PRIVATE-DOOR-998'; state.rentals[0].landlordInternalNotes = 'PRIVATE-LANDLORD'; });
  const { state } = await visitor.get();
  assert.deepEqual(state.users, []); assert.deepEqual(state.bookings, []); assert.deepEqual(state.auditLogs, []);
  assert.ok(!JSON.stringify(state).includes('PRIVATE-DOOR-998'));
  assert.ok(!JSON.stringify(state).includes('PRIVATE-LANDLORD'));
  assert.ok(!('credentials' in state));
});

test('sessions are server-verified, HttpOnly, revoked on logout, and public demo passwords fail on a production-like database', async t => {
  const { visitor, client, database } = await fixture(t);
  assert.equal((await visitor.action('login',['admin@yerevanhub.com','wrong-password'])).data.success, false);
  const login = await visitor.action('login',['admin@yerevanhub.com','Admin@2026']);
  assert.equal(login.data.success, true); assert.match(login.response.headers.get('set-cookie')!, /HttpOnly/);
  assert.match(login.response.headers.get('set-cookie')!, /SameSite=Lax/);
  assert.equal((await visitor.get()).state.currentUser?.role, 'admin');
  assert.equal((await client().get()).state.currentUser, null);
  await visitor.action('logout',[]); assert.equal((await visitor.get()).state.currentUser, null);
  await database.transaction(async state => { state.users=[]; state.credentials={}; });
  assert.equal((await visitor.action('login',['admin@yerevanhub.com','Admin@2026'])).data.success, false);
});

test('registration stores a verifier, not plaintext, and logins survive a new browser session', async t => {
  const { visitor, client, database } = await fixture(t);
  const registered = await visitor.action('registerTraveler',['Guest','traveler@sample.test',null,'Long-password-42']);
  assert.equal(registered.data.success,true);
  assert.equal(registered.data.state.currentUser.role,'traveler');
  await database.transaction(async state => { assert.ok(!JSON.stringify(state).includes('Long-password-42')); assert.equal(state.credentials[registered.data.user.id].hash.length,64); });
  assert.equal((await client().action('login',['traveler@sample.test','Long-password-42'])).data.success,true);
});

test('guest booking persists and exact private tracking works in an unrelated browser', async t => {
  const { visitor, client, booking, database } = await fixture(t);
  const created = await visitor.action('createBooking',[booking]);
  assert.equal(created.data.success,true);
  const token = created.data.booking.privateToken;
  assert.equal((await client().get()).state.bookings.length,0);
  assert.equal((await client().get('unknown-token')).state.bookings.length,0);
  assert.equal((await client().get(token)).state.bookings[0].guestName,'API Guest');
  const admin = client(); await admin.action('login',['admin@yerevanhub.com','Admin@2026']);
  await admin.action('updateArrivalGuide',[booking.hostelId,{addressArmenianForTaxi:'Երևան',directionsFa:'ورودی',directionsHy:'Մուտք',entrancePhoto:'',floorAndDoorCode:'PRIVATE-CODE-87',phone:'+37491123456'}]);
  assert.ok(!JSON.stringify((await client().get(token)).state.hostels).includes('PRIVATE-CODE-87'));
  assert.equal((await admin.action('updateBookingStatus',[created.data.booking.id,'confirmed'])).data.success,true);
  assert.ok(!JSON.stringify((await client().get(token)).state.hostels).includes('PRIVATE-CODE-87'));
  await database.transaction(async state=>{const entry=state.bookings.find(item=>item.privateToken===token)!;entry.checkIn=yerevanToday();entry.checkOut=addCalendarDays(yerevanToday(),1);});
  assert.ok(JSON.stringify((await client().get(token)).state.hostels).includes('PRIVATE-CODE-87'));
  await database.transaction(async state=>{const entry=state.bookings.find(item=>item.privateToken===token)!;entry.checkIn=addCalendarDays(yerevanToday(),-1);entry.checkOut=yerevanToday();if(entry.agreement)entry.agreement.checkOutTime='00:00';});
  assert.ok(!JSON.stringify((await client().get(token)).state.hostels).includes('PRIVATE-CODE-87'));
  assert.ok(!JSON.stringify((await client().get()).state.hostels).includes('PRIVATE-CODE-87'));
  await database.transaction(async (_state,tx) => { assert.ok((await tx.execute('SELECT id FROM outbox')).rows.length>0); });
});

test('concurrent confirmations obey daily capacity and managers cannot edit another hostel', async t => {
  const { visitor, client, booking } = await fixture(t);
  const admin = client(); await admin.action('login',['admin@yerevanhub.com','Admin@2026']);
  for(let offset=0;offset<2;offset++) assert.equal((await admin.action('setCapacity',[booking.hostelId,booking.roomTypeId,addCalendarDays(booking.checkIn,offset),1])).data.success,true);
  const first = (await visitor.action('createBooking',[booking])).data.booking;
  const second = (await visitor.action('createBooking',[booking])).data.booking;
  const results = await Promise.all([admin.action('updateBookingStatus',[first.id,'confirmed']),admin.action('updateBookingStatus',[second.id,'confirmed'])]);
  assert.equal(results.filter(r=>r.data.success).length,1);
  const day = (await visitor.get()).state.availability.find(day=>day.roomTypeId===booking.roomTypeId && day.date===booking.checkIn)!;
  assert.equal(day.available,0);
  assert.equal((await visitor.action('setCapacity',[booking.hostelId,booking.roomTypeId,booking.checkIn,2])).response.status,403);
  const manager = client(); await manager.action('login',['manager.cascade@yerevanhub.com','Hostel@2026']);
  assert.equal((await manager.action('setCapacity',[booking.hostelId,booking.roomTypeId,booking.checkIn,2])).response.status,403);
  const lowered = await admin.action('setCapacity',[booking.hostelId,booking.roomTypeId,booking.checkIn,0]); assert.equal(lowered.data.success,false);
});

test('rejects malformed data, arbitrary mutations, forged origins and excessive login attempts', async t => {
  const { visitor, booking } = await fixture(t);
  assert.equal((await visitor.action('createBooking',[{...booking,quantity:-1}])).response.status,400);
  assert.equal((await visitor.action('createBooking',[{...booking,checkIn:'2027-02-30'}])).response.status,400);
  assert.equal((await visitor.action('getState',[])).response.status,400);
  assert.equal((await visitor.action('login',['admin@yerevanhub.com','Admin@2026'],{Origin:'https://evil.example'})).response.status,403);
  for(let count=0;count<10;count++) await visitor.action('login',['missing@example.test','wrong-password']);
  assert.equal((await visitor.action('login',['missing@example.test','wrong-password'])).response.status,429);
});

test('only completed past stays can submit category reviews; moderation controls public visibility', async t => {
  const { visitor, client, booking, database } = await fixture(t);
  const created = (await visitor.action('createBooking',[booking])).data.booking;
  const reviewArgs = [created.privateToken,5,'Great stay',{cleanliness:5,safety:4,staff:3,location:4}];
  assert.equal((await visitor.action('submitReview',reviewArgs)).data.success,false);
  await database.transaction(async state=>{const b=state.bookings.find(b=>b.id===created.id)!;b.status='completed';b.checkIn=addCalendarDays(yerevanToday(),-3);b.checkOut=addCalendarDays(yerevanToday(),-1);});
  assert.equal((await visitor.action('submitReview',reviewArgs)).data.success,true);
  assert.equal((await client().get()).state.reviews.length,0);
  const admin=client();await admin.action('login',['admin@yerevanhub.com','Admin@2026']);
  const review=(await admin.get()).state.reviews[0]; assert.equal(review.rating,4);
  await admin.action('moderateReview',[review.id,'approved']);
  assert.equal((await client().get()).state.reviews[0].scores?.cleanliness,5);
  assert.equal((await visitor.action('submitReview',reviewArgs)).data.success,false);
});

test('durable outbox retains unconfigured notifications and retries failed delivery using a mock provider', async t => {
  const { visitor, booking, database } = await fixture(t);
  await visitor.action('createBooking',[booking]);
  const saved={key:process.env.RESEND_API_KEY,from:process.env.NOTIFICATION_FROM};
  delete process.env.RESEND_API_KEY;delete process.env.NOTIFICATION_FROM;
  try {
    let calls=0;
    const fakeFetch: typeof fetch = async () => { calls++; return new Response('',{status:200}); };
    assert.equal((await deliverNotifications(database,fakeFetch)).attempted,0);assert.equal(calls,0);
    process.env.RESEND_API_KEY='test-only';process.env.NOTIFICATION_FROM='test@example.test';
    const failed: typeof fetch=async()=>new Response('',{status:503});
    assert.equal((await deliverNotifications(database,failed)).sent,0);
    await database.transaction(async (_state,tx)=>{await tx.execute("UPDATE outbox SET next_attempt=0 WHERE status='retry'");});
    const result=await deliverNotifications(database,fakeFetch);assert.ok(result.sent>0);assert.ok(calls>0);
  } finally { if(saved.key===undefined)delete process.env.RESEND_API_KEY;else process.env.RESEND_API_KEY=saved.key;if(saved.from===undefined)delete process.env.NOTIFICATION_FROM;else process.env.NOTIFICATION_FROM=saved.from; }
});

test('persistent database can be reopened and bootstrap does not reset an existing administrator', async t => {
  const directory=await mkdtemp(path.join(tmpdir(),'yh-reopen-'));
  const url=`file:${directory}/persistent.db`;
  const first=new Database({url,demo:false});
  await first.transaction(async state=>{assert.equal(state.users.length,0);state.hostels[0].name.en='Persistent hostel';});
  await first.close();
  const next=new Database({url,demo:false,adminEmail:'owner@example.test',adminPassword:'owner-password-123'});
  await next.transaction(async state=>{assert.equal(state.hostels[0].name.en,'Persistent hostel');assert.equal(state.users.filter(u=>u.role==='admin').length,1);});
  await next.close();
  const reopened=new Database({url,demo:false,adminEmail:'other@example.test',adminPassword:'different-password-123'});
  await reopened.transaction(async state=>{assert.equal(state.users.filter(u=>u.role==='admin').length,1);assert.equal(state.users[0].email,'owner@example.test');});
  await reopened.close();await rm(directory,{recursive:true,force:true});
});

test('unconfigured hosted preview is explicitly read-only and contains no private seeded data', async () => {
  const { readOnlyPreview }=await import('./preview.js');
  const state=readOnlyPreview();
  assert.equal(state.previewMode,true);assert.equal(state.demoMode,false);
  assert.equal(state.bookings.length,0);assert.equal(state.users.length,0);assert.equal(state.reviews.length,0);
  assert.ok(state.hostels.length>0);assert.ok(state.hostels.every(h=>h.verification?.status==='unverified' && !h.floorAndDoorCode));
});

test('Vercel API adapter serves read-only browsing and rejects writes without a database', async t => {
  const previous=process.env.DATABASE_URL;delete process.env.DATABASE_URL;
  const {default:endpoint}=await import('../api/app.js');
  const {createServer}=await import('node:http');
  // Vercel invokes the entrypoint before Express has augmented the response.
  const server=createServer(endpoint).listen(0,'127.0.0.1');await once(server,'listening');
  const base=`http://127.0.0.1:${(server.address() as {port:number}).port}/api/app`;
  try {
    const response=await fetch(base);const result=await response.json();
    assert.equal(response.status,200);assert.equal(result.state.previewMode,true);
    assert.equal(response.headers.get('cache-control'),'no-store');
    assert.equal((await fetch(base,{method:'POST'})).status,503);
  } finally {
    server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));
    if(previous===undefined)delete process.env.DATABASE_URL;else process.env.DATABASE_URL=previous;
  }
});

test('hostel location updates require fresh moderation separately from location verification', async t => {
  const { visitor, client, hostel, base } = await fixture(t);
  const {completeHostel}=await import('./property-fixtures.js');
  const initialAdmin=client();await initialAdmin.action('login',['admin@yerevanhub.com','Admin@2026']);
  assert.equal((await initialAdmin.action('saveHostel',[{...completeHostel(),id:hostel.id,listingStatus:'published',isPublished:true}])).data.success,true);
  const point = { lat: 40.7891, lng: 43.8473, verified: false };
  assert.equal((await visitor.action('updateHostelLocation', [hostel.id, point])).response.status, 403);
  const manager = client();
  await manager.action('login', ['manager.kentron@yerevanhub.com', 'Hostel@2026']);
  assert.equal((await manager.action('updateHostelLocation', [hostel.id, { ...point, verified: true, note: 'Checked' }])).response.status, 403);
  assert.equal((await manager.action('updateHostelLocation', [hostel.id, point])).data.success, true);
  assert.equal((await visitor.get()).state.hostels.some(h=>h.id===hostel.id),false);
  const moderator=client();await moderator.action('login',['admin@yerevanhub.com','Admin@2026']);
  const queue=await(await fetch(base.replace('/api/app','/api/admin/moderation?module=hostel&status=all'),{headers:{cookie:moderator.cookie}})).json();
  const target=queue.items.find((i:{id:string})=>i.id===hostel.id);
  assert.equal((await moderator.action('moderateContent',[{targets:[{module:'hostel',id:hostel.id,version:target.version,contentVersion:target.contentVersion}],status:'published',note:'Reviewed updated coordinates',confirmed:true}])).data.success,true);
  let publicHostel = (await visitor.get()).state.hostels.find(h => h.id === hostel.id)!;
  assert.deepEqual(publicHostel.coordinates, { lat: point.lat, lng: point.lng });
  assert.equal(publicHostel.locationVerification?.status, 'unverified');
  const otherManager = client();
  await otherManager.action('login', ['manager.cascade@yerevanhub.com', 'Hostel@2026']);
  assert.equal((await otherManager.action('updateHostelLocation', [hostel.id, point])).response.status, 403);
  const admin = client();
  await admin.action('login', ['admin@yerevanhub.com', 'Admin@2026']);
  assert.equal((await admin.action('updateHostelLocation', [hostel.id, { ...point, lat: 91 }])).response.status, 400);
  assert.equal((await admin.action('updateHostelLocation', [hostel.id, { ...point, verified: true, note: '' }])).response.status, 400);
  assert.equal((await admin.action('updateHostelLocation', [hostel.id, { ...point, verified: true, note: 'Address and entrance confirmed by owner' }])).data.success, true);
  publicHostel = (await visitor.get()).state.hostels.find(h => h.id === hostel.id)!;
  assert.equal(publicHostel.locationVerification?.status, 'verified');
  assert.ok(publicHostel.locationVerification?.checkedAt);
  assert.equal(publicHostel.locationVerification?.checkedBy, undefined);
  assert.equal((await manager.action('updateHostelLocation', [hostel.id, point])).data.success, true);
  assert.equal((await visitor.get()).state.hostels.find(h => h.id === hostel.id)!.locationVerification?.status, 'unverified');
});

test('administrator creates, edits, previews and publishes female beds, private rooms and an apartment without code changes', async t => {
  const { completeHostel, completeRental } = await import('./property-fixtures.js');
  const { client, visitor, database } = await fixture(t);
  const admin=client();await admin.action('login',['admin@yerevanhub.com','Admin@2026']);
  const hostel=completeHostel();
  assert.equal((await visitor.action('saveHostel',[hostel])).response.status,403);
  const manager=client();await manager.action('login',['manager.kentron@yerevanhub.com','Hostel@2026']);
  assert.equal((await manager.action('saveHostel',[hostel])).response.status,403);
  assert.equal((await admin.action('saveHostel',[hostel])).data.success,true);
  assert.ok(!(await visitor.get()).state.hostels.some(item=>item.id===hostel.id));
  assert.ok((await admin.get()).state.hostels.some(item=>item.id===hostel.id));
  hostel.name.en='Updated hostel';hostel.isPublished=true;hostel.listingStatus='published';
  assert.equal((await admin.action('saveHostel',[hostel])).data.success,true);
  const published=(await visitor.get()).state.hostels.find(item=>item.id===hostel.id)!;
  assert.equal(published.name.en,'Updated hostel');assert.equal(published.roomTypes.length,2);
  assert.equal(published.roomTypes[1].maxGuestsPerUnit,2);assert.equal(published.roomTypes[1].physicalUnits,undefined);
  const rental=completeRental();rental.status='published';rental.publicCoordinates={lat:40.1785,lng:44.5152};
  assert.equal((await manager.action('saveRental',[rental])).response.status,403);
  assert.equal((await admin.action('saveRental',[rental])).data.success,true);
  const publicRental=(await visitor.get()).state.rentals.find(item=>item.id===rental.id)!;
  assert.deepEqual(publicRental.publicCoordinates,rental.publicCoordinates);assert.equal(publicRental.addressExactInternal,'');assert.equal(publicRental.landlordInternalNotes,'');
  const inquiry=await visitor.action('createRentalInquiry',[{propertyId:rental.id,guestName:'Rental guest',contact:'guest@example.test',requestType:'visit',proposedVisitDate:addCalendarDays(yerevanToday(),2)+'T15:00',residentsCount:2}]);
  assert.equal(inquiry.data.success,true);
  for(const status of ['coordinating','proposed_terms','agreed'])assert.equal((await admin.action('updateRentalInquiryStatus',[inquiry.data.inquiry.id,status,'PRIVATE-ADMIN-NOTE'])).data.success,true);
  const tracked=await visitor.get('',inquiry.data.inquiry.privateToken);
  assert.equal(tracked.state.rentalInquiries[0].status,'agreed');
  assert.ok(!JSON.stringify(tracked.state).includes('PRIVATE-ADMIN-NOTE'));
  await database.transaction(async state=>{assert.equal(state.bookings.filter(item=>item.hostelId===rental.id).length,0);});
  assert.equal((await admin.action('setRentalStatus',[rental.id,'archived'])).data.success,true);
  assert.ok(!(await visitor.get()).state.rentals.some(item=>item.id===rental.id));
});

test('publication rejects incomplete drafts, forged verification, duplicate slugs, invalid room units and inventory reductions', async t => {
  const { completeHostel }=await import('./property-fixtures.js');
  const { newHostel }=await import('../src/utils/properties.js');
  const {client,visitor,booking}=await fixture(t);const admin=client();await admin.action('login',['admin@yerevanhub.com','Admin@2026']);
  const draft=newHostel();assert.equal((await admin.action('saveHostel',[draft])).data.success,true);
  assert.equal((await admin.action('setHostelStatus',[draft.id,'published'])).response.status,400);
  const hostel=completeHostel();hostel.isPublished=true;hostel.listingStatus='published';
  assert.equal((await admin.action('saveHostel',[{...hostel,locationVerification:{status:'verified'},verification:{status:'verified'}}])).data.success,true);
  const state=(await admin.get()).state;assert.equal(state.hostels.find(item=>item.id===hostel.id)?.verification?.status,'unverified');
  assert.equal((await admin.action('saveHostel',[{...hostel,id:crypto.randomUUID()}])).response.status,400);
  const invalid=structuredClone(hostel);invalid.roomTypes[0].bookingUnit='room';assert.equal((await admin.action('saveHostel',[invalid])).response.status,400);
  const created=await visitor.action('createBooking',[{...booking,hostelId:hostel.id,roomTypeId:hostel.roomTypes[0].id}]);
  assert.equal(created.data.success,true);assert.equal((await admin.action('updateBookingStatus',[created.data.booking.id,'confirmed'])).data.success,true);
  hostel.roomTypes[0].totalBedsOrRooms=0;
  assert.equal((await admin.action('saveHostel',[hostel])).response.status,400);
});

test('image uploads require admin, validate actual bytes, optimize and delete only detached images', async t => {
  const sharp=(await import('sharp')).default;
  const { client,base,visitor }=await fixture(t);const admin=client();await admin.action('login',['admin@yerevanhub.com','Admin@2026']);
  const headers={'X-Requested-With':'YerevanHub','Content-Type':'image/png',cookie:admin.cookie};
  const bytes=await sharp({create:{width:2200,height:1200,channels:3,background:'#123456'}}).png().toBuffer();
  assert.equal((await fetch(base+'?upload=1',{method:'POST',headers:{...headers,cookie:''},body:bytes})).status,403);
  assert.equal((await fetch(base+'?upload=1',{method:'POST',headers,body:Buffer.from('not an image')})).status,400);
  const uploaded=await fetch(base+'?upload=1',{method:'POST',headers,body:bytes});assert.equal(uploaded.status,200);
  const {image}=await uploaded.json();t.after(async()=>{await fetch(base+`?deleteMedia=${image.id}`,{method:'POST',headers:{...headers,'Content-Type':'application/json'}}).catch(()=>{});});
  const file=await fetch(new URL(image.url,base));assert.equal(file.status,200);assert.match(file.headers.get('content-type')!,/webp/);
  const metadata=await sharp(Buffer.from(await file.arrayBuffer())).metadata();assert.equal(metadata.width,1920);assert.equal(metadata.exif,undefined);
  const {newHostel}=await import('../src/utils/properties.js');const hostel=newHostel();hostel.media=[image];hostel.photos=[image.url];
  assert.equal((await admin.action('saveHostel',[hostel])).data.success,true);
  assert.equal((await fetch(base+`?deleteMedia=${image.id}`,{method:'POST',headers:{...headers,'Content-Type':'application/json'}})).status,400);
  hostel.media=[];hostel.photos=[];await admin.action('saveHostel',[hostel]);
  assert.equal((await fetch(base+`?deleteMedia=${image.id}`,{method:'POST',headers:{...headers,'Content-Type':'application/json'}})).status,200);
  assert.equal((await fetch(new URL(image.url,base))).status,404);
});

test('double-room pricing, duplicate retries and immutable accepted conditions are server-enforced',async t=>{
  const {completeHostel}=await import('./property-fixtures.js');
  const {client,visitor,booking,database}=await fixture(t);const admin=client();await admin.action('login',['admin@yerevanhub.com','Admin@2026']);
  const hostel=completeHostel();hostel.listingStatus='published';hostel.isPublished=true;await admin.action('saveHostel',[hostel]);
  const request={...booking,hostelId:hostel.id,roomTypeId:hostel.roomTypes[1].id,guestsCount:2,quantity:1,idempotencyKey:crypto.randomUUID(),language:'en'};
  const repeated=await Promise.all([visitor.action('createBooking',[request]),client().action('createBooking',[request])]);
  assert.ok(repeated.every(result=>result.data.success));assert.equal(repeated[0].data.booking.id,repeated[1].data.booking.id);
  const agreed=repeated[0].data.booking;assert.equal(agreed.quantity,1);assert.equal(agreed.finalAmountAMD,18000*2);assert.equal(agreed.language,'en');assert.equal(agreed.agreement.bookingUnit,'room');
  assert.equal(agreed.agreement.breakdown.totalAMD,agreed.finalAmountAMD);assert.deepEqual(agreed.agreement.paymentMethodsOnArrival,['AMD cash']);
  assert.equal((await visitor.action('createBooking',[{...request,guestName:'Changed name'}])).data.success,false);
  assert.equal((await visitor.action('createBooking',[{...request,idempotencyKey:crypto.randomUUID(),guestsCount:3}])).data.success,false);
  assert.equal((await visitor.action('createBooking',[{...request,idempotencyKey:crypto.randomUUID(),roomTypeId:hostel.roomTypes[0].id}])).data.success,false);
  hostel.roomTypes[1].pricePerNightAMD=25000;hostel.rules.cancellationPolicy='Changed cancellation terms';
  assert.equal((await admin.action('saveHostel',[hostel])).data.success,true);
  const tracked=(await client().get(agreed.privateToken)).state.bookings[0];assert.equal(tracked.finalAmountAMD,36000);assert.deepEqual(tracked.agreement,agreed.agreement);
  await database.transaction(async state=>assert.equal(state.bookings.filter(item=>item.idempotencyKey===request.idempotencyKey).length,1));
});

test('two independent API/database instances cannot confirm the last private room twice',async t=>{
  const {completeHostel}=await import('./property-fixtures.js');
  const {client,booking,database,databaseUrl,base}=await fixture(t);const admin=client();await admin.action('login',['admin@yerevanhub.com','Admin@2026']);
  const hostel=completeHostel();hostel.isPublished=true;hostel.listingStatus='published';await admin.action('saveHostel',[hostel]);
  const request={...booking,hostelId:hostel.id,roomTypeId:hostel.roomTypes[1].id,guestsCount:2,quantity:1};
  const first=(await client().action('createBooking',[request])).data.booking;const second=(await client().action('createBooking',[request])).data.booking;
  const otherDatabase=new Database({url:databaseUrl,demo:true});await otherDatabase.transaction(async()=>{});
  const otherServer=createApi(otherDatabase).listen(0,'127.0.0.1');await once(otherServer,'listening');
  t.after(async()=>{otherServer.closeAllConnections();await new Promise<void>(resolve=>otherServer.close(()=>resolve()));await otherDatabase.close();});
  const otherBase=`http://127.0.0.1:${(otherServer.address() as {port:number}).port}/api/app`;
  const confirm=(url:string,id:string)=>fetch(url,{method:'POST',headers:{cookie:admin.cookie,'Content-Type':'application/json','X-Requested-With':'YerevanHub'},body:JSON.stringify({action:'updateBookingStatus',args:[id,'confirmed']})}).then(response=>response.json());
  const result=await Promise.all([confirm(base,first.id),confirm(otherBase,second.id)]);
  assert.equal(result.filter(item=>item.success).length,1);
  await database.transaction(async state=>assert.equal(state.bookings.filter(item=>item.hostelId===hostel.id&&item.status==='confirmed').reduce((total,item)=>total+item.quantity,0),1));
});

test('free-text translation is server-only, validates length and rate limits even without a configured provider',async t=>{
  const saved=process.env.GEMINI_API_KEY;delete process.env.GEMINI_API_KEY;t.after(()=>{if(saved===undefined)delete process.env.GEMINI_API_KEY;else process.env.GEMINI_API_KEY=saved;});
  const {visitor}=await fixture(t);
  const unavailable=await visitor.action('translateText',['An unknown phrase','en','hy'],{'X-App-Language':'en'});
  assert.equal(unavailable.response.status,503);assert.match(unavailable.data.error,/not configured/);assert.equal(unavailable.data.translation,undefined);
  assert.equal((await visitor.action('translateText',['x'.repeat(2001),'en','hy'])).response.status,400);
  for(let count=0;count<9;count++)await visitor.action('translateText',['Another phrase','en','hy']);
  assert.equal((await visitor.action('translateText',['Another phrase','en','hy'])).response.status,429);
});

test('calendar pricing and minimum stays are enforced and an unused inferior coupon is not consumed',async t=>{
  const {completeHostel}=await import('./property-fixtures.js');
  const {client,visitor,booking,database}=await fixture(t);const admin=client();await admin.action('login',['admin@yerevanhub.com','Admin@2026']);
  const hostel=completeHostel();hostel.isPublished=true;hostel.listingStatus='published';
  hostel.roomTypes[1].pricingRules={minimumNights:3,weekendDays:[],weeklyDiscountPercent:20,monthlyDiscountPercent:30,overrides:[{id:crypto.randomUUID(),from:booking.checkIn,to:booking.checkOut,priceAMD:20000}]};
  assert.equal((await admin.action('saveHostel',[hostel])).data.success,true);
  const payload={...booking,hostelId:hostel.id,roomTypeId:hostel.roomTypes[1].id,guestsCount:2,quantity:1};
  assert.equal((await visitor.action('createBooking',[payload])).data.success,false);
  await database.transaction(async state=>state.coupons.push({code:'LOWER',percent:5,minAmountAMD:0,maxUses:10,usedCount:0,active:true,startsAt:new Date(Date.now()-60000).toISOString(),expiresAt:new Date(Date.now()+86400000).toISOString(),description:'Test coupon'}));
  const result=await visitor.action('createBooking',[{...payload,checkOut:addCalendarDays(booking.checkIn,7),couponCode:'LOWER'}]);
  assert.equal(result.data.success,true);const saved=result.data.booking;assert.equal(saved.baseAmountAMD,2*20000+5*18000);assert.equal(saved.finalAmountAMD,104000);assert.equal(saved.couponCode,undefined);assert.equal(saved.agreement.discountSource,'weekly');assert.equal(saved.agreement.nightlyLines.length,7);
  await database.transaction(async state=>assert.equal(state.coupons.find(item=>item.code==='LOWER')!.usedCount,0));
  const old=hostel.updatedAt;const stale=await visitor.action('createBooking',[{...payload,checkOut:addCalendarDays(booking.checkIn,7),expectedHostelUpdatedAt:old}]);assert.equal(stale.data.success,false);assert.match(stale.data.error,/تغییر/);
});

test('reception records external bookings, blocks maintenance, assigns physical units and records real check-in/out with role checks',async t=>{
 const {completeHostel}=await import('./property-fixtures.js');const {client,visitor}=await fixture(t);const admin=client();await admin.action('login',['admin@yerevanhub.com','Admin@2026']);const hostel=completeHostel();hostel.isPublished=true;hostel.listingStatus='published';await admin.action('saveHostel',[hostel]);const room=hostel.roomTypes[0],from=yerevanToday(),to=addCalendarDays(from,2);
 assert.equal((await visitor.action('blockUnits',[{hostelId:hostel.id,roomTypeId:room.id,unitIds:[room.physicalUnits![0].id],from,to,reason:'Repair'}])).response.status,403);
 assert.equal((await admin.action('blockUnits',[{hostelId:hostel.id,roomTypeId:room.id,unitIds:[room.physicalUnits![0].id],from,to,reason:'Repair'}])).data.success,true);
 const request={hostelId:hostel.id,roomTypeId:room.id,guestName:'Walk in guest',guestContact:'guest@example.test',contactType:'email',checkIn:from,checkOut:to,guestsCount:1,quantity:1,source:'walk_in',reason:'Guest accepted property terms',acceptedTerms:true,idempotencyKey:crypto.randomUUID()};
 const booked=await admin.action('recordExternalBooking',[request]);assert.equal(booked.data.success,true);const booking=booked.data.booking;assert.equal(booking.status,'confirmed');assert.equal(booking.source,'walk_in');
 assert.equal((await admin.action('recordExternalBooking',[request])).data.booking.id,booking.id);
 assert.equal((await admin.action('assignUnits',[booking.id,[room.physicalUnits![0].id]])).response.status,400);
 assert.equal((await admin.action('assignUnits',[booking.id,[room.physicalUnits![1].id]])).data.success,true);
 assert.equal((await visitor.action('recordStayEvent',[booking.id,'check_in','Here'])).response.status,403);
 assert.equal((await admin.action('recordStayEvent',[booking.id,'check_in','Passport checked at reception'])).data.success,true);
 assert.equal((await admin.action('recordStayEvent',[booking.id,'no_show','Missing'])).data.success,false);
 assert.equal((await admin.action('recordStayEvent',[booking.id,'check_out','Guest departed'])).data.success,true);
 const saved=(await admin.get()).state.bookings.find(b=>b.id===booking.id)!;assert.ok(saved.checkedInAt);assert.ok(saved.checkedOutAt);assert.equal(saved.status,'completed');assert.ok(saved.history?.some(event=>event.action==='check_out'));
});

test('stay changes require token ownership, guest approval and a final transactional capacity check',async t=>{
 const {completeHostel}=await import('./property-fixtures.js');const {client,visitor,booking:base,database}=await fixture(t);const admin=client();await admin.action('login',['admin@yerevanhub.com','Admin@2026']);const hostel=completeHostel();hostel.isPublished=true;hostel.listingStatus='published';await admin.action('saveHostel',[hostel]);const created=(await visitor.action('createBooking',[{...base,hostelId:hostel.id,roomTypeId:hostel.roomTypes[1].id,guestsCount:2}])).data.booking;await admin.action('updateBookingStatus',[created.id,'confirmed']);const change={checkIn:created.checkIn,checkOut:addCalendarDays(created.checkOut,1),guestsCount:2,reason:'Extend one night'};
 assert.equal((await client().action('requestBookingChange',[created.id,change])).response.status,403);
 const proposal=(await visitor.action('requestBookingChange',[created.privateToken,change])).data.proposal;assert.equal(proposal.differenceAMD,18000);
 assert.equal((await admin.action('applyBookingChange',[proposal.id,'Approved'])).data.success,false);
 assert.equal((await client().action('acceptBookingChange',[proposal.id,'invalid-token'])).response.status,403);
 assert.equal((await visitor.action('acceptBookingChange',[proposal.id,created.privateToken])).data.success,true);
 await database.transaction(async state=>state.capacities.push({hostelId:hostel.id,roomTypeId:hostel.roomTypes[1].id,date:created.checkOut,capacity:0}));
 assert.equal((await admin.action('applyBookingChange',[proposal.id,'Approved'])).data.success,false);
 await database.transaction(async state=>{state.capacities=[];});
 assert.equal((await admin.action('applyBookingChange',[proposal.id,'Approved after availability check'])).data.success,true);
 const saved=(await visitor.get(created.privateToken)).state.bookings[0];assert.equal(saved.checkOut,change.checkOut);assert.equal(saved.finalAmountAMD,54000);assert.ok(saved.history?.some(event=>event.action==='change_applied'));
 assert.equal((await admin.action('applyBookingChange',[proposal.id,'Again'])).data.success,false);
});

test('support is booking-scoped and financial collections are separate from reservation value',async t=>{
 const {completeHostel}=await import('./property-fixtures.js');const {financeSummary}=await import('../src/utils/finance.js');const {client,visitor,booking:base}=await fixture(t);const admin=client();await admin.action('login',['admin@yerevanhub.com','Admin@2026']);const hostel=completeHostel();hostel.isPublished=true;hostel.listingStatus='published';hostel.commissionRule={type:'percent',value:10,appliesOn:'confirmed'};await admin.action('saveHostel',[hostel]);const b=(await visitor.action('createBooking',[{...base,hostelId:hostel.id,roomTypeId:hostel.roomTypes[0].id}])).data.booking;await admin.action('updateBookingStatus',[b.id,'confirmed']);
 const thread=(await visitor.action('createSupportThread',[b.privateToken,'arrival','Reception cannot find my booking'])).data.thread;
 assert.equal((await client().get()).state.supportThreads?.length,0);assert.equal((await client().action('replySupportThread',[thread.id,b.id,'Unrelated guest'])).response.status,403);
 assert.equal((await admin.action('replySupportThread',[thread.id,b.id,'Reception is checking'])).data.success,true);
 assert.equal((await visitor.action('resolveSupportThread',[thread.id,b.privateToken,'resolved','Close'])).response.status,403);
 let state=(await admin.get()).state;assert.equal(financeSummary(state.bookings,state.financeEntries??[]).propertyPayment,0);assert.equal(financeSummary(state.bookings,state.financeEntries??[]).expected,1000);
 const requestId=crypto.randomUUID();assert.equal((await admin.action('recordFinanceEntry',[b.id,'property_payment',5000,'Cash paid',requestId])).data.success,true);assert.equal((await admin.action('recordFinanceEntry',[b.id,'property_payment',5000,'Cash paid',requestId])).data.success,true);
 await admin.action('recordFinanceEntry',[b.id,'settlement',200,'Commission transfer',crypto.randomUUID()]);await admin.action('recordFinanceEntry',[b.id,'adjustment',-100,'Agreed reduction',crypto.randomUUID()]);
 state=(await admin.get()).state;const report=financeSummary(state.bookings,state.financeEntries??[]);assert.equal(report.propertyPayment,5000);assert.equal(report.expected,900);assert.equal(report.received,200);assert.equal(report.balance,700);
 assert.equal((await visitor.get(b.privateToken)).state.financeEntries?.length,0);
});

test('password recovery links expire, are single-use and revoke sessions; email verification proves booking claims',async t=>{
 const previous=process.env.APP_URL;process.env.APP_URL='https://example.test';t.after(()=>{if(previous===undefined)delete process.env.APP_URL;else process.env.APP_URL=previous;});
 const {client,visitor,database,booking}=await fixture(t);const guestBooking=(await visitor.action('createBooking',[booking])).data.booking;const account=client();const address='account-owner@example.test',oldPassword=crypto.randomUUID(),newPassword=crypto.randomUUID();await account.action('registerTraveler',['Account Owner',address,null,oldPassword]);
 assert.equal((await account.action('claimGuestBooking',[guestBooking.privateToken])).response.status,403);
 assert.equal((await account.action('requestEmailVerification',[])).data.success,true);
 let emailToken='';await database.transaction(async(_state,tx)=>{const rows=(await tx.execute("SELECT text FROM outbox WHERE recipient='account-owner@example.test' ORDER BY created_at DESC")).rows;emailToken=String(rows[0].text).match(/\/email\/([a-f0-9]{64})/)![1];});
 assert.equal((await account.action('verifyEmail',[emailToken])).data.success,true);assert.equal((await account.action('verifyEmail',[emailToken])).response.status,400);
 assert.equal((await account.action('claimGuestBooking',['wrong-token'])).response.status,403);assert.equal((await account.action('claimGuestBooking',[guestBooking.privateToken])).data.success,true);
 await account.action('mergeSavedPlaces',[['hostel:hostel-1']]);assert.deepEqual((await account.get()).state.savedPlaces,['hostel:hostel-1']);
 const other=client();await other.action('login',[address,oldPassword]);assert.equal((await other.get()).state.bookings[0].id,guestBooking.id);
 const known=await client().action('requestPasswordRecovery',[address,'en']),unknown=await client().action('requestPasswordRecovery',['missing-user@example.test','en']);assert.deepEqual(known.data,unknown.data);
 let recovery='';await database.transaction(async(_state,tx)=>{const rows=(await tx.execute("SELECT text FROM outbox WHERE recipient='account-owner@example.test' ORDER BY created_at DESC")).rows;recovery=rows.map(row=>String(row.text).match(/\/password\/([a-f0-9]{64})/)?.[1]).find(Boolean)!;});
 assert.equal((await client().action('resetPassword',[recovery,newPassword])).data.success,true);assert.equal((await other.get()).state.currentUser,null);assert.equal((await account.get()).state.currentUser,null);
 assert.equal((await client().action('resetPassword',[recovery,newPassword])).response.status,400);assert.equal((await client().action('login',[address,oldPassword])).data.success,false);
 const next=client();assert.equal((await next.action('login',[address,newPassword])).data.success,true);await next.action('requestPasswordRecovery',[address,'en']);
 await database.transaction(async(_state,tx)=>{await tx.execute('UPDATE auth_tokens SET expires_at=0');});let expired='';await database.transaction(async(_state,tx)=>{expired=String((await tx.execute("SELECT text FROM outbox WHERE recipient='account-owner@example.test' ORDER BY created_at DESC LIMIT 1")).rows[0].text).match(/\/password\/([a-f0-9]{64})/)![1];});assert.equal((await client().action('resetPassword',[expired,newPassword])).response.status,400);
});

test('scheduled work reminds once, expires requests and escalates without page visits or fake delivery',async t=>{
 const {scheduledWork}=await import('./jobs.js');const {visitor,booking,database}=await fixture(t);const b=(await visitor.action('createBooking',[booking])).data.booking;
 await database.transaction(async state=>{const entry=state.bookings.find(e=>e.id===b.id)!;entry.createdAt=new Date(Date.now()-7200000).toISOString();entry.expiresAt=new Date(Date.now()+3600000).toISOString();});
 const reminder=await scheduledWork(database,{deliver:false});assert.equal(reminder.reminders,1);assert.equal(reminder.sent,0);assert.equal((await scheduledWork(database,{deliver:false})).reminders,0);
 await database.transaction(async state=>{state.bookings.find(e=>e.id===b.id)!.expiresAt=new Date(Date.now()-1000).toISOString();});const expired=await scheduledWork(database,{deliver:false});assert.equal(expired.expired,1);assert.equal(expired.sent,0);
 await database.transaction(async state=>{const entry=state.bookings.find(e=>e.id===b.id)!;assert.equal(entry.status,'expired');assert.ok(entry.escalatedAt);});assert.equal((await scheduledWork(database,{deliver:false})).expired,0);
});

test('selected services and before-dawn previous-night pricing match the agreed booking; cancellation uses its frozen rule',async t=>{
 const {completeHostel,translatedFixture}=await import('./property-fixtures.js');const {client,visitor,database}=await fixture(t);const admin=client();await admin.action('login',['admin@yerevanhub.com','Admin@2026']);const hostel=completeHostel();hostel.isPublished=true;hostel.listingStatus='published';hostel.earlyCheckInAvailable=true;hostel.earlyCheckInFeeAMD=1000;hostel.lateArrivalAvailable=true;hostel.lateArrivalFeeAMD=500;hostel.cancellationRule={freeBeforeHours:24,penaltyPercent:50};const service={id:crypto.randomUUID(),name:translatedFixture(),unit:'guest_night' as const,priceAMD:200,active:true};hostel.optionalServices=[service];await admin.action('saveHostel',[hostel]);
 const arrival=yerevanToday(),request={hostelId:hostel.id,roomTypeId:hostel.roomTypes[1].id,guestName:'Overnight guest',guestContact:'arrival@example.test',contactType:'email',guestsCount:2,quantity:1,checkIn:addCalendarDays(arrival,-1),checkOut:addCalendarDays(arrival,1),actualArrivalDate:arrival,arrivalMode:'previous_night',estimatedArrivalTime:'03:00'};
 const b=(await visitor.action('createBooking',[{...request,selectedServiceIds:[service.id]}])).data.booking;assert.ok(b);assert.equal(b.nights,2);assert.equal(b.extraServicesFeeAMD,800);assert.equal(b.earlyCheckInFeeAMD,0);assert.equal(b.lateCheckInFeeAMD,500);assert.equal(b.finalAmountAMD,37300);
 assert.equal((await visitor.action('createBooking',[{...request,checkIn:arrival}])).data.success,false);
 await admin.action('updateBookingStatus',[b.id,'confirmed']);hostel.cancellationRule={freeBeforeHours:0,penaltyPercent:0};await admin.action('saveHostel',[hostel]);assert.equal((await visitor.action('cancelBookingByGuest',[b.privateToken,'Travel plans changed'])).data.success,true);
 await database.transaction(async state=>{assert.equal(state.bookings.find(item=>item.id===b.id)!.cancellationChargeAMD,18650);assert.equal(state.financeEntries?.length,0);});
 assert.equal((await visitor.action('cancelBookingByGuest',[b.privateToken,'Retry'])).data.success,true);
});

test('articles preserve their primary language and accept only the translations actually entered',async t=>{
 const {client,visitor}=await fixture(t);const admin=client();await admin.action('login',['admin@yerevanhub.com','Admin@2026']);const now=new Date().toISOString(),article={id:crypto.randomUUID(),slug:'language-guide',title:'Original guide',summary:'Summary',content:'Original English content',category:'travel',tags:[],sources:[],language:'en',status:'published',featuredImage:'',author:'Editor',lastVerifiedDate:'',createdAt:now,updatedAt:now,translations:{}};
 assert.equal((await admin.action('saveArticle',[article])).data.success,true);const state=(await visitor.get()).state;const {publicPage}=await import('../src/utils/public-seo.js');assert.equal(publicPage(state,'/ru/guides/language-guide','https://example.test').status,404);
 const translated={...article,translations:{ru:{title:'Путеводитель',summary:'Описание',content:'Текст на русском'}}};assert.equal((await admin.action('saveArticle',[translated])).data.success,true);assert.ok(publicPage((await visitor.get()).state,'/ru/guides/language-guide','https://example.test').content.includes('Текст на русском'));
});

test('explicit public previews allow incomplete inventory but reject bookings and rental inquiries', async t => {
  const { newHostel, newRental } = await import('../src/utils/properties.js');
  const { visitor, client, booking } = await fixture(t);
  const admin = client();
  await admin.action('login', ['admin@yerevanhub.com', 'Admin@2026']);
  const localized = { fa: 'نمونه آزمایشی', en: 'Public demo', ru: 'Демонстрация', hy: 'Փորձնական' };
  const hostel = { ...newHostel(), slug: 'public-preview-hostel', name: localized, description: localized, city: 'Yerevan', publicPreview: true, sampleContent: true, isPublished: true, listingStatus: 'published' as const };
  const rental = { ...newRental(), slug: 'public-preview-rental', title: localized, description: localized, city: 'Yerevan', publicPreview: true, sampleContent: true, status: 'published' as const, addressExactInternal: 'PRIVATE ADDRESS', landlordInternalNotes: 'PRIVATE NOTES' };
  assert.equal((await visitor.action('saveHostel', [hostel])).response.status, 403);
  assert.equal((await admin.action('saveHostel', [{...hostel, description: { ...localized, hy: '' }}])).data.success, false);
  assert.equal((await admin.action('saveHostel', [hostel])).data.success, true);
  assert.equal((await admin.action('saveRental', [rental])).data.success, true);
  const { state } = await visitor.get();
  assert.equal(state.hostels.find(h => h.id === hostel.id)?.publicPreview, true);
  assert.equal(state.rentals.find(r => r.id === rental.id)?.publicPreview, true);
  assert.ok(!state.availability.some(day => day.hostelId === hostel.id));
  assert.ok(!JSON.stringify(state).includes('PRIVATE ADDRESS'));
  assert.ok(!JSON.stringify(state).includes('PRIVATE NOTES'));
  const rejected = await visitor.action('createBooking', [{...booking, hostelId: hostel.id}]);
  assert.equal(rejected.data.success, false);
  assert.match(rejected.data.error, /آزمایشی/);
  const inquiry = await visitor.action('createRentalInquiry', [{propertyId: rental.id, guestName: 'Test', contact: 'test@example.test', requestType: 'rent', desiredStartDate: booking.checkIn, desiredDurationText: '3 nights', residentsCount: 1}]);
  assert.equal(inquiry.data.success, false);
  assert.match(inquiry.data.error, /آزمایشی/);
  // Neither the preview badge nor the real-publication requirements can be removed by a forged payload.
  assert.equal((await admin.action('saveHostel', [{...hostel, sampleContent: false}])).data.success, false);
  assert.equal((await admin.action('saveHostel', [{...hostel, factsConfirmed: true}])).data.success, false);
  assert.equal((await admin.action('saveHostel', [{...hostel, publicPreview: false}])).data.success, false);
  assert.equal((await admin.action('saveRental', [{...rental, publicPreview: false}])).data.success, false);
  await admin.action('setHostelStatus', [hostel.id, 'hidden']);
  await admin.action('setRentalStatus', [rental.id, 'draft']);
  const hidden = (await visitor.get()).state;
  assert.ok(!hidden.hostels.some(h => h.id === hostel.id));
  assert.ok(!hidden.rentals.some(r => r.id === rental.id));
});

test('article validation rejects duplicate slugs and malformed render fields without damaging existing content', async t => {
  const { client, visitor } = await fixture(t);
  const admin = client();
  await admin.action('login', ['admin@yerevanhub.com', 'Admin@2026']);
  const article: Article = { id: 'audit-article', slug: 'audit-article', title: 'Audit article', summary: 'Summary', category: 'Travel', content: 'Article body', tags: [], sources: [], featuredImage: '', author: 'Editor', language: 'en', status: 'published', lastVerifiedDate: '', createdAt: '', updatedAt: '' };
  assert.equal((await admin.action('saveArticle', [article])).data.success, true);
  const duplicate = await admin.action('saveArticle', [{ ...article, id: 'duplicate-article' }]);
  assert.equal(duplicate.response.status, 400);
  assert.match(duplicate.data.error, /تکراری/);
  for (const invalid of [{ summary: null }, { language: 'invalid' }, { featuredImage: 'https://[' }, { featuredImage: 'javascript:alert(1)' }]) {
    const result = await admin.action('saveArticle', [{ ...article, ...invalid }]);
    assert.equal(result.response.status, 400);
  }
  const saved = (await visitor.get()).state.articles.find(item => item.id === article.id)!;
  assert.equal(saved.title, article.title);
  assert.equal(saved.summary, article.summary);
  assert.equal((await admin.action('saveArticle', [{ ...article, title: 'Updated article' }])).data.success, true);
});

test('booking response completes while the optional notification provider is still waiting', async t => {
  const directory = await mkdtemp(path.join(tmpdir(), 'yh-notification-response-'));
  const database = new Database({ url: `file:${directory}/test.db`, demo: false, adminEmail: 'admin@example.test', adminPassword: 'Admin-password-42' });
  const server = createApi(database).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => { server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve())); await database.close(); await rm(directory, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}/api/app`;
  const request = async (action: string, args: unknown[], cookie = '') => {
    const response = await fetch(base, { method: 'POST', headers: { cookie, 'Content-Type': 'application/json', 'X-Requested-With': 'YerevanHub' }, body: JSON.stringify({ action, args }) });
    return { response, data: await response.json() };
  };
  const admin = await request('login', ['admin@example.test', 'Admin-password-42']);
  const { completeHostel } = await import('./property-fixtures.js');
  const hostel = { ...completeHostel(), isPublished: true, listingStatus: 'published' };
  assert.equal((await request('saveHostel', [hostel], admin.response.headers.get('set-cookie')!.split(';')[0])).data.success, true);
  const saved = (await (await fetch(base)).json()).state.hostels.find((item: { id: string }) => item.id === hostel.id);
  const previous = { key: process.env.RESEND_API_KEY, from: process.env.NOTIFICATION_FROM };
  const originalFetch = globalThis.fetch;
  let release!: (response: Response) => void;
  let started!: () => void;
  const provider = new Promise<Response>(resolve => { release = resolve; });
  const providerStarted = new Promise<void>(resolve => { started = resolve; });
  process.env.RESEND_API_KEY = 'test-only'; process.env.NOTIFICATION_FROM = 'test@example.test';
  t.mock.method(globalThis, 'fetch', (url: Parameters<typeof fetch>[0], init?: RequestInit) => {
    if (String(url) === 'https://api.resend.com/emails') { started(); return provider; }
    return originalFetch(url, init);
  });
  const created = request('createBooking', [{ acceptedTerms: true, idempotencyKey: crypto.randomUUID(), expectedHostelUpdatedAt: saved.updatedAt, hostelId: hostel.id, roomTypeId: hostel.roomTypes[0].id, guestName: 'Notification guest', contactType: 'email', guestContact: 'guest@example.test', checkIn: addCalendarDays(yerevanToday(), 2), checkOut: addCalendarDays(yerevanToday(), 3), quantity: 1, guestsCount: 1 }]);
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const result = await Promise.race([created, new Promise<never>((_resolve, reject) => { timer = setTimeout(() => reject(new Error('Booking response waited for the notification provider')), 2000); })]);
    assert.equal(result.data.success, true);
    await providerStarted;
    assert.ok((await database.client.execute("SELECT id FROM outbox WHERE status='sending'")).rows.length);
  } finally {
    clearTimeout(timer);
    release(Response.json({ id: 'mock-delivery' }));
    await created;
    // Complete the in-process delivery before closing the isolated database.
    for (let i = 0; i < 100; i++) {
      if (!(await database.sqlTransaction(async tx => (await tx.execute("SELECT id FROM outbox WHERE status='sending'")).rows.length))) break;
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    if (previous.key === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = previous.key;
    if (previous.from === undefined) delete process.env.NOTIFICATION_FROM; else process.env.NOTIFICATION_FROM = previous.from;
  }
});

test('pending private-room agreements prevent incompatible capacity changes but allow capacity increases and price edits', async t => {
  const {admin,visitor,hostel}=await receptionFixture(t);
  const room=hostel.roomTypes.find(r=>r.type==='private')!;
  const b=(await visitor.action('createBooking',[{hostelId:hostel.id,roomTypeId:room.id,guestName:'Two guests',contactType:'email',guestContact:'guests@example.test',checkIn:addCalendarDays(yerevanToday(),2),checkOut:addCalendarDays(yerevanToday(),4),guestsCount:2,quantity:1}])).data.booking;
  const edited=structuredClone((await admin.get()).state.hostels.find(h=>h.id===hostel.id)!);
  edited.roomTypes.find(r=>r.id===room.id)!.maxGuestsPerUnit=1;
  const bad=await admin.action('saveHostel',[edited]);
  assert.equal(bad.data.success,false,'Pending two-person booking must protect its room capacity');
  const safe=structuredClone((await admin.get()).state.hostels.find(h=>h.id===hostel.id)!);
  safe.roomTypes.find(r=>r.id===room.id)!.pricePerNightAMD+=500;
  safe.roomTypes.find(r=>r.id===room.id)!.maxGuestsPerUnit=3;
  assert.equal((await admin.action('saveHostel',[safe])).data.success,true);
  assert.equal((await admin.action('updateBookingStatus',[b.id,'confirmed'])).data.success,true);
  assert.equal((await admin.get()).state.bookings.find(x=>x.id===b.id)!.finalAmountAMD,b.finalAmountAMD);
});

test('confirmation rejects legacy pending occupancy that no longer matches its room', async t => {
  const {admin,visitor,hostel,database}=await receptionFixture(t);
  const room=hostel.roomTypes.find(r=>r.type==='private')!;
  const b=(await visitor.action('createBooking',[{hostelId:hostel.id,roomTypeId:room.id,guestName:'Two guests',contactType:'email',guestContact:'guests@example.test',checkIn:addCalendarDays(yerevanToday(),2),checkOut:addCalendarDays(yerevanToday(),4),guestsCount:2,quantity:1}])).data.booking;
  await database.transaction(async state=>{state.hostels.find(h=>h.id===hostel.id)!.roomTypes.find(r=>r.id===room.id)!.maxGuestsPerUnit=1;});
  assert.equal((await admin.action('updateBookingStatus',[b.id,'confirmed'])).data.success,false);
  assert.equal((await admin.get()).state.bookings.find(x=>x.id===b.id)!.status,'pending');
});

test('rental requests validate conditional dates and duration before persisting an inquiry', async t => {
  const {admin,visitor,database}=await receptionFixture(t);
  const {completeRental}=await import('./property-fixtures.js');
  const rental=completeRental();rental.status='published';
  assert.equal((await admin.action('saveRental',[rental])).data.success,true);
  const request={propertyId:rental.id,guestName:'Rental guest',contact:'guest@example.test',residentsCount:1};
  for(const input of [
    {requestType:'rent',desiredStartDate:addCalendarDays(yerevanToday(),-1),desiredDurationText:'2 months'},
    {requestType:'rent',desiredStartDate:yerevanToday(),desiredDurationText:'  '},
    {requestType:'visit',proposedVisitDate:'not-a-date'},
    {requestType:'visit',proposedVisitDate:addCalendarDays(yerevanToday(),2)+'T25:70'},
  ]) assert.equal((await visitor.action('createRentalInquiry',[{...request,...input}])).data.success,false);
  await database.transaction(async state=>{assert.equal(state.rentalInquiries.length,0);});
  assert.equal((await visitor.action('createRentalInquiry',[{...request,requestType:'visit',proposedVisitDate:addCalendarDays(yerevanToday(),2)+'T15:00'}])).data.success,true);
});

test('traveler and unrelated managers cannot mutate administrative or other-property data', async t => {
  const {client,visitor,admin,hostel,room,request,database}=await receptionFixture(t);
  const manager=client(),traveler=client();
  await manager.action('login',['manager.kentron@yerevanhub.com','Hostel@2026']);
  await traveler.action('login',['traveler@example.com','Traveler@2026']);
  const b=(await admin.action('recordExternalBooking',[request])).data.booking;
  const {completeRental}=await import('./property-fixtures.js');
  const mutations:[string,unknown[]][]=[
    ['saveHostel',[hostel]],['saveRental',[completeRental()]],
    ['setVerification',['hostel',hostel.id,true,'Checked']],
    ['setCapacity',[hostel.id,room.id,yerevanToday(),1]],
    ['moderateReview',['missing-review','approved']],
    ['updateRentalInquiryStatus',['missing-inquiry','agreed']],
    ['saveArticle',[{id:'qa-article',slug:'qa-article',title:'QA',summary:'QA',category:'guide',content:'QA',featuredImage:'',author:'QA',language:'en',tags:[],sources:[],status:'draft',lastVerifiedDate:'',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()}]],
    ['deleteArticle',['missing-article']],['deleteCoupon',['WELCOME10']],
    ['createHostelManager',[{name:'Forbidden host',email:'forbidden@example.test',initialPassword:'Forbidden-password-42',assignedHostelIds:[hostel.id]}]],
    ['updatePlatformSettings',[{emergencyHotline:'WRONG',telegramSupport:'WRONG',supportHours:{fa:'x',en:'x',ru:'x',hy:'x'}}]],
    ['recordStayEvent',[b.id,'check_in','Forbidden check-in']],
    ['assignUnits',[b.id,[room.physicalUnits![0].id]]],
    ['recordFinanceEntry',[b.id,'property_payment',100,'Forbidden payment',crypto.randomUUID()]],
    ['requestBookingChange',[b.id,{checkIn:request.checkIn,checkOut:request.checkOut,guestsCount:1,quantity:1,reason:'Forbidden change'}]],
  ];
  for(const actor of [visitor,traveler,manager]) for(const [action,args] of mutations) {
    const result=await actor.action(action,args);
    assert.equal(result.response.status,403,`${action} must enforce its role/hostel boundary`);
  }
  const outsider=(await traveler.get()).state;
  assert.ok(!outsider.bookings.some(x=>x.id===b.id));
  assert.equal((await traveler.action('createSupportThread',[b.id,'question','Forbidden read'])).response.status,403);
  await database.transaction(async state=>{
    assert.ok(!state.users.some(u=>u.email==='forbidden@example.test'));
    assert.equal(state.bookings.find(x=>x.id===b.id)!.checkedInAt,undefined);
    assert.equal(state.financeEntries!.length,0);
    assert.notEqual(state.settings.emergencyHotline,'WRONG');
  });
});

test('employer and admin listings persist, enforce ownership and close independently of other jobs', async t => {
  const { visitor, client, databaseUrl, database } = await fixture(t);
  const owner = client(), second = client(), admin = client();
  await owner.action('registerTraveler', ['Employer One', 'one@job.test', null, 'EmployerOne123']);
  await second.action('registerTraveler', ['Employer Two', 'two@job.test', null, 'EmployerTwo123']);
  await admin.action('login', ['admin@yerevanhub.com', 'Admin@2026']);
  const job = { id: crypto.randomUUID(), version: 0, title: 'Dishwasher', company: 'Restaurant',
    location: 'Kentron', schedule: 'Evenings', description: 'Dinner service', contact: 'jobs@example.test',
    salary: 9000, period: 'day', status: 'open' };
  assert.equal((await visitor.action('saveJob', [job])).data.success, false);
  await seedLegacyListing(database, (await owner.get()).state.currentUser!.id, 'job', job);
  const listing = (await visitor.get()).state.jobs![0];
  assert.equal(listing.manageable, false);
  assert.equal(listing.salary, 9000);
  assert.equal((await second.action('saveJob', [{...listing, title:'Changed'}])).data.success, false);
  assert.equal((await owner.action('saveJob', [{...listing, status:'closed'}])).data.success, true);
  assert.equal((await admin.action('saveJob', [{...listing, title:'Stale edit'}])).data.success, false);
  assert.equal((await visitor.get()).state.jobs!.length, 0);
  assert.equal((await second.get()).state.jobs!.length, 0);
  const closed = (await admin.get()).state.jobs![0];
  assert.equal(closed.manageable, true);
  assert.equal((await admin.action('saveJob', [{...closed, status:'open',approved:true}])).data.success, true);
  assert.equal((await admin.action('saveJob', [{...job, id:crypto.randomUUID(), salary:null}])).data.success, true);
  const reopened = new Database({url:databaseUrl});
  try { assert.equal((await reopened.publicState()).jobs.length, 2); }
  finally { await reopened.close(); }
});

test('tour organizers manage their own listings and only admins control moderation and deletion', async t => {
  const { visitor, client, databaseUrl, database } = await fixture(t);
  const organizer = client(), other = client(), admin = client();
  await organizer.action('registerTraveler', ['Guide', 'guide@tour.test', null, 'TourOrganizer123']);
  await other.action('registerTraveler', ['Other guide', 'other@tour.test', null, 'TourOrganizer234']);
  await admin.action('login', ['admin@yerevanhub.com', 'Admin@2026']);
  const tour = { id: crypto.randomUUID(), version: 0, organizer: 'Local guide', title: 'Garni day tour',
    destination: 'Garni and Geghard', departure: 'Yerevan', schedule: 'Every Friday', duration: '7 hours',
    description: 'Guided visit and transport', contact: 'guide@example.test', price: 12000, published: false, hidden: false };
  assert.equal((await visitor.action('saveTour', [tour])).data.success, false);
  await seedLegacyListing(database, (await organizer.get()).state.currentUser!.id, 'tour', tour);
  assert.deepEqual((await visitor.get()).state.tours, []);
  assert.deepEqual((await other.get()).state.tours, []);
  const draft = (await organizer.get()).state.tours![0];
  assert.equal((await other.action('saveTour', [{...draft, published:true}])).data.success, false);
  assert.equal((await organizer.action('saveTour', [{...draft, published:true}])).data.success, true);
  const submitted=(await admin.get()).state.tours!.find(t=>t.id===tour.id)!;
  assert.equal((await admin.action('saveTour',[{...submitted,published:true,approved:true}])).data.success,true);
  const live = (await visitor.get()).state.tours![0];
  assert.equal(live.price, 12000);
  assert.equal((await admin.action('saveTour', [{...live, hidden:true}])).data.success, true);
  const hidden = (await organizer.get()).state.tours![0];
  assert.equal((await organizer.action('saveTour', [{...hidden, hidden:false}])).data.success, true);
  assert.deepEqual((await visitor.get()).state.tours, []);
  const moderated = (await admin.get()).state.tours![0];
  assert.equal(moderated.hidden, true);
  assert.equal((await organizer.action('deleteTour', [tour.id, moderated.version-1])).data.success, false);
  assert.equal((await admin.action('saveTour', [{...moderated, hidden:false,approved:true}])).data.success, true);
  assert.equal((await admin.action('deleteTour', [tour.id, moderated.version])).data.success, false);
  const reopened = new Database({url: databaseUrl});
  try { assert.equal((await reopened.publicState()).tours[0].id, tour.id); }
  finally { await reopened.close(); }
  const latest = (await admin.get()).state.tours![0];
  assert.equal((await admin.action('deleteTour', [tour.id, latest.version])).data.success, true);
  assert.deepEqual((await admin.get()).state.tours, []);
});

test('guest tour requests persist once, protect passenger details and retain pricing after listing deletion', async t => {
  const { visitor, client, databaseUrl, database } = await fixture(t);
  const admin = client(), organizer = client();
  await organizer.action('registerTraveler',['Guide','guide@example.test',null,'TestGuide123']);
  await admin.action('login',['admin@yerevanhub.com','Admin@2026']);
  const tour = { id:crypto.randomUUID(),version:0,title:'Lake Sevan',organizer:'Lake Guide',destination:'Sevan',departure:'Yerevan',
    schedule:'Weekends',duration:'One day',description:'Guided walk',contact:'guide@example.test',price:9000,published:true,hidden:false };
  await seedLegacyListing(database, (await organizer.get()).state.currentUser!.id, 'tour', tour);
  const data = {requestId:crypto.randomUUID(),tourId:tour.id,tourVersion:1,name:'Guest One',contact:'+۳۷۴ ۹۹ ۱۲۳۴۵۶',travelDate:addCalendarDays(yerevanToday(),8),guests:2,notes:'Two adults'};
  const booked = await visitor.action('bookTour',[data]);
  assert.equal(booked.data.success,true);
  const reference = booked.data.tourReference;
  assert.equal((await visitor.action('bookTour',[data])).data.tourReference,reference);
  assert.equal((await visitor.action('bookTour',[{...data,guests:3}])).data.success,false);
  assert.deepEqual(booked.data.state.tourBookings,[]);
  const all = (await admin.get()).state.tourBookings!;
  assert.equal(all.length,1);
  assert.equal(all[0].price,9000);
  assert.equal(all[0].contact,data.contact);
  assert.equal((await organizer.get()).state.tourBookings!.length,1);
  assert.equal((await organizer.action('changeTourBooking',[reference,'pending','confirmed'])).data.success,true);
  assert.equal((await admin.action('changeTourBooking',[reference,'confirmed','confirmed'])).data.success,true);
  assert.equal((await admin.action('changeTourBooking',[reference,'pending','cancelled'])).data.success,false);
  assert.equal((await visitor.action('trackTour',[reference])).data.tourStatus,'confirmed');
  assert.equal((await admin.action('saveTour',[{...tour,version:1,hidden:true}])).data.success,true);
  assert.equal((await visitor.action('bookTour',[{...data,requestId:crypto.randomUUID(),tourVersion:2}])).data.success,false);
  assert.equal((await admin.action('deleteTour',[tour.id,2])).data.success,false);
  const reopened = new Database({url:databaseUrl});
  try {
    const state = await reopened.publicState((await admin.get()).state.currentUser);
    assert.equal(state.tourBookings[0].title,tour.title);
    assert.equal(state.tourBookings[0].status,'confirmed');
    assert.equal(state.tourBookings[0].guests,2);
  } finally { await reopened.close(); }
});

test('job applications persist once and only the posting owner and administrators can review them', async t => {
  const {visitor,client,databaseUrl,database} = await fixture(t);
  const owner = client(), other = client(), admin = client();
  await owner.action('registerTraveler',['Hiring team','team@jobs.test',null,'HiringTeam123']);
  await other.action('registerTraveler',['Other team','other@jobs.test',null,'OtherTeam123']);
  await admin.action('login',['admin@yerevanhub.com','Admin@2026']);
  const job = {id:crypto.randomUUID(),version:0,title:'Receptionist',company:'City hostel',location:'Kentron',
    schedule:'Evenings',description:'Welcome guests',contact:'team@jobs.test',salary:null,period:'month',status:'open'};
  await seedLegacyListing(database, (await owner.get()).state.currentUser!.id, 'job', job);
  const input = {requestId:crypto.randomUUID(),jobId:job.id,version:1,name:'Applicant',contact:'+۳۷۴ ۹۹ ۱۲۳۴۵۶',message:'Evening shifts work for me.'};
  const sent = (await visitor.action('applyForJob',[input])).data;
  assert.equal(sent.success,true);
  assert.equal((await visitor.action('applyForJob',[input])).data.applicationReference,sent.applicationReference);
  assert.equal((await visitor.action('applyForJob',[{...input,message:'Changed'}])).data.success,false);
  const reference = sent.applicationReference;
  assert.deepEqual(sent.state.jobApplications,[]);
  assert.deepEqual((await other.get()).state.jobApplications,[]);
  const applications = (await owner.get()).state.jobApplications!;
  assert.equal(applications.length,1);
  assert.equal(applications[0].contact,input.contact);
  assert.equal((await other.action('reviewApplication',[reference,'received','declined'])).data.success,false);
  assert.equal((await owner.action('reviewApplication',[reference,'received','reviewing'])).data.success,true);
  assert.equal((await admin.action('reviewApplication',[reference,'reviewing','accepted'])).data.success,true);
  assert.equal((await owner.action('reviewApplication',[reference,'reviewing','declined'])).data.success,false);
  const tracked = (await visitor.action('trackApplication',[reference])).data;
  assert.equal(tracked.applicationStatus,'accepted');
  assert.ok(!JSON.stringify(tracked).includes(input.contact));
  assert.equal((await owner.action('saveJob',[{...job,version:1,status:'closed'}])).data.success,true);
  assert.equal((await visitor.action('applyForJob',[{...input,version:2,requestId:crypto.randomUUID()}])).data.success,false);
  const restarted = new Database({url:databaseUrl});
  try { assert.equal((await restarted.publicState((await admin.get()).state.currentUser)).jobApplications[0].status,'accepted'); }
  finally { await restarted.close(); }
});


async function seedLegacyListing(database:Database,owner:string,kind:'job'|'tour',input:any) {
  await database.sqlTransaction(tx=>tx.execute(kind==='job'?{
    sql:'INSERT INTO job_postings(id,owner_id,title,company,location,schedule,description,contact,salary,period,status,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
    args:[input.id,owner,input.title,input.company,input.location,input.schedule,input.description,input.contact,input.salary,input.period,input.status,new Date().toISOString()],
  }:{
    sql:'INSERT INTO tour_listings(id,owner_id,title,organizer,destination,departure,schedule,duration,description,contact,price,published,hidden,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
    args:[input.id,owner,input.title,input.organizer,input.destination,input.departure,input.schedule,input.duration,input.description,input.contact,input.price,Number(input.published),Number(input.hidden),new Date().toISOString()],
  }));
  // This helper models a pre-RBAC database: migrate its historical owners once.
  await database.client.execute("DELETE FROM module_migrations WHERE name='authorization-v1'");
  await migrateAuthorization(database.client);
}

test('admin-created providers use existing SQLite credentials, isolate roles and preserve requests across activation changes',async t=>{
  const {client,visitor,database}=await fixture(t),admin=client(),job=client(),tour=client(),outsider=client();
  await admin.action('login',['admin@yerevanhub.com','Admin@2026']);
  for(const [email,role] of [['job@provider.test','job_provider'],['tour@provider.test','tour_provider'],['other@provider.test','job_provider']]){
    const result=await admin.action('saveProvider',[{name:email,email,phone:'',organization:'Team',role,isActive:true,password:'ProviderPassword123!'}]);
    assert.equal(result.data.success,true,JSON.stringify(result.data));
  }
  assert.equal((await visitor.action('saveProvider',[{name:'No',email:'no@provider.test',phone:'',organization:'',role:'job_provider',isActive:true,password:'Password123!'}])).response.status,403);
  assert.equal((await job.action('login',['job@provider.test','ProviderPassword123!'])).data.user.role,'job_provider');
  assert.equal((await tour.action('login',['tour@provider.test','ProviderPassword123!'])).data.user.role,'tour_provider');
  await outsider.action('login',['other@provider.test','ProviderPassword123!']);
  const listing={id:crypto.randomUUID(),version:0,title:'Job',company:'Company',location:'Yerevan',schedule:'Daily',description:'Work',contact:'team@test.am',salary:10000,period:'day',status:'open'};
  assert.equal((await tour.action('saveJob',[listing])).response.status,403);
  assert.equal((await job.action('saveJob',[listing])).data.success,true);
  assert.equal((await visitor.get()).state.jobs!.length,0);
  let owned=(await job.get()).state.jobs![0];
  assert.equal((await outsider.action('saveJob',[{...owned,title:'Forbidden'}])).data.success,false);
  assert.equal((await admin.action('saveJob',[{...owned,approved:true}])).data.success,true);
  owned=(await visitor.get()).state.jobs![0];
  const application=await visitor.action('applyForJob',[{requestId:crypto.randomUUID(),jobId:owned.id,version:owned.version,name:'Applicant',contact:'guest@test.am',message:'Experience'}]);
  assert.equal(application.data.success,true);
  assert.equal((await job.get()).state.jobApplications!.length,1);
  assert.deepEqual((await tour.get()).state.jobApplications,[]);
  const tourInput={id:crypto.randomUUID(),version:0,title:'Sevan',organizer:'Guide',destination:'Sevan',departure:'Yerevan',schedule:'Weekends',duration:'Day',description:'Walk',contact:'guide@test.am',price:12000,published:true,hidden:false,capacity:2};
  assert.equal((await job.action('saveTour',[tourInput])).response.status,403);
  assert.equal((await tour.action('saveTour',[tourInput])).data.success,true);
  assert.equal((await visitor.get()).state.tours!.length,0);
  const pending=(await tour.get()).state.tours![0];
  assert.equal((await admin.action('saveTour',[{...pending,approved:true}])).data.success,true);
  const live=(await visitor.get()).state.tours![0];
  const booking={requestId:crypto.randomUUID(),tourId:live.id,tourVersion:live.version,name:'Guest',contact:'guest@test.am',travelDate:addCalendarDays(yerevanToday(),3),guests:2,notes:''};
  assert.equal((await visitor.action('bookTour',[booking])).data.success,true);
  assert.equal((await visitor.action('bookTour',[{...booking,requestId:crypto.randomUUID()}])).data.success,false);
  const requests=(await tour.get()).state.tourBookings!;
  assert.equal(requests.length,1);
  assert.equal((await job.action('changeTourBooking',[requests[0].reference,'pending','confirmed'])).response.status,403);
  assert.equal((await tour.action('changeTourBooking',[requests[0].reference,'pending','confirmed'])).data.success,true);
  const provider=(await admin.get()).state.providerAccounts!.find(p=>p.email==='tour@provider.test')!;
  await admin.action('saveProvider',[{...provider,isActive:false,password:''}]);
  assert.equal((await tour.get()).state.currentUser,null);
  await admin.action('saveProvider',[{...provider,isActive:true,password:'ReplacementPassword123!'}]);
  assert.equal((await tour.action('login',['tour@provider.test','ProviderPassword123!'])).data.success,false);
  assert.equal((await tour.action('login',['tour@provider.test','ReplacementPassword123!'])).data.success,true);
  assert.equal((await tour.get()).state.tourBookings![0].status,'confirmed');
  assert.equal((await admin.get()).state.jobApplications!.length,1);
  const constraints=await database.sqlTransaction(tx=>tx.execute('PRAGMA foreign_key_check'),'read');
  assert.equal(constraints.rows.length,0);
});

test('administrator provider password resets invalidate previously issued recovery tokens', async t => {
  const { client, database } = await fixture(t);
  const admin = client(), provider = client();
  await admin.action('login', ['admin@yerevanhub.com', 'Admin@2026']);
  const password = crypto.randomUUID();
  const details = { name: 'Recovery test', email: 'recovery@provider.test', phone: '', organization: '', role: 'job_provider', isActive: true, password };
  assert.equal((await admin.action('saveProvider', [details])).data.success, true);
  const account = (await admin.get()).state.providerAccounts!.find(p => p.email === details.email)!;
  const { createHash, randomBytes } = await import('node:crypto');
  const token = randomBytes(32).toString('hex');
  await database.sqlTransaction(async tx => {
    await tx.execute({ sql: 'INSERT INTO auth_tokens(token_hash,user_id,purpose,expires_at) VALUES(?,?,?,?)',
      args: [createHash('sha256').update(token).digest('hex'), account.id, 'password', Date.now() + 60000] });
  });
  const replacement = crypto.randomUUID();
  assert.equal((await admin.action('saveProvider', [{ ...details, id: account.id, password: replacement }])).data.success, true);
  const reused = await provider.action('resetPassword', [token, crypto.randomUUID()]);
  assert.equal(reused.data.success, false, 'Old recovery link must not undo an administrative password reset');
  assert.equal((await provider.action('login', [details.email, replacement])).data.success, true);
});

test('provider email changes clear verification and revoke tokens, while disabling cannot leave reusable recovery links', async t => {
  const { client, database } = await fixture(t);
  const admin = client(); await admin.action('login', ['admin@yerevanhub.com', 'Admin@2026']);
  const input = { name: 'Identity test', email: 'identity@provider.test', phone: '', organization: '', role: 'tour_provider', isActive: true, password: crypto.randomUUID() };
  await admin.action('saveProvider', [input]);
  const account = (await admin.get()).state.providerAccounts!.find(p => p.email === input.email)!;
  await database.sqlTransaction(async tx => {
    await tx.execute({ sql: 'UPDATE users SET email_verified_at=? WHERE id=?', args: [new Date().toISOString(), account.id] });
    await tx.execute({ sql: 'INSERT INTO auth_tokens(token_hash,user_id,purpose,expires_at) VALUES(?,?,?,?)', args: ['identity-token', account.id, 'email', Date.now()+60000] });
  });
  await admin.action('saveProvider', [{ ...input, id: account.id, email: 'changed@provider.test', password: '' }]);
  const row = (await database.client.execute({ sql: 'SELECT email_verified_at FROM users WHERE id=?', args: [account.id] })).rows[0];
  assert.equal(row.email_verified_at, null, 'A different email address must be verified again');
  assert.ok((await database.client.execute("SELECT used_at FROM auth_tokens WHERE token_hash='identity-token'")).rows[0].used_at);
  await database.sqlTransaction(async tx => {
    await tx.execute({ sql: 'INSERT INTO auth_tokens(token_hash,user_id,purpose,expires_at) VALUES(?,?,?,?)', args: ['disable-token', account.id, 'password', Date.now()+60000] });
  });
  await admin.action('saveProvider', [{ ...input, id: account.id, email: 'changed@provider.test', isActive: false, password: '' }]);
  assert.ok((await database.client.execute("SELECT used_at FROM auth_tokens WHERE token_hash='disable-token'")).rows[0].used_at);
});

test('legacy tour edits that omit capacity preserve the existing booking limit', async t => {
  const { client, database } = await fixture(t);
  const admin = client(); await admin.action('login', ['admin@yerevanhub.com', 'Admin@2026']);
  const input = { id: crypto.randomUUID(), version: 0, title: 'Capacity audit', organizer: 'Organizer', destination: 'Sevan', departure: 'Yerevan', schedule: 'Daily', duration: 'One day', description: 'Trip', contact: 'contact@example.test', price: 1000, published: true, hidden: false, capacity: 2 };
  assert.equal((await admin.action('saveTour', [input])).data.success, true);
  const { capacity: _capacity, ...edit } = input;
  assert.equal((await admin.action('saveTour', [{ ...edit, version: 1, title: 'Updated title' }])).data.success, true);
  const row = (await database.client.execute({ sql: 'SELECT capacity FROM tour_listings WHERE id=?', args: [input.id] })).rows[0];
  assert.equal(Number(row.capacity), 2, 'An unrelated edit must not increase capacity to the legacy default');
});

test('two API instances enforce the last tour spot and duplicate application request IDs atomically', async t => {
  const { client, databaseUrl, database, visitor } = await fixture(t);
  const otherDatabase = new Database({ url: databaseUrl });
  const otherServer = createApi(otherDatabase).listen(0, '127.0.0.1');
  await once(otherServer, 'listening');
  t.after(async () => { otherServer.closeAllConnections(); await new Promise<void>(r => otherServer.close(() => r())); await otherDatabase.close(); });
  const otherUrl = `http://127.0.0.1:${(otherServer.address() as {port:number}).port}/api/app`;
  const otherAction = async (action: string, args: unknown[]) => {
    const r = await fetch(otherUrl, {method:'POST',headers:{'Content-Type':'application/json','X-Requested-With':'YerevanHub'},body:JSON.stringify({action,args})});
    return {status:r.status,data:await r.json()};
  };
  const admin = client(); await admin.action('login', ['admin@yerevanhub.com', 'Admin@2026']);
  const tour = {id:crypto.randomUUID(),version:0,title:'Last spot',organizer:'Organizer',destination:'Garni',departure:'Yerevan',schedule:'Daily',duration:'Day',description:'Trip',contact:'guide@example.test',price:1000,published:true,hidden:false,capacity:1};
  await admin.action('saveTour',[tour]);
  const booking = {requestId:crypto.randomUUID(),tourId:tour.id,tourVersion:1,name:'Guest',contact:'guest@example.test',travelDate:addCalendarDays(yerevanToday(),2),guests:1,notes:''};
  const results = await Promise.all([visitor.action('bookTour',[booking]),otherAction('bookTour',[{...booking,requestId:crypto.randomUUID()}])]);
  assert.equal(results.filter(r=>r.data.success).length,1);
  assert.equal(Number((await database.client.execute({sql:"SELECT COALESCE(SUM(guests),0) AS n FROM tour_bookings WHERE tour_id=? AND status IN ('pending','confirmed')",args:[tour.id]})).rows[0].n),1);
  const job = {id:crypto.randomUUID(),version:0,title:'Concurrent job',company:'Team',location:'Yerevan',schedule:'Daily',description:'Work',contact:'team@example.test',salary:10000,period:'day',status:'open'};
  await admin.action('saveJob',[job]);
  const application = {requestId:crypto.randomUUID(),jobId:job.id,version:1,name:'Applicant',contact:'applicant@example.test',message:'Experience'};
  const applications = await Promise.all([visitor.action('applyForJob',[application]),otherAction('applyForJob',[application])]);
  assert(applications.every(r=>r.data.success),JSON.stringify(applications));
  assert.equal(applications[0].data.applicationReference,applications[1].data.applicationReference);
  assert.equal(Number((await database.client.execute({sql:'SELECT COUNT(*) AS n FROM job_applications WHERE job_id=?',args:[job.id]})).rows[0].n),1);
  assert.equal((await database.client.execute('PRAGMA integrity_check')).rows[0].integrity_check,'ok');
});

test('concurrent versioned property edits accept one writer and reject the stale editor without losing data', async t => {
  const { admin,client,hostel }=await receptionFixture(t);
  const current=(await admin.get()).state.hostels.find(h=>h.id===hostel.id)!;
  const edits=await Promise.all([
    admin.action('saveHostel',[{...current,phone:'+37491111111'},current.updatedAt]),
    admin.action('saveHostel',[{...current,phone:'+37492222222'},current.updatedAt]),
  ]);
  assert.equal(edits.filter(r=>r.data.success).length,1);
  const winner=edits.find(r=>r.data.success)!.data.state.hostels.find((h:{id:string})=>h.id===hostel.id);
  const stored=(await admin.get()).state.hostels.find(h=>h.id===hostel.id)!;
  assert.equal(stored.phone,winner.phone);
  assert.notEqual(stored.updatedAt,current.updatedAt);
  const outsider=client();
  assert.equal((await outsider.action('saveHostel',[stored,stored.updatedAt])).data.success,false);
});

test('two independent API instances cannot redeem a single-use coupon twice', async t => {
  const { client,visitor,booking,hostel,database,databaseUrl }=await fixture(t);
  const otherDatabase=new Database({url:databaseUrl}),otherServer=createApi(otherDatabase).listen(0,'127.0.0.1');await once(otherServer,'listening');
  t.after(async()=>{otherServer.closeAllConnections();await new Promise<void>(r=>otherServer.close(()=>r()));await otherDatabase.close();});
  const admin=client();await admin.action('login',['admin@yerevanhub.com','Admin@2026']);
  await admin.action('addCoupon',[{code:'AUDIT-SINGLE-USE',percent:10,minAmountAMD:0,maxUses:1,usedCount:0,active:true,startsAt:new Date(Date.now()-60000).toISOString(),expiresAt:new Date(Date.now()+60000).toISOString(),description:'Isolated test'}]);
  const payload={...booking,couponCode:'AUDIT-SINGLE-USE',acceptedTerms:true,idempotencyKey:crypto.randomUUID(),expectedHostelUpdatedAt:hostel.updatedAt};
  const otherUrl=`http://127.0.0.1:${(otherServer.address() as {port:number}).port}/api/app`;
  const second=async()=>{const r=await fetch(otherUrl,{method:'POST',headers:{'Content-Type':'application/json','X-Requested-With':'YerevanHub'},body:JSON.stringify({action:'createBooking',args:[{...payload,idempotencyKey:crypto.randomUUID()}]})});return {data:await r.json()};};
  const results=await Promise.all([visitor.action('createBooking',[payload]),second()]);
  assert.equal(results.filter(r=>r.data.success).length,1,JSON.stringify(results));
  assert.equal(Number((await database.client.execute("SELECT used_count FROM coupons WHERE code='AUDIT-SINGLE-USE'")).rows[0].used_count),1);
  assert.equal(Number((await database.client.execute("SELECT COUNT(*) AS n FROM bookings WHERE coupon_code='AUDIT-SINGLE-USE'")).rows[0].n),1);
});
