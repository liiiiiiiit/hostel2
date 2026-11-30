import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { Database } from './database.js';
import { createApi } from './api.js';
import { addCalendarDays, yerevanToday } from '../src/utils/dates.js';
import { tourStatusLabel } from '../src/utils/tour-status.js';
import type { Tour, TourBooking } from '../src/types/index.js';
import type { ModerationStatus } from '../src/types/moderation.js';

async function fixture(t: TestContext) {
  const dir=await mkdtemp(tmpdir()+'/yh-task19-'), old={...process.env};
  for(const key of Object.keys(process.env))delete process.env[key];
  Object.assign(process.env,{PATH:old.PATH, LANG:'C.UTF-8', APP_ENV:'testing', NODE_ENV:'test', DATABASE_URL:`file:${dir}/test.db`, MEDIA_STORAGE:'local', MEDIA_DIRECTORY:dir+'/media', DEMO_MODE:'false', NOTIFICATION_DELIVERY:'disabled'});
  const password=randomBytes(24).toString('base64url');
  let db=new Database({demo:false,adminEmail:'qa19.admin@example.test',adminPassword:password});
  await db.waitUntilReady();
  let server=createApi(db).listen(0,'127.0.0.1');await once(server,'listening');
  let origin=`http://127.0.0.1:${(server.address() as {port:number}).port}`;
  async function restart(){
    server.closeAllConnections();await new Promise<void>(r=>server.close(()=>r()));await db.close();
    db=new Database({demo:false});await db.waitUntilReady();server=createApi(db).listen(0,'127.0.0.1');await once(server,'listening');
    origin=`http://127.0.0.1:${(server.address() as {port:number}).port}`;
  }
  t.after(async()=>{server.closeAllConnections();await new Promise<void>(r=>server.close(()=>r()));await db.close();for(const key of Object.keys(process.env))delete process.env[key];Object.assign(process.env,old);await rm(dir,{recursive:true,force:true});});
  function client(){
    let cookie='';
    async function request(path:string,init:RequestInit={}){const r=await fetch(origin+path,{...init,headers:{Cookie:cookie,'X-Requested-With':'YerevanHub',...init.headers},signal:AbortSignal.timeout(20000)});const next=r.headers.get('set-cookie');if(next)cookie=next.split(';')[0];return r;}
    async function get(path='/api/app'){const r=await request(path);assert.equal(r.status,200);return r.json();}
    async function action(action:string,args:unknown[]){const r=await request('/api/app',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,args})});return {status:r.status,data:await r.json()};}
    async function ok(actionName:string,args:unknown[]){const r=await action(actionName,args);assert.equal(r.data.success,true,actionName+': '+r.data.error);return r.data;}
    async function find(id:string):Promise<Tour>{const row=(await get()).state.tours.find((r:Tour)=>r.id===id);assert.ok(row);return row;}
    return {get,action,ok,find};
  }
  const admin=client();await admin.ok('login',['qa19.admin@example.test',password]);
  async function provider(name:string){const c=client(),email=name+'@example.test',input={name,email,phone:'',organization:'QA19 synthetic',role:'tour_provider',isActive:true,password};await admin.ok('saveProvider',[input]);await c.ok('login',[email,password]);const id=(await c.get()).state.currentUser.id as string;return {c,input,id};}
  function tour(title='QA19 synthetic tour',capacity=20,published=true){return {id:randomUUID(),version:0,title,organizer:'Fictional operator',destination:'Garni',departure:'Yerevan',schedule:'Daily',duration:'1 day',description:'Synthetic itinerary only',contact:'operator@example.test',price:12000,published,hidden:false,capacity};}
  async function moderate(id:string,status:ModerationStatus){const page=await admin.get('/api/admin/moderation?module=tour&status=all&search=QA19');const item=page.items.find((v:{id:string})=>v.id===id);assert.ok(item);await admin.ok('moderateContent',[{targets:[{module:'tour',id,version:item.version,contentVersion:item.contentVersion}],status,note:'QA19 synthetic review',confirmed:true}]);}
  async function publish(c:ReturnType<typeof client>=admin, capacity=20, title='QA19 synthetic tour'){const listing=tour(title,capacity);await c.ok('saveTour',[listing]);if(c!==admin)await moderate(listing.id,'published');return await client().find(listing.id);}
  function booking(tour:Tour,guests:number,days=2){return {requestId:randomUUID(),tourId:tour.id,tourVersion:tour.version,name:'Synthetic guest',contact:'guest@example.test',travelDate:addCalendarDays(yerevanToday(),days),guests,notes:'Fictional group'};}
  async function integrity(){assert.equal((await db.client.execute('PRAGMA integrity_check')).rows[0].integrity_check,'ok');assert.deepEqual((await db.client.execute('PRAGMA foreign_key_check')).rows,[]);}
  return {get db(){return db;},admin,client,provider,tour,moderate,publish,booking,integrity,restart,password};
}

test('QA19: multiple providers, draft to archiving, authoritative dashboard labels and account activation',async t=>{
  const f=await fixture(t), a=await f.provider('qa19-provider-a'),b=await f.provider('qa19-provider-b'),guest=f.client();
  const draft=f.tour('QA19 draft',20,false);await a.c.ok('saveTour',[draft]);
  let row=await a.c.find(draft.id);assert.equal(row.moderationStatus,'draft');assert.equal(tourStatusLabel(row,'en'),'Draft');
  await a.c.ok('saveTour',[{...row,published:true}]);row=await a.c.find(draft.id);assert.equal(row.moderationStatus,'pending_review');assert.equal(tourStatusLabel(row,'en'),'Pending review');
  assert.equal((await guest.get()).state.tours.length,0);
  await f.moderate(draft.id,'rejected');row=await a.c.find(draft.id);assert.equal(tourStatusLabel(row,'en'),'Rejected');
  await a.c.ok('saveTour',[{...row,published:true,description:'Corrected itinerary'}]);await f.moderate(draft.id,'approved');
  row=await a.c.find(draft.id);assert.equal(tourStatusLabel(row,'en'),'Approved, unpublished');assert.equal((await guest.get()).state.tours.length,0);
  await f.moderate(draft.id,'published');row=await guest.find(draft.id);assert.equal(row.description,'Corrected itinerary');assert.equal(row.price,12000);
  const other=await f.publish(b.c,10,'QA19 second provider');
  assert.deepEqual((await a.c.get()).state.tours.filter((x:Tour)=>x.owned).map((x:Tour)=>x.id),[draft.id]);
  assert.deepEqual((await b.c.get()).state.tours.filter((x:Tour)=>x.owned).map((x:Tour)=>x.id),[other.id]);
  const edit=await a.c.find(draft.id);await a.c.ok('saveTour',[{...edit,title:'QA19 revised tour',price:14000}]);
  assert.equal((await a.c.action('saveTour',[{...edit,title:'Old edit'}])).data.success,false);
  assert.equal((await a.c.find(draft.id)).moderationStatus,'pending_review');await f.moderate(draft.id,'published');
  await f.moderate(draft.id,'suspended');assert.equal(tourStatusLabel(await a.c.find(draft.id),'en'),'Suspended');
  await f.moderate(draft.id,'archived');assert.equal(tourStatusLabel(await a.c.find(draft.id),'en'),'Archived');
  assert.deepEqual((await guest.get()).state.tours.map((x:Tour)=>x.id),[other.id]);
  assert.equal((await f.admin.action('saveProvider',[{...a.input,id:a.id,role:'job_provider',password:''}])).data.success,false,'provider role is intentionally immutable in the editor');
  await f.admin.ok('saveProvider',[{...b.input,id:b.id,isActive:false,password:''}]);assert.equal((await b.c.get()).state.currentUser,null);assert.equal((await guest.get()).state.tours.length,0);
  assert.equal((await f.admin.find(other.id)).publiclyVisible,false,'administrator public-page projection must exclude inactive providers');
  await f.admin.ok('saveProvider',[{...b.input,id:b.id,isActive:true,password:''}]);await b.c.ok('login',[b.input.email,f.password]);assert.equal((await guest.find(other.id)).id,other.id);assert.equal((await f.admin.find(other.id)).publiclyVisible,true);
  assert.equal((await f.admin.get()).state.tours.length,2);await f.integrity();
});

test('QA19: 20-seat inventory counts pending and confirmed, cancellation restores space and dates remain independent',async t=>{
  const f=await fixture(t), provider=await f.provider('qa19-capacity'), live=await f.publish(provider.c), guest=f.client();
  const first=await guest.ok('bookTour',[f.booking(live,10)]);await provider.c.ok('changeTourBooking',[first.tourReference,'pending','confirmed']);
  const second=await guest.ok('bookTour',[f.booking(live,5)]);
  const excess=await guest.action('bookTour',[f.booking(live,6)]);assert.notEqual(excess.status,429);assert.equal(excess.data.success,false);
  const owned=await provider.c.find(live.id);assert.equal((await provider.c.action('saveTour',[{...owned,capacity:14}])).data.success,false);
  await provider.c.ok('changeTourBooking',[second.tourReference,'pending','cancelled']);
  const third=await guest.ok('bookTour',[f.booking(live,6)]);
  await guest.ok('bookTour',[f.booking(live,20,3)]);
  const rows=(await f.db.client.execute({sql:"SELECT travel_date,SUM(guests) AS used FROM tour_bookings WHERE tour_id=? AND status IN ('pending','confirmed') GROUP BY travel_date ORDER BY travel_date",args:[live.id]})).rows;
  assert.deepEqual(rows.map(r=>Number(r.used)),[16,20]);
  assert.equal((await guest.ok('trackTour',[second.tourReference])).tourStatus,'cancelled');
  await f.admin.ok('changeTourBooking',[third.tourReference,'pending','confirmed']);
  assert.equal((await provider.c.action('changeTourBooking',[third.tourReference,'pending','cancelled'])).data.success,false,'stale prior state rejected');
  await f.restart();const tracked=await guest.ok('trackTour',[third.tourReference]);assert.equal(tracked.tourStatus,'confirmed');assert.deepEqual(tracked.state.tourBookings,[]);
  assert.equal((await provider.c.get()).state.tourBookings.length,4);assert.equal((await f.admin.get()).state.tourBookings.length,4);
  const central=await f.admin.get('/api/admin/central/records?module=tourBookings');assert.equal(central.total,4);assert.equal(central.items.find((r:{id:string})=>r.id===third.tourReference).status,'confirmed');
  assert.equal((await f.admin.action('changeTourBooking',[second.tourReference,'cancelled','confirmed'])).data.success,false,'reopening a booking cannot exceed capacity');
  await f.admin.ok('changeTourBooking',[first.tourReference,'confirmed','cancelled']);
  await provider.c.ok('changeTourBooking',[second.tourReference,'cancelled','confirmed']);
  const remaining=(await f.db.client.execute({sql:"SELECT SUM(guests) AS used FROM tour_bookings WHERE tour_id=? AND travel_date=? AND status IN ('pending','confirmed')",args:[live.id,addCalendarDays(yerevanToday(),2)]})).rows[0];
  assert.equal(Number(remaining.used),11);assert.equal((await guest.ok('trackTour',[first.tourReference])).tourStatus,'cancelled');
  await f.integrity();
});

test('QA19: bookings validate dates and guest counts, preserve a receipt on identical retries and retain the quoted price',async t=>{
  const f=await fixture(t), live=await f.publish(), guest=f.client(), input=f.booking(live,2);
  const past=await guest.action('bookTour',[{...input,travelDate:addCalendarDays(yerevanToday(),-1)}]);assert.equal(past.data.success,false);
  const wrongCount=await guest.action('bookTour',[{...input,guests:0}]);assert.equal(wrongCount.data.success,false);
  const wrongDate=await guest.action('bookTour',[{...input,travelDate:'2026-02-30'}]);assert.equal(wrongDate.data.success,false);
  const a=await guest.ok('bookTour',[input]),retry=await guest.ok('bookTour',[input]);assert.equal(a.tourReference,retry.tourReference);
  assert.equal((await f.db.client.execute('SELECT COUNT(*) AS n FROM tour_bookings')).rows[0].n,1);
  await f.admin.ok('saveTour',[{...live,price:9999}]);
  const history:TourBooking[]=(await f.admin.get()).state.tourBookings;assert.equal(history[0].price,12000);assert.equal(history[0].guests,2);assert.equal(history[0].status,'pending');
  assert.equal((await guest.ok('trackTour',[a.tourReference])).tourStatus,'pending');await f.integrity();
});

test('QA19: simultaneous final-seat requests commit once; separate providers have separate inventories',async t=>{
  const f=await fixture(t), a=await f.provider('qa19-inventory-a'),b=await f.provider('qa19-inventory-b');
  const one=await f.publish(a.c,3,'QA19 inventory A'),two=await f.publish(b.c,3,'QA19 inventory B');
  await f.client().ok('bookTour',[f.booking(one,2)]);
  const contenders=await Promise.all([f.client().action('bookTour',[f.booking(one,1)]),f.client().action('bookTour',[f.booking(one,1)])]);
  assert.equal(contenders.filter(r=>r.data.success).length,1);assert.ok(contenders.every(r=>r.status!==429));
  await f.client().ok('bookTour',[f.booking(two,3)]);
  const aBookings:TourBooking[]=(await a.c.get()).state.tourBookings,bBookings:TourBooking[]=(await b.c.get()).state.tourBookings;
  assert.equal(aBookings.length,2);assert.ok(aBookings.every(r=>r.tourId===one.id));assert.equal(bBookings.length,1);assert.equal(bBookings[0].tourId,two.id);
  await f.admin.ok('saveTour',[{...one,price:15000}]);
  const stale=await f.client().action('bookTour',[f.booking(one,1,4)]);assert.notEqual(stale.status,429);assert.equal(stale.data.success,false);
  const sums=(await f.db.client.execute({sql:"SELECT tour_id,SUM(guests) AS used FROM tour_bookings WHERE status IN ('pending','confirmed') GROUP BY tour_id",args:[]})).rows;
  assert.equal(sums.length,2);assert.ok(sums.every(r=>Number(r.used)===3));await f.integrity();
});
