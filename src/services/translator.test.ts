import test from 'node:test';
import assert from 'node:assert/strict';
import { translateText } from './translator.js';
import { detectLanguage } from './translator.js';
test('offline phrases work without a network; free text does not get replaced by an unrelated substring',async t=>{
  const original=globalThis.fetch;t.after(()=>{globalThis.fetch=original;});let called=0;
  globalThis.fetch=async()=>{called++;return new Response(JSON.stringify({success:false,error:'Translation not configured'}),{status:503,headers:{'Content-Type':'application/json'}});};
  assert.equal((await translateText('Hello','en','fa','en')).text,'سلام');assert.equal(called,0);
  await assert.rejects(()=>translateText('Hello, I need a room tomorrow','en','hy','en'),/not configured/);assert.equal(called,1);
  await assert.rejects(()=>translateText('x'.repeat(2001),'en','hy','en'),/2,000/);assert.equal(called,1);
});

test('QA22: offline dictionary supports all twelve distinct directions and script detection',async t=>{
 const original=globalThis.fetch;t.after(()=>{globalThis.fetch=original});globalThis.fetch=async()=>{throw Error('Offline phrases must not call network');};
 const words={fa:'سلام',en:'Hello',ru:'Здравствуйте',hy:'Բարև ձեզ'},langs=Object.keys(words) as (keyof typeof words)[];let directions=0;
 for(const source of langs){assert.equal(detectLanguage(words[source]),source);for(const target of langs){if(source===target)continue;assert.equal((await translateText(words[source],source,target,source)).text,words[target]);assert.equal((await translateText(words[source],'auto',target,source)).isAiGenerated,false);directions++;}}
 assert.equal(directions,12);assert.equal((await translateText('   ','en','fa')).text,'');
});

test('QA22: network and malformed response failures use selected UI language and a bounded request',async t=>{
 const original=globalThis.fetch;t.after(()=>{globalThis.fetch=original});
 globalThis.fetch=async(_url,options)=>{assert.ok(options?.signal instanceof AbortSignal);throw new TypeError('Failed to fetch');};
 await assert.rejects(()=>translateText('Synthetic free text','en','fa','fa'),/ارتباط با سرویس ترجمه برقرار نشد/);
 globalThis.fetch=async()=>new Response('<html>temporary gateway</html>',{status:502,headers:{'Content-Type':'text/html'}});
 await assert.rejects(()=>translateText('Synthetic free text','en','ru','ru'),/Сервис перевода недоступен/);
 globalThis.fetch=async()=>{throw new DOMException('deadline','TimeoutError');};
 await assert.rejects(()=>translateText('Synthetic free text','en','hy','en'),/Translation service unavailable/);
});
