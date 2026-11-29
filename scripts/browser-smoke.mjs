import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdtemp, rm, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { createClient } from '@libsql/client';
const directory = await mkdtemp(path.join(tmpdir(), 'yh-browser-'));
const socket = createServer(); await new Promise(resolve => socket.listen(0,'127.0.0.1',resolve));
const port=socket.address().port;await new Promise(resolve=>socket.close(resolve));
const origin=`http://127.0.0.1:${port}`;
const server=spawn(process.execPath,['--import','tsx','server/dev.ts'],{cwd:process.cwd(),env:{...process.env,PORT:String(port),DATABASE_URL:`file:${directory}/test.db`,MEDIA_DIRECTORY:path.join(directory,'uploads'),DEMO_MODE:'true',DISABLE_HMR:process.env.BROWSER_DISABLE_HMR || 'false',NODE_ENV:'development'},stdio:['ignore','pipe','pipe']});
let browser;let activePage;let serverOutput="";
server.stderr.on("data",chunk=>serverOutput+=String(chunk));
const errors=[];
async function workspaceTab(page,id) {
  const tab=page.getByTestId('workspace-tab-'+id);
  await tab.waitFor({state:'attached'});
  if(!await tab.isVisible())await page.locator('.dashboard-menu-toggle').click();
  await tab.click();
}
const artifactDirectory=process.env.BROWSER_ARTIFACTS_DIR;if(artifactDirectory)await mkdir(artifactDirectory,{recursive:true});
try {
  await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('Server startup timed out')),20000);
    server.stdout.on('data',chunk=>{if(String(chunk).includes('server ready')){clearTimeout(timer);resolve();}});
    server.on('exit',code=>{clearTimeout(timer);reject(new Error(`Server exited: ${code}`));});
  });
  browser=await chromium.launch({executablePath:process.env.BROWSER_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
  const context=await browser.newContext();
  // Exercise the HTTP VPS environment where Web Crypto lacks randomUUID.
  await context.addInitScript(() => { Object.defineProperty(crypto, 'randomUUID', { value: undefined }); });
  await context.addInitScript(()=>{if(window===window.top)localStorage.setItem('yerevanhub_lang','en');window.__socketAttempts=0;const NativeSocket=window.WebSocket;window.WebSocket=class extends NativeSocket{constructor(...args){super(...args);window.__socketAttempts++;}};});
  await context.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
  const page=await context.newPage();activePage=page;page.setDefaultTimeout(15000);page.on('pageerror',error=>errors.push(error.stack || error.message));
  page.on('dialog',dialog=>dialog.accept());
  const today=await page.evaluate(()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Yerevan'}));
  const checkIn=new Date(Date.parse(today+'T00:00:00Z')+2*86400000).toISOString().slice(0,10);
  const checkOut=new Date(Date.parse(today+'T00:00:00Z')+4*86400000).toISOString().slice(0,10);
  await page.goto(origin+'/#/booking/invalid-token');await page.getByRole('alert').waitFor();
  await page.locator('main').getByText('Page not found or access unavailable.',{exact:true}).waitFor();
  await page.goto(origin+'/');
  for(const [asset,mime] of [
    ['/favicon.svg',/^image\/svg\+xml/],
    ['/favicon.ico',/^image\/(x-icon|vnd\.microsoft\.icon)/],
    ['/favicon-32x32.png',/^image\/png/],
    ['/apple-touch-icon.png',/^image\/png/],
  ]) {
    const response=await context.request.get(origin+asset);
    assert.equal(response.status(),200,asset);
    assert.match(response.headers()['content-type'],mime,asset);
  }
  assert.equal(await page.locator('head link[rel="icon"][type="image/svg+xml"]').getAttribute('href'),'/favicon.svg');
  assert.equal(await page.locator('head link[rel="apple-touch-icon"]').getAttribute('href'),'/apple-touch-icon.png');
  await page.getByRole('button',{name:'Details & Booking',exact:true}).first().click();
  await page.getByRole('button',{name:'Save',exact:true}).click();
  await page.getByRole('button',{name:'Compare',exact:true}).click();
  await page.getByRole('button',{name:/Saved stays & comparison/}).click();
  await page.getByRole('table').waitFor();assert.ok((await page.getByRole('table').innerText()).includes('Per night'));
  await page.reload();await page.getByRole('button',{name:/Saved stays & comparison/}).click();
  await page.getByRole('button',{name:'Saved',exact:true}).waitFor();
  console.log('PASS favourites survive reload and comparison renders a table');
  await page.goto(origin+'/');await page.getByRole('button',{name:'Hostels',exact:true}).first().click();
  await page.getByLabel('Check-in',{exact:true}).fill(checkIn);await page.getByLabel('Check-out',{exact:true}).fill(checkOut);
  await page.getByRole('button',{name:'Details & Booking',exact:true}).first().click();
  await page.getByPlaceholder('Ali / John').fill('Browser Guest');
  assert.equal(await page.locator('input[type=date]').nth(0).inputValue(),checkIn);
  await page.getByPlaceholder('+374 91 ...').fill('+37491123456');await page.locator('input[type=checkbox]').last().check();
  await page.locator('button[type=submit]').click();
  await page.waitForURL(/#\/booking\/yvn-trk-/);await page.getByText('Browser Guest',{exact:true}).waitFor();
  const tracking=page.url();
  const other=await browser.newContext();await other.addInitScript(()=>{if(window===window.top)localStorage.setItem('yerevanhub_lang','en');});
  await other.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
  const otherPage=await other.newPage();otherPage.on('pageerror',error=>errors.push(error.stack || error.message));
  await otherPage.goto(tracking);await otherPage.getByText('Browser Guest',{exact:true}).waitFor();
  console.log('PASS real booking and tracking in an independent browser context');
  await page.goto(origin+'/');await page.getByRole('button',{name:'Sign In',exact:true}).click();
  await page.getByPlaceholder('name@example.com').fill('admin@yerevanhub.com');await page.locator('input[type=password]').fill('wrong-password');
  await page.locator('form button[type=submit]').last().click();await page.getByText('Incorrect email or password.',{exact:true}).waitFor();
  await page.locator('input[type=password]').fill('Admin@2026');await page.locator('form button[type=submit]').last().click();
  await page.getByTestId('admin-dashboard').waitFor();
  await page.getByRole('button',{name:'Property settings',exact:true}).first().click();
  await page.getByLabel('Date',{exact:true}).fill(checkIn);await page.getByLabel('Daily capacity',{exact:true}).fill('0');
  await page.getByRole('button',{name:'Save changes',exact:true}).click();await page.getByText('Changes saved.',{exact:true}).waitFor();
  assert.ok((await context.cookies()).some(cookie=>cookie.httpOnly && cookie.name==='yh_session'));
  console.log('PASS password checks, HttpOnly session and manager daily-capacity UI');
  await page.getByRole('button',{name:'Properties',exact:true}).click();
  await page.getByTestId('property-management').getByRole('button',{name:'Add',exact:true}).click();
  const editor=page.getByTestId('property-editor');
  async function translations(scope,label){for(const lang of ['فارسی','English','Русский','Հայերեն']) await scope.getByLabel(`${label} · ${lang}`,{exact:true}).fill(`${label} ${lang}`);}
  await translations(editor,'Name');await translations(editor,'Description');await translations(editor,'Public address');await translations(editor,'Arrival guide');
  await editor.getByLabel('Page slug',{exact:true}).fill('browser-hostel');await editor.getByLabel('City',{exact:true}).fill('Yerevan');
  await editor.getByLabel('Armenian taxi address',{exact:true}).fill('Փորձնական հասցե');
  await editor.getByLabel('Latitude',{exact:true}).fill('40.181');await editor.getByLabel('Longitude',{exact:true}).fill('44.514');
  await editor.getByLabel('Reception phone',{exact:true}).fill('+37491123456');
  await editor.getByRole('button',{name:'2. Details & policies',exact:true}).click();
  await editor.getByLabel('Հայերեն',{exact:true}).check();await editor.getByLabel('24-hour reception',{exact:true}).check();
  await editor.getByLabel('Check-in time',{exact:true}).fill('14:00');await editor.getByLabel('Check-out time',{exact:true}).fill('11:00');
  await editor.getByRole('button',{name:'Cancellation rules',exact:true}).click();await editor.getByLabel('Response deadline · minutes',{exact:true}).fill('180');
  await translations(editor,'Cancellation policy');await editor.getByLabel('Payment methods at property (comma-separated)',{exact:true}).fill('AMD cash, card');
  await editor.getByRole('button',{name:'3. Rooms & beds',exact:true}).click();
  async function addRoom(type,units,guests,labels){
    await editor.getByRole('button',{name:'Add · Room',exact:true}).click();const room=editor.getByTestId('room-editor').last();
    await translations(room,'Name');await translations(room,'Description');await room.getByLabel('Type',{exact:true}).selectOption(type);
    await room.getByLabel('Bookable units',{exact:true}).fill(String(units));if(type==='private')await room.getByLabel('Guests per unit',{exact:true}).fill(String(guests));
    await room.getByLabel('Nightly price / unit · AMD',{exact:true}).fill(type==='private'?'18000':'5000');
    await room.getByLabel('Physical bed or room labels (one per line)',{exact:true}).fill(labels);
    if(type==='private'){
      await room.getByRole('button',{name:'Add pricing rules',exact:true}).click();await room.getByLabel('Minimum stay nights',{exact:true}).fill('1');
      await room.getByLabel('Discount from 7 nights · %',{exact:true}).fill('10');await room.getByLabel('Discount from 28 nights · %',{exact:true}).fill('20');
      await room.getByRole('button',{name:'Add date range',exact:true}).click();await room.getByLabel('From night',{exact:true}).fill(checkIn);await room.getByLabel('Until date (exclusive)',{exact:true}).fill(checkOut);
      await room.getByLabel('Nightly price per unit · AMD',{exact:true}).fill('20000');
    }
  }
  await addRoom('dorm_female',2,1,'F1\nF2');await addRoom('private',1,2,'P1');
  await editor.getByRole('button',{name:'4. Images',exact:true}).click();
  const sharp=(await import('sharp')).default;const image=await sharp({create:{width:300,height:200,channels:3,background:'#365947'}}).png().toBuffer();
  await editor.getByLabel('Upload image',{exact:true}).setInputFiles({name:'test.png',mimeType:'image/png',buffer:image});
  await editor.getByText('Cover image',{exact:true}).waitFor();await translations(editor,'Image description');
  await editor.getByRole('button',{name:'5. Preview & publish',exact:true}).click();
  await editor.getByLabel('I checked facts, amenities and costs with the owner; images show this property.',{exact:true}).check();
  await editor.getByText('Required fields are complete; map verification is separate.',{exact:true}).waitFor();
  await editor.getByLabel('Save & publish',{exact:true}).selectOption('published');await editor.getByRole('button',{name:'Save & publish',exact:true}).click();
  await editor.getByRole('status').filter({hasText:'Saved.'}).waitFor();
  if(artifactDirectory){await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:path.join(artifactDirectory,'admin-property-desktop.png'),fullPage:true});}
  await editor.getByRole('button',{name:'Close editor',exact:true}).click();
  await page.getByTestId('property-management').getByRole('heading',{name:'Name English',exact:true}).waitFor();
  console.log('PASS administrator creates and publishes female beds and a double private room through the complete editor');
  const publicHostels=(await (await otherPage.request.get(origin+'/api/app')).json()).state.hostels;
  const managedHostel=publicHostels.find(item=>item.slug==='browser-hostel');const privateRoom=managedHostel.roomTypes.find(item=>item.type==='private');
  await otherPage.goto(origin+'/en/recommendations');
  const recommendationDates = otherPage.locator('main input[type=date]');
  await recommendationDates.first().fill('');
  await recommendationDates.first().fill(today);
  await otherPage.goto(origin+'/#/hostels?guests=2');
  await otherPage.getByLabel('Check-out',{exact:true}).fill(new Date(Date.parse(today+'T00:00:00Z')+86400000).toISOString().slice(0,10));
  await otherPage.getByRole('button',{name:'More filters',exact:true}).click();await otherPage.locator('#stay-room-type').selectOption('private');
  await otherPage.getByLabel('Available tonight', { exact: true }).check();
  await otherPage.getByRole('button',{name:'Details & Booking',exact:true}).first().click();
  assert.ok(otherPage.url().includes(privateRoom.id));
  await otherPage.getByLabel('Number of Guests',{exact:true}).waitFor();
  assert.equal(await otherPage.getByLabel('Number of Guests',{exact:true}).inputValue(),'2');assert.equal(await otherPage.getByLabel('Beds / Rooms',{exact:true}).inputValue(),'1');
  const couponCreated = await context.request.post(origin+'/api/app', { headers: {'X-Requested-With':'YerevanHub'}, data: {
    action:'addCoupon', args:[{code:'BROWSER10',percent:10,minAmountAMD:0,maxUses:10,usedCount:0,active:true,
      startsAt:new Date(Date.now()-60000).toISOString(),expiresAt:new Date(Date.now()+86400000).toISOString(),description:'Browser regression'}],
  }});
  assert.equal((await couponCreated.json()).success,true);
  assert.deepEqual((await (await otherPage.request.get(origin+'/api/app')).json()).state.coupons,[]);
  await otherPage.locator('details').filter({has:otherPage.locator('#booking-coupon')}).locator('summary').click();
  async function applyKnownCoupon() {
    await otherPage.locator('#booking-coupon').fill('BROWSER10');
    const validation=otherPage.waitForResponse(response=>response.url().endsWith('/api/app')&&response.request().postDataJSON()?.action==='checkCoupon');
    await otherPage.getByRole('button',{name:'Apply',exact:true}).click();
    const quote=await(await validation).json();assert.equal(quote.success,true);assert.deepEqual(quote.state.coupons,[]);
    await otherPage.getByRole('button',{name:'Remove code',exact:true}).waitFor();
  }
  await applyKnownCoupon();
  await otherPage.getByRole('button',{name:'Remove code',exact:true}).click();
  await applyKnownCoupon();
  await otherPage.getByPlaceholder('Ali / John').fill('Double Room Guest');await otherPage.getByPlaceholder('+374 91 ...').fill('+37491123456');await otherPage.locator('input[type=checkbox]').last().check();
  const doubleResponse=otherPage.waitForResponse(response=>response.url().endsWith('/api/app')&&response.request().method()==='POST');
  await otherPage.locator('button[type=submit]').click();const doubleBooking=(await (await doubleResponse).json()).booking;
  assert.equal(doubleBooking.quantity,1);assert.equal(doubleBooking.guestsCount,2);assert.equal(doubleBooking.finalAmountAMD,16200);assert.equal(doubleBooking.couponCode,'BROWSER10');
  await otherPage.waitForURL(/#\/booking\/yvn-trk-/);
  const changeWorkflow=otherPage.getByTestId('booking-workflow');
  await changeWorkflow.locator('summary').filter({hasText:'Request stay change'}).click();
  await changeWorkflow.getByLabel('Guests',{exact:true}).fill('3');
  await changeWorkflow.getByLabel('Units',{exact:true}).fill('2');
  await changeWorkflow.getByLabel('Guests',{exact:true}).fill('2');
  await changeWorkflow.getByLabel('Units',{exact:true}).evaluate(element=>element.blur());
  assert.equal(await changeWorkflow.getByLabel('Units',{exact:true}).inputValue(),'1','Restoring the original guest count restores its agreed room quantity');
  console.log('PASS stay-change guest count round trip restores the agreed quantity');

  console.log('PASS two guests reserve one private double room at the room price through an independent browser');
  console.log('PASS known coupon applies, removes and reapplies without exposing the promotion list');
  const propertyPanel=page.getByTestId('property-management');
  await propertyPanel.getByRole('button',{name:'Homes & apartments',exact:true}).click();await propertyPanel.getByRole('button',{name:'Add',exact:true}).click();
  await translations(editor,'Name');await translations(editor,'Description');
  await editor.getByLabel('Page slug',{exact:true}).fill('browser-apartment');await editor.getByLabel('City',{exact:true}).fill('Yerevan');
  await editor.getByLabel('Approximate public location',{exact:true}).fill('Kentron');await editor.getByLabel('Public address',{exact:true}).fill('Kentron area');
  await editor.getByTestId('rental-public-lat').fill('40.1785');await editor.getByTestId('rental-public-lng').fill('44.5152');
  await editor.getByLabel('Internal exact address',{exact:true}).fill('PRIVATE-BROWSER-ADDRESS');
  await editor.getByRole('button',{name:'2. Details & policies',exact:true}).click();
  for(const [label,amount] of [['Area · m²','50'],['Floor','2'],['Total floors','4'],['Beds','2'],['Bedrooms','1'],['Bathrooms','1'],['Maximum residents','2'],['Nightly price / unit · AMD','22000'],['Minimum nights','2']])await editor.getByLabel(label,{exact:true}).fill(amount);
  await editor.getByLabel('Deposit terms',{exact:true}).fill('Refundable following inspection');
  await editor.getByRole('button',{name:'3. Images',exact:true}).click();await editor.getByLabel('Upload image',{exact:true}).setInputFiles({name:'apartment.png',mimeType:'image/png',buffer:image});
  await editor.getByText('Cover image',{exact:true}).waitFor();await translations(editor,'Image description');
  await editor.getByRole('button',{name:'4. Preview & publish',exact:true}).click();
  await editor.getByLabel('I checked facts, amenities and costs with the owner; images show this property.',{exact:true}).check();
  await editor.getByText('Required fields are complete; map verification is separate.',{exact:true}).waitFor();
  await editor.getByLabel('Save & publish',{exact:true}).selectOption('published');await editor.getByRole('button',{name:'Save & publish',exact:true}).click();
  await editor.getByRole('status').filter({hasText:'Saved.'}).waitFor();await editor.getByRole('button',{name:'Close editor',exact:true}).click();
  const publicState=await (await otherPage.request.get(origin+'/api/app')).json();assert.ok(!JSON.stringify(publicState).includes('PRIVATE-BROWSER-ADDRESS'));
  const savedRental=publicState.state.rentals.find(item=>item.slug==='browser-apartment');assert.deepEqual(savedRental.publicCoordinates,{lat:40.1785,lng:44.5152});
  const mapPage=await other.newPage();await mapPage.goto(origin+'/en/rentals/browser-apartment');
  const location=mapPage.getByTestId('property-location');await location.waitFor();
  assert.ok((await location.locator('a[href*="yandex.com"]').getAttribute('href')).includes('pt=44.5152%2C40.1785'));
  assert.ok((await location.locator('a[href*="google.com/maps/search"]').getAttribute('href')).includes('query=40.1785%2C44.5152'));
  assert.ok(!(await location.innerHTML()).includes('PRIVATE-BROWSER-ADDRESS'));
  // External frames are blocked in this deterministic suite. Assert the actual
  // iframe provider, exact point, locale and responsive bounds, not its load event.
  for(const language of ['fa','en','ru','hy']) {
    for(const width of [320,768,1366]) {
      await mapPage.setViewportSize({width,height:900});
      for(const [segment,slug,point] of [['rentals','browser-apartment',{lat:40.1785,lng:44.5152}],['hostels','browser-hostel',managedHostel.coordinates]]) {
        await mapPage.goto(`${origin}/${language}/${segment}/${slug}`);
        const card=mapPage.getByTestId('property-location');await card.waitFor();
        const frame=card.locator('iframe');await frame.scrollIntoViewIfNeeded();
        const source=new URL(await frame.getAttribute('src'));
        assert.equal(source.origin,'https://yandex.com');assert.equal(source.pathname,'/map-widget/v1/');
        assert.equal(source.searchParams.get('pt'),`${point.lng},${point.lat},pm2rdm`);
        assert.equal(source.searchParams.get('lang'),language==='ru'?'ru_RU':'en_RU');
        const bounds=await frame.boundingBox();assert.ok(bounds.width>100&&bounds.x>=-1&&bounds.x+bounds.width<=width+1);
        assert.ok(!(await card.innerHTML()).includes('openstreetmap.org'));
      }
    }
  }
  await mapPage.goto(origin+'/en/rentals/browser-apartment');
  await mapPage.getByRole('button',{name:'Rental',exact:true}).click();await mapPage.locator('#rental-start-date').fill(checkIn);await mapPage.locator('#rental-duration').fill('1 month');
  await mapPage.locator('#rental-name').fill('Synthetic Rental Guest');await mapPage.locator('#rental-contact').fill('not a contact');
  await mapPage.getByRole('button',{name:'Send inquiry',exact:true}).click();await mapPage.getByText('Enter a valid phone number or email.',{exact:true}).waitFor();
  await mapPage.locator('#rental-contact').fill('rental@example.test');
  let inquirySubmissions=0;mapPage.on('request',request=>{if(request.url().endsWith('/api/app')&&request.method()==='POST'&&request.postDataJSON()?.action==='createRentalInquiry')inquirySubmissions++;});
  const inquiryResponse=mapPage.waitForResponse(response=>response.url().endsWith('/api/app')&&response.request().method()==='POST'&&response.request().postDataJSON()?.action==='createRentalInquiry');
  const rentalForm=mapPage.locator('form').filter({has:mapPage.locator('#rental-name')});
  await rentalForm.evaluate(form=>{for(let i=0;i<2;i++)form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));});
  const submittedInquiry=await inquiryResponse;assert.ok(submittedInquiry.request().postDataJSON().args[0].requestId);assert.equal((await submittedInquiry.json()).success,true);
  await mapPage.getByTestId('rental-coordination-only').waitFor();assert.equal(inquirySubmissions,1);
  console.log('PASS rental contact validation, synchronous duplicate submit protection, tracking disclaimer');
  await mapPage.close();
  console.log('PASS administrator creates an apartment with public map coordinates; provider links preserve the point and exact address stays private');
  const crawled=await context.request.get(origin+'/en/hostels/browser-hostel');assert.equal(crawled.status(),200);const html=await crawled.text();assert.ok(html.includes('<title>Name English · YEREVANHUB</title>'));assert.ok(html.includes('hreflang="fa"'));assert.ok(html.includes('Name English'));
  assert.equal((await context.request.get(origin+'/en/hostels/missing-property')).status(),404);
  await otherPage.getByText('Double Room Guest',{exact:true}).waitFor();assert.match(await otherPage.locator('meta[name=robots]').getAttribute('content'),/noindex/);assert.ok(!(await otherPage.title()).includes('Double Room Guest'));
  await workspaceTab(page,'reception');const reception=page.getByTestId('reception-panel');await reception.getByLabel('Reception & calendar',{exact:true}).selectOption(managedHostel.id);await reception.getByLabel('Room type',{exact:true}).selectOption(managedHostel.roomTypes.find(room=>room.type==='dorm_female').id);
  const manual=reception.locator('details').filter({has:page.getByText('Record external booking',{exact:true})}).first();await manual.locator('summary').first().click();
  await manual.getByLabel('Guest name',{exact:true}).fill('Telephone Guest');await manual.getByLabel('Contact',{exact:true}).fill('telephone@example.test');await manual.getByLabel('Booking source',{exact:true}).selectOption('telephone');await manual.getByLabel('Reason / note',{exact:true}).fill('Guest accepted conditions by telephone');await manual.getByLabel('Accepted conditions',{exact:true}).check();
  const externalResponse=page.waitForResponse(response=>response.url().endsWith('/api/app')&&response.request().method()==='POST'&&response.request().postDataJSON()?.action==='recordExternalBooking');await manual.getByRole('button',{name:'Save',exact:true}).click();const externalBooking=(await(await externalResponse).json()).booking;assert.equal(externalBooking.status,'confirmed');assert.equal(externalBooking.source,'telephone');
  const receptionBooking=reception.locator('details').filter({has:page.locator('summary').filter({hasText:'Telephone Guest'})}).first();await receptionBooking.locator('summary').first().click();const flow=receptionBooking.getByTestId('booking-workflow');await flow.getByLabel('F1',{exact:true}).check();await flow.getByLabel('Reason / note',{exact:true}).fill('Guest at reception');
  const action=async(name,actionName)=>{const reply=page.waitForResponse(response=>response.url().endsWith('/api/app')&&response.request().method()==='POST'&&response.request().postDataJSON()?.action===actionName);await flow.getByRole('button',{name,exact:true}).click();assert.equal((await(await reply).json()).success,true);};
  await action('Assign beds / rooms','assignUnits');await action('Record check-in','recordStayEvent');
  // Synthetic historical date setup, against only this script's disposable DB.
  // Actual assignment, check-in, maintenance attempt, and checkout use the UI.
  const fixtureDb=createClient({url:`file:${directory}/test.db`});
  const historicalDate=offset=>new Date(Date.parse(today+'T00:00:00Z')+offset*86400000).toISOString().slice(0,10);
  try { await fixtureDb.execute({sql:'UPDATE bookings SET check_in=?,check_out=? WHERE id=?',args:[historicalDate(-3),historicalDate(-2),externalBooking.id]}); } finally { fixtureDb.close(); }
  await page.reload();await workspaceTab(page,'reception');await reception.getByLabel('Reception & calendar',{exact:true}).selectOption(managedHostel.id);await reception.getByLabel('Room type',{exact:true}).selectOption(managedHostel.roomTypes.find(room=>room.type==='dorm_female').id);
  await reception.getByRole('row').filter({hasText:today}).getByText('Telephone Guest [F1]',{exact:true}).waitFor();
  const maintenance=reception.locator('details').filter({has:page.getByText('Maintenance block',{exact:true})}).first();await maintenance.locator('summary').click();await maintenance.getByLabel('F1',{exact:true}).check();await maintenance.getByLabel('Reason / note',{exact:true}).fill('Synthetic maintenance');
  const refusal=page.waitForResponse(response=>response.url().endsWith('/api/app')&&response.request().method()==='POST'&&response.request().postDataJSON()?.action==='blockUnits');await maintenance.getByRole('button',{name:'Maintenance block',exact:true}).click();assert.equal((await(await refusal).json()).success,false);
  await receptionBooking.locator('summary').first().click();await flow.getByLabel('Reason / note',{exact:true}).fill('Actual departure');await action('Record check-out','recordStayEvent');
  console.log('PASS overdue physical occupancy stays visible and prevents maintenance until checkout');
  assert.equal((await(await context.request.get(origin+'/api/app')).json()).state.bookings.find(b=>b.id===externalBooking.id).status,'completed');
  console.log('PASS reception records a telephone booking, assigns a physical bed, and records actual check-in/check-out');
  await workspaceTab(page,'finance');const finance=page.getByTestId('finance-panel');await finance.getByLabel('Guest name',{exact:true}).selectOption(externalBooking.id);await finance.getByLabel('Amount · AMD',{exact:true}).fill('1000');await finance.getByLabel('Reason / note',{exact:true}).fill('Cash recorded at reception');await finance.getByRole('button',{name:'Save',exact:true}).click();await finance.getByText('Saved.',{exact:true}).waitFor();
  assert.equal((await(await context.request.get(origin+'/api/app')).json()).state.financeEntries.filter(e=>e.bookingId===externalBooking.id).length,1);
  console.log('PASS finance records actual property payment separately from reservation value');
  const accountContext=await browser.newContext();await accountContext.addInitScript(()=>{if(window===window.top)localStorage.setItem('yerevanhub_lang','en');});await accountContext.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
  const accountPassword=crypto.randomUUID();await accountContext.request.post(origin+'/api/app',{headers:{'X-Requested-With':'YerevanHub'},data:{action:'registerTraveler',args:['Browser Account','browser-account@example.test',null,accountPassword]}});
  const accountPage=await accountContext.newPage();accountPage.on('pageerror',error=>errors.push(error.stack||error.message));await accountPage.goto(origin+'/#/account');await workspaceTab(accountPage,'profile');const profile=accountPage.getByTestId('account-settings');await profile.getByLabel('Full name',{exact:true}).fill('Updated Browser Account');await profile.getByRole('button',{name:'Save',exact:true}).click();await profile.getByText('Saved.',{exact:true}).waitFor();
  await accountPage.goto(origin+'/en/hostels/browser-hostel');await accountPage.getByRole('button',{name:'Save',exact:true}).click();
  const secondDevice=await browser.newContext();await secondDevice.request.post(origin+'/api/app',{headers:{'X-Requested-With':'YerevanHub'},data:{action:'login',args:['browser-account@example.test',accountPassword]}});const accountState=(await(await secondDevice.request.get(origin+'/api/app')).json()).state;assert.equal(accountState.currentUser.name,'Updated Browser Account');assert.ok(accountState.savedPlaces.includes('hostel:'+managedHostel.id));await secondDevice.close();await accountContext.close();
  console.log('PASS profile edits and saved properties persist across independent authenticated browser contexts');
  const multiHostPassword=crypto.randomUUID();
  const managerCreated=await context.request.post(origin+'/api/app',{headers:{'X-Requested-With':'YerevanHub'},data:{action:'createHostelManager',args:[{name:'Multi-property browser host',email:'multi-host@example.test',initialPassword:multiHostPassword,assignedHostelIds:publicHostels.slice(0,2).map(item=>item.id)}]}});assert.equal((await managerCreated.json()).success,true);
  const managerContext=await browser.newContext();const managerLogin=await managerContext.request.post(origin+'/api/app',{headers:{'X-Requested-With':'YerevanHub'},data:{action:'login',args:['multi-host@example.test',multiHostPassword]}});assert.equal((await managerLogin.json()).success,true);const managerCookies=await managerContext.cookies();
  const receptionTarget=publicHostels[1];
  const finishGuest='QA multi-property reception';
  const external=await context.request.post(origin+'/api/app',{headers:{'X-Requested-With':'YerevanHub'},data:{action:'recordExternalBooking',args:[{hostelId:receptionTarget.id,roomTypeId:receptionTarget.roomTypes[0].id,guestName:finishGuest,guestContact:'qa@example.test',contactType:'email',checkIn:new Date(Date.now()+7*86400000).toLocaleDateString('en-CA',{timeZone:'Asia/Yerevan'}),checkOut:new Date(Date.now()+8*86400000).toLocaleDateString('en-CA',{timeZone:'Asia/Yerevan'}),quantity:1,guestsCount:1,source:'telephone',reason:'QA navigation check',acceptedTerms:true,idempotencyKey:crypto.randomUUID()}]}});
  assert.equal((await external.json()).success,true);
  await managerContext.addInitScript(()=>{if(window===window.top)localStorage.setItem('yerevanhub_lang','en');});
  await managerContext.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
  const managerPage=await managerContext.newPage();managerPage.on('pageerror',error=>errors.push(error.stack||error.message));
  await managerPage.goto(origin+'/en/#/manager');await managerPage.getByTestId('manager-dashboard').waitFor();
  await workspaceTab(managerPage,'bookings');
  await managerPage.locator('article').filter({has:managerPage.getByRole('heading',{name:finishGuest,exact:true})}).getByRole('button',{name:'Complete stay',exact:true}).click();
  assert.equal(await managerPage.getByTestId('workspace-property').inputValue(),receptionTarget.id);
  assert.equal(await managerPage.getByTestId('reception-panel').getByLabel('Reception & calendar',{exact:true}).inputValue(),receptionTarget.id);
  await managerPage.close();console.log('PASS manager finish action selects the booking property instead of the first assigned hostel');
  for(const language of ['fa','en','ru','hy']){
    const mobile=await browser.newContext({viewport:{width:390,height:844}});
    await mobile.addInitScript(lang=>{if(window===window.top)localStorage.setItem('yerevanhub_lang',lang);},language);
    await mobile.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
    const screen=await mobile.newPage();screen.on('pageerror',error=>errors.push(error.stack||error.message));await screen.goto(origin+'/');
    await screen.getByRole('heading',{level:1}).waitFor();assert.equal(await screen.locator('html').getAttribute('dir'),language==='fa'?'rtl':'ltr');
    assert.ok(await screen.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),`${language}: mobile overflow`);
    if(artifactDirectory&&language==='fa')await screen.screenshot({path:path.join(artifactDirectory,'home-fa-mobile.png'),fullPage:true});
    for(const [role,address,password] of [['admin','admin@yerevanhub.com','Admin@2026'],['manager','multi-host@example.test',multiHostPassword]]){
      await mobile.addCookies(role==='admin'?await context.cookies():managerCookies);
      await screen.goto(origin+`/#/${role}`);
      // A hash change reuses the previous session state after the test switches cookies.
      await screen.reload({ waitUntil: 'domcontentloaded' });
      await screen.getByTestId(`${role}-dashboard`).waitFor();
      assert.ok(await screen.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),`${language}: ${role} mobile overflow`);
      if(role==='manager'){
        await workspaceTab(screen,'operations');
        await screen.getByTestId('workspace-property').selectOption(publicHostels[1].id);
        assert.equal(await screen.getByTestId('operations-property').inputValue(),publicHostels[1].id);
        await screen.getByTestId('operations-property').selectOption(publicHostels[0].id);
        assert.equal(await screen.getByTestId('workspace-property').inputValue(),publicHostels[0].id);
        assert.ok(await screen.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),`${language}: operations mobile overflow`);
      }
      for(const tab of ['reception','finance','profile']){await workspaceTab(screen,tab);assert.ok(await screen.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),`${language}: ${role} ${tab} mobile overflow`);}
      if(artifactDirectory&&language==='fa')await screen.screenshot({path:path.join(artifactDirectory,`${role}-fa-mobile.png`),fullPage:true});
    }
    await mobile.close();
  }
  console.log('PASS mobile home, admin and manager workspaces and document direction in all four languages');
  const offlineContext=await browser.newContext();await offlineContext.addInitScript(()=>{if(window===window.top)localStorage.setItem('yerevanhub_lang','en');});await offlineContext.route('**/*',route=>{const url=route.request().url();return url.startsWith(origin)&&!url.includes('/api/app')?route.continue():route.abort();});const offlinePage=await offlineContext.newPage();offlinePage.on('pageerror',error=>errors.push(error.stack||error.message));await offlinePage.goto(origin+'/');await offlinePage.getByRole('alert').waitFor();await offlinePage.getByText('Please take me to Republic Square.',{exact:true}).waitFor();await offlineContext.close();console.log('PASS offline phrasebook remains usable when the reservation API cannot be reached');
  await managerContext.close();
  assert.deepEqual(errors,[]);
  if(process.env.BROWSER_DISABLE_HMR==='true'){assert.equal(await page.evaluate(()=>window.__socketAttempts),0);console.log('PASS hosted preview opens without WebSocket attempts');}
  console.log('PASS no uncaught browser errors');
  await context.close();await other.close();
} catch(error) {console.error("Browser body:",await activePage?.locator("body").innerText().catch(()=>"unavailable"));console.error(serverOutput.slice(-5000));throw error;} finally {
  if(browser)await browser.close();server.kill('SIGTERM');await rm(directory,{recursive:true,force:true});
}
