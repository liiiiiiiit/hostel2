import assert from 'node:assert/strict';
import {mkdtemp,rm,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {createServer} from 'node:net';
import {spawn} from 'node:child_process';
import {chromium,webkit} from 'playwright-core';
import {Database} from '../server/database.ts';
import {seedResidencyFixture} from './residency-fixture.ts';

const dir=await mkdtemp(join(tmpdir(),'yh-residency-browser-'));
const listener=createServer().listen(0,'127.0.0.1');
await once(listener,'listening');
const testPort=listener.address().port;
await new Promise(resolve=>listener.close(resolve));
const env={...process.env,APP_ENV:'testing',NODE_ENV:'test',DATABASE_URL:'file:'+join(dir,'test.db'),
  MEDIA_DIRECTORY:join(dir,'media'),HTTP_TEST_MODE:'true',RESIDENCY_CASES_READY:'true',RESIDENCY_DOCUMENTS_READY:'false',
  DEMO_MODE:'false',SERVE_BUILT_CLIENT:'true',HOST:'127.0.0.1',PORT:String(testPort),RESEND_API_KEY:'',TELEGRAM_BOT_TOKEN:''};
Object.assign(process.env,env);
const password='SyntheticResidencyBrowser123';
const db=new Database({demo:false});
let fixture;
try{await db.waitUntilReady();fixture=await seedResidencyFixture(db,password);}finally{await db.close();}
assert.equal(fixture.appointments,50);assert.equal(fixture.messages,100);
const server=spawn(process.execPath,['--import','tsx','server/dev.ts'],{env,stdio:['ignore','pipe','pipe']});
let port, output='';
server.stdout.on('data',chunk=>{output+=chunk;port=output.match(/server ready on port (\d+)/)?.[1];});
server.stderr.on('data',chunk=>{output+=chunk;});
let browser;
try{
  for(let attempt=0;attempt<100&&!port;attempt++){if(server.exitCode!==null)throw Error(output);await new Promise(resolve=>setTimeout(resolve,100));}
  assert(port&&port!=='0','Test server did not publish its port.');
  const origin='http://127.0.0.1:'+port;
  browser=process.env.RESIDENCY_BROWSER_ENGINE==='webkit'?await webkit.launch({headless:true}):await chromium.launch({
    executablePath:process.env.BROWSER_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage'],
  });
  const context=await browser.newContext();await context.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
  const page=await context.newPage(),artifacts=process.env.BROWSER_ARTIFACTS_DIR;
  if(artifacts)await mkdir(artifacts,{recursive:true});
  for(const lang of ['fa','en','ru','hy']){
    const response=await page.goto(origin+'/'+lang+'/residency');assert.equal(response.status(),200);
    await page.locator('h1').waitFor();
    await page.getByRole('heading',{level:3}).first().waitFor();
    assert.equal(await page.locator('html').getAttribute('dir'),lang==='fa'?'rtl':'ltr');
    for(const width of [320,360,390,430,640,768,820,1024,1366,1920]){
      await page.setViewportSize({width,height:900});
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),lang+' horizontal overflow at '+width);
    }
    await page.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});
    await page.setViewportSize({width:390,height:880});
    await page.waitForFunction(()=>document.documentElement.classList.contains('dark'));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    const apply=page.locator('.residency-hero').getByRole('button').first();
    await apply.focus();assert(await apply.evaluate(button=>button===document.activeElement));
    await page.emulateMedia({colorScheme:'light',reducedMotion:'no-preference'});
    await page.goto(origin+'/'+lang+'/residency/synthetic-residency-1');
    await page.locator('h1').waitFor();
    await page.locator('button').filter({hasText:/Request assistance|درخواست کمک|Запросить помощь|Հայցել աջակցություն/}).waitFor();
  }
  await page.goto(origin+'/fa/residency');
  await page.setViewportSize({width:390,height:880});
  await page.getByRole('heading',{level:3}).first().waitFor();
  if(artifacts)await page.screenshot({path:join(artifacts,'residency-public-fa.png'),fullPage:false});
  const login=async(identity)=>{
    const result=await context.request.post(origin+'/api/app',{headers:{'X-Requested-With':'YerevanHub'},
      data:{action:'login',args:[identity,password]}});
    assert.equal((await result.json()).success,true);
  };
  await login('applicant1@residency.example.test');
  await page.goto(origin+'/en/residency/synthetic-residency-1');
  await page.getByRole('button',{name:'Request assistance'}).click();
  await page.getByRole('button',{name:'Continue',exact:true}).click();
  await page.getByLabel('Full name').fill('Synthetic Intake Browser');
  await page.getByLabel('Nationality').fill('Synthetic nationality');
  await page.getByLabel('Current country of residence').fill('Armenia');
  await page.getByLabel('Armenian residence permit status').selectOption('unsurePermit');
  await page.getByLabel('Relevant deadline (optional)').fill('2099-05-10');
  await page.getByLabel('Briefly describe your request').fill('Synthetic browser request');
  await page.getByLabel('Consultation method').selectOption('phone');
  await page.getByLabel('Phone number for a phone consultation').fill('+1 202 555 0100');
  await page.getByRole('button',{name:'Continue',exact:true}).click();
  await page.getByText('Synthetic Intake Browser',{exact:true}).waitFor();
  await page.getByText('+1 202 555 0100',{exact:true}).waitFor();
  await page.getByRole('checkbox',{name:/I have read/}).check();
  await page.getByRole('button',{name:'Submit request'}).click();
  await page.getByText(/RES-\d{4}-[A-F0-9]+/).waitFor();
  if(artifacts)await page.screenshot({path:join(artifacts,'residency-applicant-confirmation.png')});
  await login('specialist1@residency.example.test');
  await page.goto(origin+'/#/residency-specialist');
  await page.reload();
  await page.getByRole('heading',{name:'Residency specialist workspace'}).waitFor();
  await page.getByRole('button',{name:'Details',exact:true}).first().click();
  await page.getByRole('button',{name:'Documents and checklist',exact:true}).waitFor();
  await login('admin1@residency.example.test');
  await page.setViewportSize({width:1366,height:920});
  await page.goto(origin+'/#/admin');
  await page.reload();
  await page.getByRole('button',{name:'Residency management',exact:true}).click();
  await page.getByRole('button',{name:'Service catalog',exact:true}).click();
  await page.getByRole('heading',{name:'Service catalog',exact:true}).waitFor();
  if(artifacts)await page.screenshot({path:join(artifacts,'residency-admin-catalog.png')});
  await page.getByRole('button',{name:'Edit',exact:true}).first().click();
  await page.getByLabel('Featured',{exact:true}).uncheck();
  await page.getByRole('button',{name:'Save',exact:true}).click();
  await page.getByText('Published · v2',{exact:true}).waitFor();
  console.log('Residency browser passed on '+browser.version()+' with four languages, ten widths, applicant submission, specialist and admin.');
}finally{
  await browser?.close();
  if(server.exitCode===null){server.kill('SIGTERM');await once(server,'exit');}
  await rm(dir,{recursive:true,force:true});
}
