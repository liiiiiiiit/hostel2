import test from 'node:test';
import assert from 'node:assert/strict';
import { translateOnServer } from './translator.js';

test('server translation uses a mock provider, validates limits, and never disguises failure as source text',async()=>{
  const input={text:'سلام، رزرو دارم.',source:'fa' as const,target:'hy' as const};
  const translated=await translateOnServer(input,async request=>{assert.deepEqual(request,input);return 'Բարև, ամրագրում ունեմ։';});
  assert.equal(translated.text,'Բարև, ամրագրում ունեմ։');assert.equal(translated.isAiGenerated,true);
  await assert.rejects(()=>translateOnServer({...input,text:'x'.repeat(2001)},async()=>''));
  await assert.rejects(()=>translateOnServer(input,async()=>''));
  await assert.rejects(()=>translateOnServer(input,async()=>input.text));
  await assert.rejects(()=>translateOnServer(input,async()=>{throw new Error('provider details must not leak');}),error=>error instanceof Error&&!error.message.includes('provider details'));
});

test('QA22: server mock covers twelve direction pairs and restricted environment never calls provider',async t=>{
 const old={...process.env};t.after(()=>{for(const k of Object.keys(process.env))if(!(k in old))delete process.env[k];Object.assign(process.env,old);});process.env.APP_ENV='testing';
 const langs=['fa','en','ru','hy'] as const;let count=0;for(const source of langs)for(const target of langs){if(source===target)continue;const input={text:'Synthetic free text for translation',source,target};const actual=await translateOnServer(input,async request=>{assert.deepEqual(request,input);count++;return 'Synthetic result '+target;});assert.equal(actual.targetLang,target);assert.equal(actual.isAiGenerated,true);}assert.equal(count,12);
 process.env.APP_ENV='staging';await assert.rejects(()=>translateOnServer({text:'Synthetic input',source:'en',target:'fa'},async()=>{count++;return 'Mock';}));assert.equal(count,12);
 process.env.APP_ENV='development';delete process.env.GEMINI_API_KEY;await assert.rejects(()=>translateOnServer({text:'Synthetic input',source:'en',target:'fa'}));
});
