// Real browser verification against a disposable, loopback-only development database.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createServer} from 'node:net';
import {chromium,firefox,webkit} from 'playwright-core';
import {adminRedesignText} from '../src/i18n/adminRedesign.ts';
import {centralText} from '../src/i18n/centralAdmin.ts';

const name=process.env.QA25_ENGINE||'chromium',engine={chromium,firefox,webkit}[name];
assert(engine,'Unsupported browser engine');
const dir=await mkdtemp(path.join(tmpdir(),'yh-qa25-')),artifacts=path.resolve(process.env.BROWSER_ARTIFACTS_DIR||'test-artifacts/task-25');await mkdir(artifacts,{recursive:true});
const socket=createServer();await new Promise(r=>socket.listen(0,'127.0.0.1',r));const port=socket.address().port;await new Promise(r=>socket.close(r));const origin=`http://127.0.0.1:${port}`;
const server=spawn(process.execPath,['--import','tsx','server/dev.ts'],{stdio:['ignore','pipe','pipe'],env:{PATH:process.env.PATH,LANG:'C.UTF-8',NODE_ENV:'development',APP_ENV:'development',HOST:'127.0.0.1',PORT:String(port),APP_URL:origin,DATABASE_URL:`file:${dir}/test.db`,MEDIA_STORAGE:'local',MEDIA_DIRECTORY:dir+'/uploads',DEMO_MODE:'true',NOTIFICATION_DELIVERY:'disabled',SERVE_BUILT_CLIENT:'true',DISABLE_HMR:'true'}});
let output='',browser;server.stdout.on('data',c=>output+=c);server.stderr.on('data',c=>output+=c);const errors=[];
const fits=async(p,label)=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${name} ${label}: overflow`);
async function go(p,id){const tab=p.getByTestId('workspace-tab-'+id);if(!await tab.isVisible())await p.locator('.admin-mobile-trigger').click();await tab.click();}
try{
 for(let i=0;!output.includes('server ready');i++){if(i>=300||server.exitCode!==null)throw Error('Disposable server unavailable');await new Promise(r=>setTimeout(r,100));}
 browser=await engine.launch(name==='chromium'?{headless:true,executablePath:process.env.BROWSER_PATH||'/usr/bin/google-chrome',args:['--no-sandbox']}:{headless:true});
 let checks=0;
 for(const lang of ['fa','en','ru','hy'])for(const theme of ['light','dark']){
  const t=centralText[lang],c=adminRedesignText[lang],context=await browser.newContext({viewport:{width:1366,height:960},reducedMotion:'reduce',hasTouch:true});
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await context.addInitScript(({lang,theme,origin})=>{if(location.origin===origin){localStorage.setItem('yerevanhub_lang',lang);localStorage.setItem('yerevanhub_theme',theme);}}, {lang,theme,origin});
  const response=await context.request.post(origin+'/api/app',{headers:{'X-Requested-With':'YerevanHub'},data:{action:'login',args:['admin@yerevanhub.com','Admin@2026']}});assert.equal((await response.json()).success,true);
  const p=await context.newPage();p.setDefaultTimeout(20000);p.on('pageerror',e=>errors.push(e.message));
  await p.goto(origin+'/'+lang+'/#/admin');await p.getByTestId('count-users').waitFor();await p.locator('#site-preloader').waitFor({state:'detached'});
  assert.equal(await p.locator('html').getAttribute('dir'),lang==='fa'?'rtl':'ltr');assert.equal(await p.locator('html').evaluate(h=>h.classList.contains('dark')),theme==='dark');
  assert(await p.getByText(c.environment+': '+c.development,{exact:true}).isVisible());
  const collapse=p.getByTestId('admin-collapse');await collapse.click();assert.equal(await collapse.getAttribute('aria-pressed'),'true');await fits(p,'compact');assert(await p.locator('.admin-logout').isVisible());
  if(lang==='en'&&theme==='light')await p.screenshot({path:path.join(artifacts,`${name}-en-compact.png`)});
  await p.reload();await p.getByTestId('count-users').waitFor();assert.equal(await collapse.getAttribute('aria-pressed'),'true');await collapse.click();
  const group=p.locator('.admin-group-toggle').filter({hasText:c.services});await group.click();assert.equal(await group.getAttribute('aria-expanded'),'false');await p.reload();await p.getByTestId('count-users').waitFor();assert.equal(await group.getAttribute('aria-expanded'),'false');await group.click();
  const search=p.getByLabel(t.navSearch,{exact:true});await search.fill(t.health);assert.equal(await p.locator('.dashboard-nav-item').count(),1);await go(p,'health');await p.getByTestId('central-health').getByText(t.connected,{exact:true}).waitFor();
  await go(p,'records-users');const records=p.getByTestId('central-records');await records.getByRole('table').waitFor();assert(await records.getByRole('columnheader').count()>=3);
  const pageSize=records.getByLabel(c.rowsPerPage,{exact:true});const loaded=p.waitForResponse(r=>r.url().includes('/api/admin/central/records?')&&new URL(r.url()).searchParams.get('pageSize')==='10');await pageSize.selectOption('10');assert.equal((await(await loaded).json()).pageSize,10);await records.getByRole('table').waitFor();
  await records.getByLabel(t.search,{exact:true}).fill('QA25 no matching synthetic record');await records.getByText(c.noData,{exact:true}).waitFor();await records.getByRole('button',{name:c.reset,exact:true}).click();await records.getByRole('table').waitFor();
  for(const width of [320,360,375,390,430,640,768,820,1024,1280,1366,1440,1920]){await p.setViewportSize({width,height:width===1024?768:width===820?1180:960});await fits(p,`${lang} ${theme} records ${width}`);checks++;}
  if(lang==='en'&&theme==='light'){await p.setViewportSize({width:1366,height:960});await p.screenshot({path:path.join(artifacts,`${name}-en-records.png`)});}
  await p.setViewportSize({width:375,height:812});await p.locator('.admin-mobile-trigger').click();const drawer=p.getByRole('dialog');await drawer.waitFor();assert(await drawer.evaluate(d=>d.contains(document.activeElement)));for(let i=0;i<5;i++){await p.keyboard.press('Tab');assert(await drawer.evaluate(d=>d.contains(document.activeElement)));}await fits(p,'drawer');if(lang==='fa'&&theme==='dark')await p.screenshot({path:path.join(artifacts,`${name}-fa-drawer.png`)});await p.keyboard.press('Escape');await drawer.waitFor({state:'hidden'});assert(await p.locator('.admin-mobile-trigger').evaluate(b=>document.activeElement===b));
  await go(p,'overview');await p.getByTestId('count-users').waitFor();for(const width of [320,360,375,390,430,640,768,820,1024,1280,1366,1440,1920]){await p.setViewportSize({width,height:width===1024?768:width===820?1180:960});await fits(p,`${lang} ${theme} overview ${width}`);checks++;if([390,820,1366].includes(width))await p.screenshot({path:path.join(artifacts,`${name}-${lang}-${theme}-${width}-overview.png`)});}
  await context.close();
 }
 assert.deepEqual(errors,[]);console.log(`PASS QA25 ${name}: ${checks} viewport/locale/theme checks; navigation search, group and compact preference persistence, real server page size, filter reset, semantic table, drawer keyboard/Escape/focus, environment and no uncaught errors.`);
}finally{if(browser)await browser.close();if(server.exitCode===null){server.kill('SIGTERM');await new Promise(r=>server.once('exit',r));}await rm(dir,{recursive:true,force:true});}
