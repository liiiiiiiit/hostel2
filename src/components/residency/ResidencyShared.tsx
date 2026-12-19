import {useRef,useState,type FormEvent,type ReactNode} from 'react';
import type {ResidencyText,ResidencyWord} from '../../i18n/residency';
import type {ResidencyIntake,ResidencyLanguage,ResidencyRequirement,ResidencyService,ResidencyStatus} from '../../types/residency';
import {errorText,residencyMutation} from '../../services/residency';

export type Mode='applicant'|'specialist'|'admin';
export type Navigate=(view:string, params?:Record<string,string>)=>void;
export type Item={id:string;reference:string;status:ResidencyStatus;version:number;slug:string;updated_at:string;
  external_status:string;financial_status:string;created_at:string;priority:number;due_at:string|null};
export type DocumentInfo={id:string;requirement_id:string;revision:number;status:string;feedback:string;mime:string};
export type Appointment={id:string;starts_at:string;ends_at:string;method:string;status:string;instructions:string;version:number};
export type QuoteItem={category:string;description:string;amount:number};
export type Quote={id:string;status:string;items:QuoteItem[];amount:number;government_estimate:number;valid_until:string};
export type Payment={id:string;quote_id:string;kind:string;amount:number;reference:string;created_at:string};
export type CaseDetail=Item & {
  title:ResidencyService['title'];language:ResidencyLanguage;consultation:string;circumstances:string;intake?:ResidencyIntake;
  owner?:{name:string;email:string};assigned?:{name:string};specialistId?:string|null;canUpload:boolean;canSchedule:boolean;canFinance:boolean;
  history:{target:string;created_at:string}[];requirements:(ResidencyRequirement & {id:string})[];documents:DocumentInfo[];
  appointments:Appointment[];quotations:Quote[];payments:Payment[];tasks?:{id:string;body:string;due_at:string;completed_at:string|null}[];
};
export const langs=['fa','en','ru','hy'] as const;
export const languageNames={fa:'فارسی',en:'English',ru:'Русский',hy:'Հայերեն'};
export const key=(label:string)=>label as ResidencyWord;
export const money=(amount:number,lang:ResidencyLanguage)=>new Intl.NumberFormat(lang,{style:'currency',currency:'AMD',maximumFractionDigits:0}).format(amount);
export const displayTime=(date:string,lang:ResidencyLanguage)=>new Intl.DateTimeFormat(lang,{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Yerevan'}).format(new Date(date));
export const yerevanTimestamp=(wallTime:string)=>new Date(wallTime+'+04:00').toISOString();

export function Callout({children,alert=false}:{children:ReactNode;alert?:boolean}){
  return <p className="residency-callout" role={alert?'alert':'status'}>{children}</p>;
}
export function Load({loading,error,t,retry}:{loading:boolean;error:unknown;t:ResidencyText;retry?:()=>void}){
  if(error)return <div className="space-y-2"><Callout alert>{errorText(error,t)}</Callout>{retry&&<button type="button" className="button-secondary" onClick={retry}>{t('reload')}</button>}</div>;
  return loading?<Callout>{t('loading')}</Callout>:null;
}
export function Field({title,children}:{title:string;children:ReactNode}){
  return <label className="residency-field"><span>{title}</span>{children}</label>;
}
export function IntakeSummary({intake,t}:{intake:ResidencyIntake;t:ResidencyText}){
  const fields=[
    ['fullName',intake.fullName],['nationality',intake.nationality],['currentCountry',intake.currentCountry],
    ['permitStatus',intake.permitStatus&&t(intake.permitStatus)],['intakeDeadline',intake.deadline],['intakePhone',intake.contactPhone],
  ] as const;
  const filled=fields.filter(([,value])=>value);
  if(!filled.length)return null;
  return <div className="space-y-2">
    <h3>{t('intakeHeading')}</h3>
    <dl>{filled.map(([label,value])=><div key={label} className="mb-2">
      <dt className="font-semibold">{t(label)}</dt><dd className="break-words"><bdi>{value}</bdi></dd>
    </div>)}</dl>
  </div>;
}
export function LanguageSelect({value,onChange}:{value:ResidencyLanguage;onChange:(value:ResidencyLanguage)=>void}){
  return <select value={value} onChange={e=>onChange(e.target.value as ResidencyLanguage)}>{langs.map(lang=><option key={lang} value={lang}>{languageNames[lang]}</option>)}</select>;
}
export function Pages({page,next,onPage,t}:{page:number;next:boolean;onPage:(page:number)=>void;t:ResidencyText}){
  return <div className="residency-actions">
    <button type="button" className="button-secondary" disabled={page===1} onClick={()=>onPage(page-1)}>{t('previous')}</button>
    <button type="button" className="button-secondary" disabled={!next} onClick={()=>onPage(page+1)}>{t('next')}</button>
  </div>;
}
export function useSave(t:ResidencyText,refresh:()=>void=()=>{}){
  const [busy,setBusy]=useState(false),[feedback,setFeedback]=useState<{ok:boolean;message:string}|null>(null);
  const locked=useRef(false);
  const run=async<T,>(operation:()=>Promise<T>,finished?:(result:T)=>void)=>{
    if(locked.current)return;
    locked.current=true;setBusy(true);setFeedback(null);
    try {
      const result=await operation();
      finished?.(result);
      setFeedback({ok:true,message:t('success')});refresh();
    }catch(error){setFeedback({ok:false,message:errorText(error,t)});}
    finally{locked.current=false;setBusy(false);}
  };
  return {run,busy,feedback:feedback?<Callout alert={!feedback.ok}>{feedback.message}</Callout>:null};
}

export function ActionForm({url,method='POST',label,t,refresh,children,payload}:{
  url:string;method?:string;label:string;t:ResidencyText;refresh?:()=>void;children?:ReactNode;payload:(data:FormData)=>unknown;
}){
  const {run,busy,feedback}=useSave(t,refresh);
  const submit=(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();
    const form=event.currentTarget,data=new FormData(form);
    void run(()=>residencyMutation(url,payload(data),method),()=>form.reset());
  };
  return <form className="residency-form" onSubmit={submit}>
    <fieldset disabled={busy} className="residency-form">{children}
      <button className="button-secondary" type="submit">{label}</button>
    </fieldset>{feedback}
  </form>;
}
export function Reason({t,confirm=false}:{t:ResidencyText;confirm?:boolean}){
  return <><Field title={t('reason')}><input name="reason" maxLength={2000} required/></Field>
    {confirm&&<label className="residency-check"><input name="confirmed" type="checkbox" required/>{t('confirmation')}</label>}</>;
}
