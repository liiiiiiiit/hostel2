import {useState} from 'react';
import type {ResidencyText} from '../../i18n/residency';
import type {ResidencyLanguage} from '../../types/residency';
import {residencyRequest} from '../../services/residency';
import {ActionForm,Callout,displayTime,Field,key,langs,languageNames,money,Reason,useSave,yerevanTimestamp,type CaseDetail,type Mode} from './ResidencyShared';

type Props={url:string;record:CaseDetail;t:ResidencyText;refresh:()=>void};
type FullProps=Props&{mode:Mode;lang:ResidencyLanguage};
const text=(data:FormData,name:string)=>String(data.get(name)??'');
const oneOf=(labels:readonly string[],t:ResidencyText)=>labels.map(label=><option value={label} key={label}>{t(key(label))}</option>);

export function CaseDocuments({url,record,mode,lang,t,refresh}:FullProps){
  return <section className="residency-panel"><h2>{t('documents')}</h2>
    {!record.requirements.length&&<Callout>{t('empty')}</Callout>}
    {record.requirements.map(item=>{
      const documents=record.documents.filter(document=>document.requirement_id===item.id);
      const active=documents[0];
      return <article key={item.id} className="residency-card w-full">
        <h3>{item.title[lang]} · {t(item.required?'required':'optional')}</h3><p>{item.instructions[lang]}</p>
        {documents.map(document=><div className="residency-form" key={document.id}>
          <p>{t(key(document.status))} · v{document.revision}</p>
          {document.feedback&&<p>{document.feedback}</p>}
          <a className="residency-doc-link" href={url+'/documents/'+document.id+'/download'}>{t('download')}</a>
          {mode!=='applicant'&&document.status==='pending'&&<ActionForm url={url+'/documents/'+document.id+'/review'} label={t('save')} t={t} refresh={refresh}
            payload={data=>({status:data.get('status'),reason:text(data,'reason')})}>
            <Field title={t('workflow')}><select name="status">{oneOf(['accepted','correction','rejected'],t)}</select></Field>
            <Field title={t('reason')}><input name="reason" maxLength={2000}/></Field>
          </ActionForm>}
        </div>)}
        {record.canUpload&&['information','documents','document_review'].includes(record.status)&&(!active||['correction','rejected'].includes(active.status))
          &&<DocumentUpload url={url+'/requirements/'+item.id+'/upload'} t={t} refresh={refresh}/>}
      </article>;
    })}
    {mode!=='applicant'&&<details><summary>{t('add')} · {t('documents')}</summary>
      <ActionForm url={url+'/requirements'} label={t('save')} t={t} refresh={refresh} payload={data=>({
        item:{key:text(data,'key'),required:data.has('required'),title:Object.fromEntries(langs.map(l=>[l,text(data,'title-'+l)])),
          instructions:Object.fromEntries(langs.map(l=>[l,text(data,'instructions-'+l)]))},reason:text(data,'reason'),
      })}>
        <Field title={t('slug')}><input name="key" pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={96} required/></Field>
        {langs.map(l=><div className="residency-grid w-full" key={l} lang={l} dir={l==='fa'?'rtl':'ltr'}>
          <Field title={t('name')+' · '+languageNames[l]}><input name={'title-'+l} maxLength={180} required/></Field>
          <Field title={t('instructions')}><input name={'instructions-'+l} maxLength={1500}/></Field>
        </div>)}
        <label className="residency-check"><input type="checkbox" name="required" defaultChecked/>{t('required')}</label><Reason t={t}/>
      </ActionForm></details>}
  </section>;
}

function DocumentUpload({url,t,refresh}:{url:string;t:ResidencyText;refresh:()=>void}){
  const {run,busy,feedback}=useSave(t,refresh);
  return <form className="residency-form" onSubmit={event=>{
    event.preventDefault();
    const form=event.currentTarget,file=new FormData(form).get('document');
    if(file instanceof File) void run(()=>residencyRequest(url,{method:'POST',headers:{'Content-Type':file.type},body:file}),()=>form.reset());
  }}>
    <Field title={t('upload')}><input type="file" required name="document" accept=".pdf,.jpg,.jpeg,.png"/></Field>
    <p>{t('fileLimit')}</p><button className="button-secondary" disabled={busy}>{t('upload')}</button>{feedback}
  </form>;
}

export function CaseAppointments({url,record,t,mode,lang,refresh}:FullProps){
  const fields=<><Field title={t('time')}><input name="start" type="datetime-local" required/></Field>
    <Field title={t('minutes')}><input name="minutes" type="number" min={15} max={180} defaultValue={30} required/></Field>
    <Field title={t('method')}><select name="method">{oneOf(['online','phone','in_person'],t)}</select></Field>
    <Field title={t('instructions')}><input name="instructions" maxLength={1000}/></Field></>;
  const parse=(data:FormData)=>({startsAt:yerevanTimestamp(text(data,'start')),minutes:Number(data.get('minutes')),
    method:data.get('method'),instructions:text(data,'instructions')});
  return <section className="residency-panel"><h2>{t('appointments')}</h2>
    {!record.appointments.length&&<Callout>{t('empty')}</Callout>}
    {record.appointments.map(item=><article className="residency-card w-full" key={item.id}>
      <strong>{displayTime(item.starts_at,lang)} · {t(key(item.method))} · {t(key(item.status))}</strong><p>{item.instructions}</p>
      {item.status==='scheduled'&&<><details><summary>{t('edit')}</summary>
        <ActionForm url={url+'/appointments/'+item.id} label={t('save')} t={t} refresh={refresh} payload={data=>({
          action:data.get('action'),version:item.version,reason:data.get('reason'),
        })}>
          <Field title={t('workflow')}><select name="action">{oneOf(mode==='applicant'?['cancelled']:['cancelled','completed','no_show'],t)}</select></Field><Reason t={t}/>
        </ActionForm></details>
        {record.canSchedule&&<details><summary>{t('reschedule')}</summary>
          <ActionForm url={url+'/appointments/'+item.id} label={t('save')} t={t} refresh={refresh}
            payload={data=>({action:'reschedule',version:item.version,...parse(data)})}>{fields}</ActionForm></details>}
      </>}
    </article>)}
    {record.canSchedule&&<details><summary>{t('create')} · {t('appointments')}</summary>
      <ActionForm url={url+'/appointments'} label={t('save')} t={t} refresh={refresh} payload={parse}>{fields}</ActionForm></details>}
  </section>;
}

export function CaseFinance({url,record,t,mode,lang,refresh}:FullProps){
  const [lines,setLines]=useState(1);
  const feeKinds=['professional','government','consultation','translation','notarization','other','discount'];
  return <section className="residency-panel"><h2>{t('finance')}</h2><p>{t('manualPayment')}</p>
    {!record.quotations.length&&<Callout>{t('empty')}</Callout>}
    {record.quotations.map(quote=><article key={quote.id} className="residency-card w-full">
      <strong>{t(key(quote.status))}</strong>
      <p>{t('privateFee')} · {money(quote.amount,lang)}</p><p>{t('governmentFee')} · {money(quote.government_estimate,lang)}</p>
      <p>{t('validUntil')} <bdi>{quote.valid_until}</bdi></p>
      <ul>{quote.items.map((item,index)=><li key={index}>{t(key(item.category))} · {item.description} · {money(item.amount,lang)}</li>)}</ul>
      {mode==='applicant'&&quote.status==='offered'&&record.canFinance&&<div className="residency-actions">
        <ActionForm url={url+'/quotations/'+quote.id} label={t('accept')} t={t} refresh={refresh} payload={()=>({accept:true})}/>
        <ActionForm url={url+'/quotations/'+quote.id} label={t('reject')} t={t} refresh={refresh} payload={()=>({accept:false})}/>
      </div>}
      {record.payments.filter(item=>item.quote_id===quote.id).map(item=><p key={item.id}>{t(key(item.kind))} · {money(item.amount,lang)} · <bdi>{item.reference}</bdi></p>)}
      {mode==='admin'&&record.canFinance&&quote.status==='accepted'&&<details><summary>{t('payment')}</summary>
        <ActionForm url={url+'/quotations/'+quote.id+'/payments'} label={t('save')} t={t} refresh={refresh} payload={data=>({
          kind:data.get('kind'),amount:Number(data.get('amount')),reference:data.get('reference'),
        })}>
          <Field title={t('finance')}><select name="kind">{oneOf(['payment','refund'],t)}</select></Field>
          <Field title={t('amount')}><input type="number" name="amount" min={1} max={1000000000} required/></Field>
          <Field title={t('reference')}><input name="reference" minLength={2} maxLength={80} required/></Field>
        </ActionForm></details>}
    </article>)}
    {mode==='admin'&&record.canFinance&&!record.quotations.some(quote=>quote.status==='accepted')&&<details><summary>{t('quotation')}</summary>
      <ActionForm url={url+'/quotations'} label={t('save')} t={t} refresh={refresh} payload={data=>({
        version:record.version,validUntil:data.get('expiry'),items:Array.from({length:lines},(_,index)=>({
          category:data.get('kind'+index),description:data.get('description'+index),amount:Number(data.get('amount'+index)),
        })),
      })}>
        <Field title={t('validUntil')}><input type="date" name="expiry" required/></Field>
        {Array.from({length:lines},(_,index)=><div className="residency-grid w-full" key={index}>
          <Field title={t('category')}><select name={'kind'+index}>{oneOf(feeKinds,t)}</select></Field>
          <Field title={t('description')}><input name={'description'+index} maxLength={250} required/></Field>
          <Field title={t('amount')}><input name={'amount'+index} type="number" min={0} max={1000000000} required/></Field>
        </div>)}
        {lines<20&&<button type="button" className="button-secondary" onClick={()=>setLines(lines+1)}>{t('add')}</button>}
        {lines>1&&<button type="button" className="button-secondary" onClick={()=>setLines(lines-1)}>{t('remove')}</button>}
      </ActionForm></details>}
  </section>;
}

export function CaseTasks({url,record,t,refresh}:Props){
  return <section className="residency-panel"><h2>{t('tasks')}</h2>
    {record.tasks?.map(item=><article className="residency-card w-full" key={item.id}>
      <strong>{item.body}</strong><bdi>{item.due_at}</bdi>{item.completed_at?<p>{t('completed')}</p>
        :<ActionForm url={url+'/tasks/'+item.id} label={t('completed')} t={t} refresh={refresh} payload={()=>({})}/>}
    </article>)}
    <ActionForm url={url+'/tasks'} label={t('add')} t={t} refresh={refresh} payload={data=>({
      body:data.get('body'),dueAt:yerevanTimestamp(text(data,'due')),
    })}>
      <Field title={t('description')}><textarea name="body" maxLength={2000} required/></Field>
      <Field title={t('due')+' · '+t('time')}><input type="datetime-local" name="due" required/></Field>
    </ActionForm>
  </section>;
}

export function ExternalOutcome({url,record,t,refresh}:Props){
  const accepted=record.documents.filter(file=>file.status==='accepted');
  if(!accepted.length || !['ready','authority','additional'].includes(record.status))return null;
  return <details><summary>{t('official')}</summary>
    <ActionForm url={url+'/external'} label={t('save')} t={t} refresh={refresh} payload={data=>({
      status:data.get('status'),document:data.get('document'),occurredAt:yerevanTimestamp(text(data,'time')),
      version:record.version,reason:data.get('reason'),confirmed:data.has('confirmed'),
    })}>
      <Field title={t('official')}><select name="status">{oneOf(record.status==='ready'?['submitted']:['additional','approved','refused','withdrawn'],t)}</select></Field>
      <Field title={t('documents')}><select name="document">{accepted.map(file=><option key={file.id} value={file.id}>{record.requirements.find(item=>item.id===file.requirement_id)?.key} · v{file.revision}</option>)}</select></Field>
      <Field title={t('time')}><input type="datetime-local" required name="time"/></Field>
      <Reason t={t} confirm/>
    </ActionForm>
  </details>;
}
