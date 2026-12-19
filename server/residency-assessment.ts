import {z} from 'zod';
import type {Transaction} from '@libsql/client';
import {language,slug} from './residency-validation.js';
import {one,ResidencyError} from './residency-storage.js';

const description=z.record(language,z.string().trim().min(1).max(140));
const option=z.strictObject({key:slug,label:description});
const field=z.strictObject({
  key:slug,label:description,options:z.array(option).min(2).max(8),required:z.boolean(),
  visibleWhen:z.strictObject({field:slug,option:slug}).nullable(),
});
export const assessmentConfig=z.strictObject({
  fields:z.array(field).max(8),
  suggestions:z.array(z.strictObject({field:slug,option:slug,service:slug})).max(100),
}).superRefine((config,ctx)=>{
  const prior=new Map<string,Set<string>>();
  for(const item of config.fields){
    if(prior.has(item.key)||item.visibleWhen&&!prior.get(item.visibleWhen.field)?.has(item.visibleWhen.option)
      ||new Set(item.options.map(choice=>choice.key)).size!==item.options.length)
      ctx.addIssue({code:'custom',message:'Invalid assessment configuration'});
    prior.set(item.key,new Set(item.options.map(choice=>choice.key)));
  }
  if(config.suggestions.some(rule=>!prior.get(rule.field)?.has(rule.option)))
    ctx.addIssue({code:'custom',message:'Invalid assessment rule'});
});
export async function getAssessment(tx:Transaction){
  const row=await one(tx,'SELECT payload,version FROM residency_assessment WHERE id=1');
  return {config:assessmentConfig.parse(JSON.parse(String(row.payload))),version:Number(row.version)};
}
export async function assess(tx:Transaction, raw:unknown){
  const input=z.strictObject({purpose:z.string().trim().min(1).max(100),language,answers:z.record(slug,slug).default({})}).parse(raw);
  const {config}=await getAssessment(tx);
  const answers:Record<string,string>={};
  const allowed=new Set(config.fields.map(item=>item.key));
  if(Object.keys(input.answers).some(key=>!allowed.has(key)))throw new ResidencyError(400,'invalid');
  for(const field of config.fields){
    if(field.visibleWhen&&answers[field.visibleWhen.field]!==field.visibleWhen.option) continue;
    const choice=Object.hasOwn(input.answers,field.key)?input.answers[field.key]:undefined;
    if(choice===undefined&&!field.required) continue;
    if(!field.options.some(option=>option.key===choice))throw new ResidencyError(400,'invalid');
    Object.defineProperty(answers,field.key,{value:choice,enumerable:true});
  }
  const suggested=new Set(config.suggestions.filter(rule=>answers[rule.field]===rule.option).map(rule=>rule.service));
  return {...input,suggested};
}
