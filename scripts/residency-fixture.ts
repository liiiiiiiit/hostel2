import {residencyCategoryNames} from '../src/i18n/residency-categories.js';
import { randomUUID } from 'node:crypto';
import type { Database } from '../server/database.js';
import { applicationEnvironment } from '../server/environment.js';
import { createPasswordCredential } from '../server/passwords.js';
import { activeDate, createDraft, now, saveService, write } from '../server/residency-storage.js';
import { residencyFlagDefaults, residencyWorkflow, type ResidencyService } from '../src/types/residency.js';
import type { User } from '../src/types/index.js';

const translated=(values:[string,string,string,string])=>({fa:values[0],en:values[1],ru:values[2],hy:values[3]});
const empty=translated(['','','','']);
const syntheticTitles=residencyCategoryNames.slice(0,12);

export async function seedResidencyFixture(db:Database,password:string){
  if(applicationEnvironment()!=='testing')throw new Error('Residency fixture requires APP_ENV=testing and an empty disposable database.');
  const credential=await createPasswordCredential(password);
  const createdAt=now();
  const accounts=await db.transaction(async state=>{
    if(state.users.length)throw new Error('Residency fixture target already contains users.');
    const add=(kind:string,index:number,role:'traveler'|'admin'):User=>{
      const user:User={id:randomUUID(),name:'Synthetic '+kind+' '+index,email:kind+index+'@residency.example.test',
        role,isActive:true,createdAt,emailVerifiedAt:createdAt};
      state.users.push(user);state.credentials[user.id]=credential;return user;
    };
    return {
      admins:Array.from({length:2},(_,i)=>add('admin',i+1,'admin')),
      specialists:Array.from({length:5},(_,i)=>add('specialist',i+1,'traveler')),
      applicants:Array.from({length:30},(_,i)=>add('applicant',i+1,'traveler')),
    };
  });
  return db.sqlTransaction(async tx=>{
    const flags={...residencyFlagDefaults,publicPages:true,applications:true,specialists:true,finance:true,scheduling:true};
    await write(tx,'UPDATE residency_settings SET flags=? WHERE id=1',[JSON.stringify(flags)]);
    for(const user of accounts.specialists)await write(tx,"INSERT INTO residency_specialists VALUES(?,1,?,'Synthetic','Synthetic',50,?)",
      [user.id,'["fa","en","ru","hy"]',createdAt]);
    const serviceIds:string[]=[];
    const description=translated(['دادهٔ ساختگی برای آزمون رابط کاربری','Synthetic interface test data','Вымышленные данные для проверки интерфейса','Միջերեսի փորձարկման սինթետիկ տվյալներ']);
    for(const [index,title] of syntheticTitles.entries()) {
      const input:Omit<ResidencyService,'id'|'version'>={
        title,category:title,description,details:description,eligibility:empty,process:description,faq:empty,terms:empty,duration:empty,extraCosts:empty,
        slug:'synthetic-residency-'+(index+1),cover:'',status:'published',featured:index<3,priority:12-index,
        priceMode:index%2?'free':'quote',fee:index%2?0:null,governmentEstimate:null,consultation:true,
        sources:[{url:'https://migration.mia.gov.am/',authority:'Synthetic fixture',reference:'Fixture only',effectiveDate:'2020-01-01',
          verifiedOn:activeDate(),nextReview:'2099-01-01',conditions:empty,summary:description}],
        checklist:[{key:'dummy-evidence',title:description,instructions:description,required:index%2===0}],
      };
      serviceIds.push((await saveService(tx,accounts.admins[0],input)).id);
    }
    const workflows=Object.keys(residencyWorkflow);
    const caseIds:string[]=[];
    let appointments=0, messages=0;
    for(let index=0;index<60;index++){
      const owner=accounts.applicants[index%30], specialist=accounts.specialists[index%5], status=workflows[index%workflows.length];
      const draft=await createDraft(tx,owner,{serviceId:serviceIds[index%12],requestId:randomUUID(),language:'en',consultation:'online',circumstances:'Synthetic case. No identity data.'});
      const id=String(draft.id);caseIds.push(id);
      if(status==='draft')continue;
      await write(tx,'UPDATE residency_cases SET status=?,specialist_id=?,submitted_at=? WHERE id=?',[status,specialist.id,createdAt,id]);
      if(appointments<50){
        const startsAt=new Date(Date.now()+(index+1)*86400000).toISOString();
        await write(tx,`INSERT INTO residency_appointments(id,case_id,specialist_id,starts_at,ends_at,method,instructions,status)
          VALUES(?,?,?,?,?,'online','Synthetic consultation','scheduled')`,
          [randomUUID(),id,specialist.id,startsAt,new Date(Date.parse(startsAt)+30*60000).toISOString()]);
        appointments++;
      }
      for(const user of [owner,specialist]){
        if(messages===100)break;
        await write(tx,"INSERT INTO residency_messages VALUES(?,?,?,'applicant','Synthetic message. No private information.',?)",[randomUUID(),id,user.id,createdAt]);
        messages++;
      }
      if(index%5===1){
        const quote=randomUUID();
        await write(tx,"INSERT INTO residency_quotations VALUES(?,?,?,?,?,?,'accepted',?)",
          [quote,id,JSON.stringify([{category:'professional',description:'Synthetic fee',amount:1000}]),1000,0,'2099-01-01',createdAt]);
        await write(tx,"INSERT INTO residency_payments VALUES(?,? ,?,'payment',500,?,?)",
          [randomUUID(),quote,'synthetic-payment-'+index,accounts.admins[0].id,createdAt]);
        await write(tx,"UPDATE residency_cases SET financial_status='partial' WHERE id=?",[id]);
      }
    }
    return {accounts,serviceIds,caseIds,appointments,messages};
  });
}
