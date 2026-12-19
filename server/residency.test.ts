import assert from 'node:assert/strict';
import test from 'node:test';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, mkdir, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient } from '@libsql/client';
import { Database } from './database.js';
import { createApi } from './api.js';
import { createVerifiedBackup, verifyBackup } from './backup-files.js';
import { restoreSnapshot } from './backups.js';
import { residencyReady, migrateResidency } from './residency-schema.js';
import { runResidencyReminders } from './residency-operations.js';
import { maintainPrivateDocuments,purgePrivateDocumentFiles } from './residency-documents.js';
import { activeDate, residencyNotice } from './residency-storage.js';
import { servicesForPage } from './service-pages.js';
import { publicPage, sitemap } from './public-pages.js';
import { residencyFlagDefaults } from '../src/types/residency.js';

const localized=(value:string)=>({fa:value,en:value,ru:value,hy:value});
function serviceFixture(){
  return {slug:'synthetic-consultation',status:'published',category:localized('Synthetic consultation'),
    title:localized('Synthetic residency service'),description:localized('Synthetic residency service'),details:localized('Example'),
    eligibility:localized(''),process:localized(''),faq:localized(''),terms:localized(''),duration:localized(''),extraCosts:localized(''),
    cover:'',featured:true,priority:1,priceMode:'quote',fee:null,governmentEstimate:null,consultation:true,
    sources:[{url:'https://migration.mia.gov.am/',authority:'Migration and Citizenship Service',reference:'TEST',effectiveDate:'2020-01-01',
      verifiedOn:activeDate(),nextReview:'2099-01-01',conditions:localized(''),summary:localized('Synthetic source metadata')}],
    checklist:[{key:'synthetic-pdf',title:localized('Synthetic evidence'),instructions:localized('Dummy fixtures only'),required:true}],
  };
}

test('Residency session, catalog, case isolation, workflow, records, reminders and verified document recovery',async(t)=>{
  const dir=await mkdtemp(join(tmpdir(),'yh-residency-')), original={...process.env};
  const privateRoot=join(dir,'private'),backupKey=randomBytes(32).toString('base64');
  await mkdir(privateRoot,{mode:0o700});
  Object.assign(process.env,{APP_ENV:'testing',NODE_ENV:'test',HTTP_TEST_MODE:'true',RESIDENCY_CASES_READY:'true',
    RESIDENCY_DOCUMENTS_READY:'true',MEDIA_DIRECTORY:join(dir,'media'),RESIDENCY_PRIVATE_DIR:privateRoot,
    RESIDENCY_DOCUMENT_KEY:randomBytes(32).toString('hex'),RESIDENCY_CLAMSCAN:'/bin/false',
  });
  const db=new Database({url:'file:'+join(dir,'database.db'),adminEmail:'admin-residency@example.test',adminPassword:'SyntheticAdministrator123'});
  const app=createApi(db), server=app.listen(0,'127.0.0.1');
  t.after(async()=>{
    server.closeAllConnections();
    await new Promise<void>(resolve=>server.close(()=>resolve()));
    await db.close();
    for(const name of Object.keys(process.env)) if(!(name in original)) delete process.env[name];
    Object.assign(process.env,original);
    await rm(dir,{recursive:true,force:true});
  });
  await once(server,'listening');await db.waitUntilReady();
  const origin='http://127.0.0.1:'+(server.address() as {port:number}).port;
  function client(){
    let cookie='';
    const request=async(path:string,method='GET',input?:unknown,expected=200,overrides:Record<string,string>={})=>{
      const headers={'X-Requested-With':'YerevanHub',cookie,origin,...overrides};
      const body=input instanceof Uint8Array?new Blob([Uint8Array.from(input)]):input===undefined?undefined:JSON.stringify(input);
      const response=await fetch(origin+path,{method,headers:body&&!('Content-Type' in headers)?{...headers,'Content-Type':'application/json'}:headers,body});
      const updated=response.headers.get('set-cookie');if(updated)cookie=updated.split(';')[0];
      const data=response.headers.get('content-type')?.includes('application/json')?await response.json():Buffer.from(await response.arrayBuffer());
      assert.equal(response.status,expected,`${method} ${path}: ${JSON.stringify(data)}`);
      return {data,headers:response.headers};
    };
    const action=async(action:string,args:unknown[])=>{
      const {data}=await request('/api/app','POST',{action,args});
      assert.equal(data.success,true,JSON.stringify(data));
      return data;
    };
    return {request,action};
  }
  const admin=client(), alice=client(), bob=client(), staff=client(), another=client(), guest=client();
  await admin.action('login',['admin-residency@example.test','SyntheticAdministrator123']);
  await guest.request('/api/residency/services','GET',undefined,404);
  for (const lang of ['fa','en','ru','hy']) {
    const landing='/'+lang+'/residency';
    const before=await db.publicSeoState();
    assert.equal(publicPage(await servicesForPage(db,before,landing),landing,'https://example.test').status,200);
    const detail=landing+'/synthetic-consultation';
    assert.equal(publicPage(await servicesForPage(db,before,detail),detail,'https://example.test').status,404);
  }
  await guest.request('/api/admin/residency/settings','GET',undefined,401);
  const settings=(await admin.request('/api/admin/residency/settings')).data;
  assert.deepEqual(settings.flags,residencyFlagDefaults);
  const flags={...residencyFlagDefaults,publicPages:true,applications:true,specialists:true,documents:false,scheduling:true,finance:true};
  await admin.request('/api/admin/residency/settings','PUT',{flags,version:settings.version,confirmed:true,reason:'Synthetic settings'},403,{origin:'https://other.invalid'});
  await admin.request('/api/admin/residency/settings','PUT',{flags,version:settings.version,confirmed:true,reason:'Synthetic settings'});
  const service=serviceFixture();
  await admin.request('/api/admin/residency/services','PUT',{...service,sources:[]},409);
  const {id:serviceId}=(await admin.request('/api/admin/residency/services','PUT',service)).data;
  assert.equal((await guest.request('/api/residency/services')).data[0].id,serviceId);
  const publicState=await db.publicSeoState(), slug='/residency/'+service.slug;
  for(const lang of ['fa','en','ru','hy']){
    const path='/'+lang+slug,state=await servicesForPage(db,publicState,path);
    assert.equal(publicPage(state,path,'https://example.test').status,200);
    assert.match(publicPage(state,path,'https://example.test').head,new RegExp('/'+lang+slug));
  }
  assert.match(sitemap(await servicesForPage(db,publicState,'/sitemap.xml'),'https://example.test'),/\/hy\/residency\/synthetic-consultation/);
  assert.equal((await guest.request('/api/residency/assessment','POST',{purpose:'Synthetic consultation',language:'en'})).data.length,1);
  const options=[{key:'yes',label:localized('Yes')},{key:'no',label:localized('No')}];
  const valid={fields:[{key:'in-armenia',label:localized('In Armenia'),options,required:true,visibleWhen:null},
    {key:'meeting',label:localized('In-person meeting'),options,required:true,visibleWhen:{field:'in-armenia',option:'yes'}}],
    suggestions:[{field:'meeting',option:'yes',service:service.slug}]};
  await admin.request('/api/admin/residency/assessment','PUT',{version:1,reason:'Synthetic assessment',config:valid});
  await guest.request('/api/residency/assessment','POST',{purpose:'Other',language:'en',answers:{'in-armenia':'yes'}},400);
  assert.equal((await guest.request('/api/residency/assessment','POST',{purpose:'Other',language:'en',
    answers:{'in-armenia':'yes',meeting:'yes'}})).data.length,1);
  assert.equal((await guest.request('/api/residency/assessment','POST',{purpose:'Other',language:'en',
    answers:{'in-armenia':'no',meeting:'yes'}})).data.length,0);
  const people=[[alice,'a'],[bob,'b'],[staff,'staff'],[another,'staff2']] as const;
  for(const [account,name] of people)
    await account.action('registerTraveler',['Synthetic '+name,name+'@residency.example.test',null,'SyntheticPassword123']);
  const application={serviceId,requestId:randomUUID(),language:'en',consultation:'online',circumstances:'Private synthetic case text'};
  await alice.request('/api/residency/applications','POST',application,403);
  await db.client.execute({sql:"UPDATE users SET email_verified_at=? WHERE email LIKE '%@residency.example.test'",args:[new Date().toISOString()]});
  const staffIds=(await db.client.execute("SELECT id,email FROM users WHERE email IN ('staff@residency.example.test','staff2@residency.example.test')")).rows;
  for(const row of staffIds)
    await admin.request('/api/admin/residency/specialists','PUT',{userId:row.id,active:true,languages:['en'],specialization:'Synthetic',
      qualifications:'Synthetic',limit:8,confirmed:true,reason:'Synthetic permission'});
  const staffId=String(staffIds.find(row=>row.email==='staff@residency.example.test')!.id);
  const otherId=String(staffIds.find(row=>row.email==='staff2@residency.example.test')!.id);
  const twins=await Promise.all([alice.request('/api/residency/applications','POST',application),alice.request('/api/residency/applications','POST',application)]);
  const draft=twins[0].data;assert.equal(draft.id,twins[1].data.id);
  const privateUrl='/api/residency/cases/'+draft.id, staffUrl='/api/residency/specialist/cases/'+draft.id, adminUrl='/api/admin/residency/cases/'+draft.id;
  await bob.request(privateUrl,'GET',undefined,404);
  await admin.request(adminUrl,'GET',undefined,404);
  await guest.request('/api/residency/cases/'+draft.reference,'GET',undefined,400);
  await db.client.execute('DROP TABLE residency_application_intake');
  assert.equal(await residencyReady(db.client),false);
  await migrateResidency(db.client);
  assert.equal(await residencyReady(db.client),true);
  assert.equal((await alice.request(privateUrl)).data.intake,undefined);
  const submit=(version:number,expected=200)=>alice.request(privateUrl+'/submit','POST',{version,notice:residencyNotice,accepted:true},expected);
  assert.equal((await submit(1,400)).data.code,'intakeIncomplete');
  const intake={fullName:'Synthetic Intake A',nationality:'Synthetic nationality',currentCountry:'Armenia',permitStatus:'unsurePermit',
    deadline:'2099-05-10',contactPhone:'+1 202 555 0100'};
  const edit={version:1,circumstances:'Edited private synthetic details',language:'en',consultation:'phone'};
  await bob.request(privateUrl+'/draft','PUT',{...edit,intake},404);
  await alice.request(privateUrl+'/draft','PUT',{...edit,intake:{...intake,passportNumber:'SYNTHETIC'}},400);
  await alice.request(privateUrl+'/draft','PUT',{...edit,intake:{...intake,deadline:'2099-02-31'}},400);
  await alice.request(privateUrl+'/draft','PUT',{...edit,intake:{...intake,contactPhone:'not a phone number'}},400);
  await alice.request(privateUrl+'/draft','PUT',{...edit,intake:{nationality:intake.nationality}});
  assert.deepEqual((await alice.request(privateUrl)).data.intake,{nationality:intake.nationality});
  assert.equal((await submit(2,400)).data.code,'intakeIncomplete');
  await alice.request(privateUrl+'/draft','PUT',{...edit,version:2,intake:{...intake,contactPhone:undefined}});
  assert.equal((await submit(3,400)).data.code,'intakeIncomplete');
  await alice.request(privateUrl+'/draft','PUT',{...edit,version:3,intake});
  await alice.request(privateUrl+'/draft','PUT',{version:1,circumstances:'Stale',language:'en',consultation:'online'},409);
  await admin.request('/api/admin/residency/services','PUT',{...service,id:serviceId,version:1,checklist:[]});
  assert.equal((await submit(4)).data.reference,draft.reference);
  assert.equal((await submit(4)).data.reference,draft.reference);
  const {data:published,headers}=await alice.request(privateUrl);
  assert.deepEqual(published.intake,intake);
  assert.equal(headers.get('cache-control'),'no-store');
  assert.deepEqual((await admin.request(adminUrl)).data.intake,intake);
  assert.ok((await alice.request('/api/residency/cases')).data.every((row:Record<string,unknown>)=>!('intake' in row)));
  assert.equal(published.requirements.length,1);
  assert.equal((await db.client.execute("SELECT count(*) AS n FROM residency_cases")).rows[0].n,1);
  assert.ok(!JSON.stringify((await guest.request('/api/app')).data).includes('Edited private synthetic details'));
  assert.ok(!JSON.stringify((await guest.request('/api/residency/services')).data).includes(draft.reference));
  assert.ok(!JSON.stringify((await guest.request('/api/app')).data).includes(intake.fullName));
  await staff.request(staffUrl,'GET',undefined,404);
  await admin.request(adminUrl+'/assignment','POST',{userId:staffId,version:published.version,reason:'Synthetic assignment',confirmed:true});
  await another.request(staffUrl,'GET',undefined,404);
  const staffCase=(await staff.request(staffUrl)).data;
  assert.deepEqual(staffCase.intake,intake);
  await staff.request(staffUrl+'/status','POST',{status:'outcome',version:staffCase.version},409);
  await staff.request(staffUrl+'/status','POST',{status:'review',version:staffCase.version});
  await staff.request(staffUrl+'/messages','POST',{body:'Synthetic internal note',audience:'staff'});
  await staff.request(staffUrl+'/messages','POST',{body:'Synthetic applicant message',audience:'applicant'});
  const visibleMessages=(await alice.request(privateUrl+'/messages')).data;
  assert.deepEqual(visibleMessages.map((row:{body:string})=>row.body),['Synthetic applicant message']);
  const unread=(await alice.request('/api/residency/cases/overview')).data;
  assert.equal(unread.unreadMessages,1);
  await bob.request(privateUrl+'/messages/read','POST',{ids:[visibleMessages[0].id]},404);
  await alice.request(privateUrl+'/messages/read','POST',{ids:[visibleMessages[0].id]});
  assert.equal((await alice.request('/api/residency/cases/overview')).data.unreadMessages,0);
  await bob.request(privateUrl+'/messages','POST',{body:'Other account',audience:'applicant'},404);
  const date=new Date(Date.now()+2*86400000).toISOString();
  await staff.request('/api/residency/specialist/availability','POST',{startsAt:date,endsAt:new Date(Date.parse(date)+3600000).toISOString()});
  await staff.request(staffUrl+'/appointments','POST',{startsAt:date,minutes:30,method:'online',instructions:'Synthetic meeting'});
  await staff.request(staffUrl+'/appointments','POST',{startsAt:date,minutes:30,method:'online',instructions:'Conflict'},409);
  let current=(await admin.request(adminUrl)).data;
  const quote=(await admin.request(adminUrl+'/quotations','POST',{version:current.version,validUntil:'2099-01-01',
    items:[{category:'government',amount:200,description:'Synthetic estimate'},{category:'professional',amount:900,description:'Synthetic fees'}]})).data;
  await alice.request(privateUrl+'/quotations/'+quote.id,'POST',{accept:true});
  const paymentUrl=adminUrl+'/quotations/'+quote.id+'/payments';
  await admin.request(paymentUrl,'POST',{kind:'payment',amount:901,reference:'test-too-much'},409);
  await admin.request(paymentUrl,'POST',{kind:'payment',amount:300,reference:'test-partial-payment'});
  await admin.request(paymentUrl,'POST',{kind:'payment',amount:300,reference:'test-partial-payment'});
  current=(await admin.request(adminUrl)).data;
  assert.equal(current.quotations[0].government_estimate,200);
  assert.equal(current.payments.length,1);
  assert.equal(current.external_status,'unrecorded');
  assert.equal(current.financial_status,'partial');
  await staff.request(staffUrl+'/status','POST',{status:'documents',version:current.version});
  current=(await admin.request(adminUrl)).data;
  const requirement=String(current.requirements[0].id), upload=privateUrl+'/requirements/'+requirement+'/upload';
  const dummy=Buffer.from('%PDF-1.4\n% Synthetic dummy, contains no identity data\n%%EOF\n');
  const pdf={'Content-Type':'application/pdf'};
  await alice.request(upload,'POST',dummy,404,pdf);
  await admin.request('/api/admin/residency/settings','PUT',{flags:{...flags,documents:true},version:2,confirmed:true,reason:'Test only'});
  await bob.request(upload,'POST',dummy,404,pdf);
  await alice.request(upload,'POST',Buffer.from('not a PDF'),415,pdf);
  await alice.request(upload,'POST',dummy,422,pdf);
  assert.deepEqual(await readdir(privateRoot),[]);
  // Replace the blocked scanner solely in this isolated test so storage is verified independently.
  process.env.RESIDENCY_CLAMSCAN='/bin/true';
  const evidence=(await alice.request(upload,'POST',dummy,201,pdf)).data.id;
  const download=staffUrl+'/documents/'+evidence+'/download';
  const read=await staff.request(download);
  assert.ok(read.headers.get('content-disposition')?.startsWith('attachment;'));
  assert.equal(read.headers.get('cache-control'),'no-store');
  assert.deepEqual(read.data,dummy);
  const storageKey=(await readdir(privateRoot))[0];
  assert.notDeepEqual(await readFile(join(privateRoot,storageKey)),dummy);
  await admin.request(adminUrl+'/assignment','POST',{userId:otherId,version:current.version,reason:'Synthetic transfer',confirmed:true});
  await staff.request(staffUrl,'GET',undefined,404);
  await staff.request(download,'GET',undefined,404);
  await staff.request(staffUrl+'/messages','POST',{body:'Former specialist',audience:'staff'},404);
  await another.request(staffUrl+'/documents/'+evidence+'/review','POST',{status:'accepted',reason:''});
  for(const stage of ['document_review','preparation','ready']){
    const latest=(await another.request(staffUrl)).data;
    await another.request(staffUrl+'/status','POST',{status:stage,version:latest.version});
  }
  const external=(await admin.request(adminUrl)).data;
  const event={document:evidence,occurredAt:new Date().toISOString(),reason:'Synthetic verified event',confirmed:true};
  await admin.request(adminUrl+'/external','POST',{...event,status:'approved',version:external.version},409);
  await admin.request(adminUrl+'/external','POST',{...event,status:'submitted',version:external.version});
  await admin.request(adminUrl+'/external','POST',{...event,status:'approved',version:external.version+1});
  const official=(await alice.request(privateUrl)).data;
  assert.equal(official.status,'outcome');
  assert.equal(official.external_status,'approved');
  assert.equal(official.financial_status,'partial');
  await admin.request('/api/admin/residency/specialists','PUT',{userId:otherId,active:false,languages:['en'],specialization:'',
    qualifications:'',limit:8,confirmed:true,reason:'Synthetic suspension'});
  await another.request(staffUrl,'GET',undefined,401);
  await alice.request('/api/residency/privacy','POST',{kind:'access'});
  await alice.request('/api/residency/reminders','POST',{expiry:new Date(Date.now()+7*86400000).toISOString().slice(0,10),optIn:true});
  await db.sqlTransaction(runResidencyReminders);
  const count=await db.sqlTransaction(runResidencyReminders);
  assert.equal(count,0);
  await assert.rejects(db.client.execute("DELETE FROM residency_audit WHERE sequence=1"),/immutable/);
  await migrateResidency(db.client);
  assert.equal(await residencyReady(db.client),true);
  const backup=await createVerifiedBackup(db.client,join(dir,'backups'),backupKey);
  const restored=createClient({url:'file:'+join(dir,'restore.db')});
  try {
    const snapshot=(await verifyBackup(backup.file,backupKey)).snapshot;
    await restoreSnapshot(restored,snapshot,join(dir,'restored-media'),undefined,join(dir,'restored-private'));
    assert.deepEqual(await readFile(join(dir,'restored-private',storageKey)),await readFile(join(privateRoot,storageKey)));
    assert.equal((await restored.execute('SELECT count(*) AS n FROM residency_cases')).rows[0].n,1);
    assert.deepEqual(JSON.parse(String((await restored.execute('SELECT payload FROM residency_application_intake')).rows[0].payload)),intake);
    await assert.rejects(restored.execute("UPDATE residency_audit SET detail='changed' WHERE sequence=1"),/immutable/);
  } finally {restored.close();}
  process.env.RESIDENCY_DOCUMENT_RETENTION_DAYS='30';
  const archivedTime=new Date(Date.now()-60*86400000).toISOString();
  await db.client.batch([
    {sql:"UPDATE residency_cases SET status='archived' WHERE id=?",args:[draft.id]},
    {sql:"INSERT INTO residency_audit(case_id,kind,target,detail,created_at) VALUES(?,'status','completed:archived','',?)",args:[draft.id,archivedTime]},
  ],'write');
  assert.equal(await db.sqlTransaction(tx=>maintainPrivateDocuments(tx,Date.now())),1);
  await alice.request(privateUrl+'/documents/'+evidence+'/download','GET',undefined,404);
  assert.equal(await purgePrivateDocumentFiles(db,Date.now()+2*86400000),1);
  assert.deepEqual(await readdir(privateRoot),[]);

});
