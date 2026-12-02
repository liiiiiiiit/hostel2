// Isolated public UI fixture; no real translation provider or external network calls.
import {chromium,firefox} from 'playwright-core';
import {spawn} from 'node:child_process';
import {mkdtemp,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createServer} from 'node:net';
import assert from 'node:assert/strict';
import {UI_TRANSLATIONS} from '../src/i18n/translations.ts';
import {getLanguageName} from '../src/services/translator.ts';
import {utilityText} from '../src/i18n/loading.ts';

const name=process.env.QA22_ENGINE==='firefox'?'firefox':'chromium',engine=name==='firefox'?firefox:chromium,dir=await mkdtemp(path.join(tmpdir(),'yh-frontend-qa22-'));
const artifacts=path.resolve(process.env.BROWSER_ARTIFACTS_DIR||'test-artifacts/task-22');await mkdir(artifacts,{recursive:true});
const socket=createServer();await new Promise(r=>socket.listen(0,'127.0.0.1',r));const port=socket.address().port;await new Promise(r=>socket.close(r));const origin=`http://127.0.0.1:${port}`;
const server=spawn(process.execPath,['--import','tsx','server/dev.ts'],{stdio:['ignore','pipe','pipe'],env:{PATH:process.env.PATH,LANG:'C.UTF-8',NODE_ENV:'development',APP_ENV:'development',HOST:'127.0.0.1',PORT:String(port),APP_URL:origin,DATABASE_URL:`file:${dir}/test.db`,MEDIA_STORAGE:'local',MEDIA_DIRECTORY:dir+'/uploads',DEMO_MODE:'true',NOTIFICATION_DELIVERY:'disabled',SERVE_BUILT_CLIENT:'true',DISABLE_HMR:'true'}});
let output='',browser;server.stdout.on('data',c=>output+=c);server.stderr.on('data',c=>output+=c);const errors=[];
async function waitStart(){for(let i=0;i<300;i++){if(output.includes('server ready'))return;if(server.exitCode!==null)throw Error('Server exited');await new Promise(r=>setTimeout(r,100));}throw Error('Server startup timeout');}
async function fits(page){assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'document horizontal overflow');}
async function contrast(locator){return locator.evaluate(element=>{const canvas=document.createElement('canvas');canvas.width=canvas.height=1;const ctx=canvas.getContext('2d');const rgb=color=>{ctx.clearRect(0,0,1,1);ctx.fillStyle=color;ctx.fillRect(0,0,1,1);return [...ctx.getImageData(0,0,1,1).data]};const lum=c=>c.slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);let bg=[255,255,255,255];for(let p=element;p;p=p.parentElement){const c=rgb(getComputedStyle(p).backgroundColor);if(c[3]===255){bg=c;break;}}const a=lum(rgb(getComputedStyle(element).color)),b=lum(bg);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);});}
try{
 await waitStart();browser=await engine.launch(name==='chromium'?{headless:true,executablePath:process.env.BROWSER_PATH||'/usr/bin/google-chrome',args:['--no-sandbox']}:{headless:true});
 const words={fa:'سلام',en:'Hello',ru:'Здравствуйте',hy:'Բարև ձեզ'};let checks=0;
 for(const lang of ['fa','en','ru','hy']){
  const t=UI_TRANSLATIONS[lang],context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});let failure=false;
  await context.addInitScript(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.__qa22Copied=text;}}});const original=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='yh_saved')throw new Error('synthetic browser storage unavailable');return original.call(this,key,value);};});
  await context.route('**/*',async r=>{const url=r.request().url();if(!url.startsWith(origin))return r.abort();if(url===origin+'/api/app'&&r.request().method()==='POST'&&r.request().postDataJSON()?.action==='translateText'){if(failure)return r.abort();return r.fulfill({json:{success:true,translation:{text:'LongSynthetic'.repeat(150),sourceLang:'en',targetLang:'hy',isAiGenerated:true}}});}return r.continue();});
  const p=await context.newPage();p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(e.message));
  await p.goto(origin+'/'+lang+'/translator/');await p.getByRole('heading',{name:t.translatorPageTitle,exact:true}).waitFor();await p.locator('#site-preloader').waitFor({state:'detached'});assert.equal(await p.locator('html').getAttribute('dir'),lang==='fa'?'rtl':'ltr');assert.equal(await p.locator('link[rel="canonical"]').getAttribute('href'),origin+'/'+lang+'/translator');assert.equal(await p.locator('.skip-link').textContent(),utilityText(lang).skip);await p.getByText(utilityText(lang).storageUnavailable,{exact:true}).waitFor();
  const input=p.getByLabel(t.typeOrPasteText,{exact:true}),source=p.getByLabel(t.translatorSourceLabel,{exact:true}),target=p.getByLabel(t.translatorTargetLabel,{exact:true}),result=p.getByTestId('translator-result');
  assert.equal(await source.locator('option[value="auto"]').textContent(),getLanguageName('auto',lang));assert.equal(await p.getByRole('button',{name:t.translateButton,exact:true}).isDisabled(),true);
  await source.selectOption('en');await target.selectOption('hy');await input.fill(words.en);await input.press('Enter');await result.getByText(words.hy,{exact:true}).waitFor();assert.equal(await result.getAttribute('aria-busy'),'false');
  await p.getByRole('button',{name:t.copyText,exact:true}).click();await p.getByRole('button',{name:t.copiedText,exact:true}).waitFor();assert.equal(await p.evaluate(()=>window.__qa22Copied),words.hy);
  const large=p.getByRole('button',{name:t.fullscreenDisplay,exact:true});await large.click();const modal=p.getByRole('dialog',{name:t.largeModalTitle,exact:true});await modal.waitFor();
  for(let i=0;i<5;i++){await p.keyboard.press('Tab');assert(await modal.evaluate(d=>d.contains(document.activeElement)),'dialog keyboard focus escaped');}
  await p.screenshot({path:path.join(artifacts,`${name}-${lang}-translator-dialog.png`)});await p.keyboard.press('Escape');await modal.waitFor({state:'hidden'});assert(await large.evaluate(b=>document.activeElement===b));
  await large.click();await modal.waitFor();await p.mouse.click(2,2);await modal.waitFor({state:'hidden'});
  const phrase=p.getByTestId('translator-phrase').first();await phrase.focus();await p.keyboard.press('Enter');assert((await input.inputValue()).trim());assert.equal(await source.inputValue(),lang);
  await source.selectOption('en');await target.selectOption('hy');await input.fill('Synthetic offline-unknown text');await input.press('Enter');await result.getByText('LongSynthetic'.repeat(150),{exact:true}).waitFor();await large.click();await modal.waitFor();assert(await modal.evaluate(d=>d.scrollWidth<=d.clientWidth+1));await p.keyboard.press('Escape');await modal.waitFor({state:'hidden'});await fits(p);
  failure=true;await input.fill('Synthetic unavailable text');await input.press('Enter');await p.locator('main [role="alert"]').waitFor();assert.equal(await result.getAttribute('aria-busy'),'false');
  for(const theme of ['light','dark']){if((await p.locator('html').evaluate(h=>h.classList.contains('dark')))!==(theme==='dark'))await p.getByTestId('theme-toggle').click();await p.reload();await p.getByRole('heading',{name:t.translatorPageTitle,exact:true}).waitFor();assert.equal(await p.locator('html').evaluate(h=>h.classList.contains('dark')),theme==='dark');const note=p.getByText(t.privacyTranslationNote,{exact:true});assert(await contrast(note)>=4.5,`${name} ${lang} ${theme} translator helper contrast`);for(const width of [320,360,390,430,640,768,820,1024,1366,1920]){await p.setViewportSize({width,height:width===1920?1080:844});await fits(p);checks++;}await p.setViewportSize({width:390,height:844});await p.screenshot({path:path.join(artifacts,`${name}-${lang}-${theme}-translator.png`),fullPage:true});}
  if(lang==='fa'){await input.fill(words.fa);await p.getByRole('button',{name:'Select language',exact:true}).click();await p.getByRole('button',{name:/English/}).click();await p.getByRole('heading',{name:UI_TRANSLATIONS.en.translatorPageTitle,exact:true}).waitFor();assert.equal(await p.getByLabel(UI_TRANSLATIONS.en.typeOrPasteText,{exact:true}).inputValue(),words.fa);}
  await context.close();
 }
 assert.deepEqual(errors,[]);console.log(`PASS QA22 ${name}: ${checks} translator viewport/theme/locale combinations, offline/Enter, phrase keyboard, accessible dialog focus/dismissal, mocked copy/provider and network error, helper contrast, active language change; no uncaught errors; QA24 localized skip link and storage failure in four languages`);
}finally{if(browser)await browser.close();if(server.exitCode===null){server.kill('SIGTERM');await new Promise(r=>server.once('exit',r));}await rm(dir,{recursive:true,force:true});}
