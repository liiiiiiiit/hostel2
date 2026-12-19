import {useState} from 'react';
import {useLanguage} from '../../context/LanguageContext';
import {residencyText,type ResidencyText} from '../../i18n/residency';
import {residencyRoot,useResidencyData,residencyMutation} from '../../services/residency';
import {residencyWorkflow} from '../../types/residency';
import {ActionForm,Callout,displayTime,Field,IntakeSummary,key,languageNames,Load,Pages,Reason,type CaseDetail,type Item,type Mode} from './ResidencyShared';
import {CaseDocuments,CaseAppointments,CaseFinance,CaseTasks,ExternalOutcome} from './ResidencyCaseActions';

type Message={id:string;name:string;body:string;audience:'staff'|'applicant';created_at:string;mine:number;read_at:string|null};
type CaseOverview={counts:{status:string;total:number}[];pending:number;unread:number;unreadMessages:number;
  appointments:{id:string;starts_at:string;method:string;reference:string}[]};
export function ResidencyOverview({mode,calendarOnly=false}:{mode:Mode;calendarOnly?:boolean}){
  const {currentLang:lang}=useLanguage(),t=residencyText(lang);
  const listing=useResidencyData<CaseOverview>(residencyRoot(mode)+'/cases/overview');
  const data=listing.data;
  const showActive=(data?.counts??[]).filter(row=>!['draft','completed','cancelled','withdrawn','archived'].includes(row.status))
    .reduce((count,row)=>count+row.total,0);
  return <section className="residency-panel">
    <h2>{t(calendarOnly?'appointments':'overview')}</h2><Load t={t} error={listing.error} loading={!data} retry={listing.refresh}/>
    {data&&<>
      {!calendarOnly&&<div className="residency-grid w-full">
        {([[mode==='admin'?'submitted':'active',mode==='admin'?(data.counts.find(row=>row.status==='submitted')?.total??0):showActive],
          ['document_review',data.pending],['messages',data.unreadMessages],['notifications',data.unread]] as const).map(([label,number])=>
          <article className="residency-card" key={label}><h3>{t(label)}</h3><strong>{number.toLocaleString(lang)}</strong></article>)}
      </div>}
      {!calendarOnly&&!!data.appointments.length&&<h3>{t('appointments')}</h3>}
      {calendarOnly&&!data.appointments.length&&<Callout>{t('empty')}</Callout>}
      {data.appointments.map(item=><article className="residency-row" key={item.id}>
        <strong><bdi>{item.reference}</bdi></strong><bdi>{displayTime(item.starts_at,lang)}</bdi><span>{t(key(item.method))}</span>
      </article>)}
    </>}
  </section>;
}

export function ResidencyCases({mode,onEdit,initialId}:{mode:Mode;onEdit?:(item:CaseDetail)=>void;initialId?:string}){
  const {currentLang:lang}=useLanguage(),t=residencyText(lang);
  const [selected,setSelected]=useState(initialId??''),[page,setPage]=useState(1);
  const [query,setQuery]=useState({search:'',status:''});
  const root=residencyRoot(mode)+'/cases';
  const params=new URLSearchParams({page:String(page),...(query.search?{search:query.search}:{}),...(query.status?{status:query.status}:{})});
  const list=useResidencyData<Item[]>(selected?null:root+'?'+params);
  const back=()=>{setSelected('');list.refresh();};
  if(selected)return <CaseWorkspace key={selected} id={selected} mode={mode} root={root} back={back} onEdit={onEdit}/>;
  return <section className="residency-panel"><h2>{t(mode==='applicant'?'applicant':'caseRef')}</h2>
    <form className="residency-form" onSubmit={event=>{
      event.preventDefault();const data=new FormData(event.currentTarget);setPage(1);
      setQuery({search:String(data.get('search')??''),status:String(data.get('status')??'')});
    }}>
      <div className="residency-grid w-full"><Field title={t('search')}><input name="search" maxLength={56} defaultValue={query.search}/></Field>
        <Field title={t('workflow')}><select name="status" defaultValue={query.status}><option value="">{t('all')}</option>
          {Object.keys(residencyWorkflow).map(status=><option value={status} key={status}>{t(key(status))}</option>)}</select></Field></div>
      <button className="button-secondary">{t('filter')}</button>
    </form>
    <Load loading={!list.data} error={list.error} t={t} retry={list.refresh}/>
    {list.data?.length===0&&<Callout>{t('empty')}</Callout>}
    {list.data?.map(item=><article key={item.id} className="residency-row">
      <div><strong><bdi>{item.reference}</bdi></strong><p>{t(key(item.status))} · {displayTime(item.updated_at,lang)}</p></div>
      <button className="button-secondary" onClick={()=>setSelected(item.id)}>{t('details')}</button>
    </article>)}
    {(page>1||list.data?.length===25)&&<Pages page={page} next={list.data?.length===25} onPage={setPage} t={t}/>}
  </section>;
}

function CaseWorkspace({mode,id,root,back,onEdit}:{mode:Mode;id:string;root:string;back:()=>void;onEdit?:(item:CaseDetail)=>void}){
  const {currentLang:lang}=useLanguage(),t=residencyText(lang);
  const [tab,setTab]=useState<'overview'|'documents'|'messages'|'appointments'|'finance'|'tasks'>('overview');
  const url=root+'/'+id, detail=useResidencyData<CaseDetail>(url),record=detail.data;
  const transitions:readonly string[]=record?residencyWorkflow[record.status]:[];
  const targets=mode==='applicant'?transitions.filter(value=>value==='withdrawn')
    :transitions.filter(value=>!['submitted','withdrawn','authority','additional','outcome'].includes(value)&&(mode==='admin'||value!=='archived'));
  const tabs=['overview','documents','messages','appointments','finance',...(mode==='applicant'?[]:['tasks'])] as const;
  const staff=mode!=='applicant';
  return <>
    <button type="button" className="button-secondary justify-self-start" onClick={back}>{t('back')}</button>
    <Load loading={!record} error={detail.error} t={t} retry={detail.refresh}/>
    {record&&<>
      <section className="residency-panel">
        <h2>{record.title[lang]}</h2><p>{t('caseRef')} <strong><bdi>{record.reference}</bdi></strong></p>
        <div className="residency-actions">
          <span className="residency-callout">{t('workflow')} · {t(key(record.status))}</span>
          <span className="residency-callout">{t('official')} · {t(key(record.external_status))}</span>
          <span className="residency-callout">{t('finance')} · {t(key(record.financial_status))}</span>
        </div>
        {record.status==='draft'&&onEdit&&<button className="button-primary" onClick={()=>onEdit(record)}>{t('edit')}</button>}
      </section>
      <nav className="residency-tabs" aria-label={t('caseRef')}>{tabs.map(name=><button key={name} type="button"
        className="button-secondary" aria-current={tab===name?'page':undefined} onClick={()=>setTab(name as typeof tab)}>{t(key(name))}</button>)}</nav>
      {tab==='overview'&&<section className="residency-panel">
        <h2>{t('overview')}</h2>
        <p>{t('assigned')} · {record.assigned?.name??'—'}</p>
        {record.owner&&<p>{record.owner.name} · <bdi>{record.owner.email}</bdi></p>}
        {record.intake&&<IntakeSummary intake={record.intake} t={t}/>}
        <p>{t('method')} · {t(key(record.consultation))} · {t('language')} · {languageNames[record.language]}</p>
        {record.circumstances&&<p className="whitespace-pre-wrap">{record.circumstances}</p>}
        {record.due_at&&<p>{t('due')} · <bdi>{record.due_at}</bdi></p>}
        {targets.length>0&&<details><summary>{t('workflow')}</summary>
          <ActionForm url={url+'/status'} label={t('save')} t={t} refresh={detail.refresh} payload={data=>({
            version:record.version,status:data.get('status'),reason:String(data.get('reason')??''),
          })}><Field title={t('workflow')}><select name="status" required defaultValue=""><option value="" disabled>{t('choose')}</option>
            {targets.map(value=><option key={value} value={value}>{t(key(value))}</option>)}</select></Field>
            <Field title={t('reason')}><input name="reason" maxLength={2000} required={!staff}/></Field>
          </ActionForm></details>}
        {mode==='admin'&&<><AssignForm url={url} record={record} t={t} refresh={detail.refresh}/>
          <ExternalOutcome url={url} record={record} t={t} refresh={detail.refresh}/></>}
        {!!record.history.length&&<ol className="space-y-2">{record.history.map((entry,index)=><li key={entry.created_at+index}>
          {t(key(entry.target.split(':')[1]))} <bdi>{displayTime(entry.created_at,lang)}</bdi></li>)}</ol>}
      </section>}
      {tab==='documents'&&<CaseDocuments url={url} record={record} mode={mode} lang={lang} t={t} refresh={detail.refresh}/>}
      {tab==='messages'&&<CaseMessages url={url} mode={mode} lang={lang} t={t} disabled={record.status==='draft'||record.status==='archived'}/>}
      {tab==='appointments'&&<CaseAppointments url={url} record={record} mode={mode} lang={lang} t={t} refresh={detail.refresh}/>}
      {tab==='finance'&&<CaseFinance url={url} record={record} mode={mode} lang={lang} t={t} refresh={detail.refresh}/>}
      {tab==='tasks'&&<CaseTasks url={url} record={record} t={t} refresh={detail.refresh}/>}
    </>}
  </>;
}

function AssignForm({url,record,t,refresh}:{url:string;record:CaseDetail;t:ResidencyText;refresh:()=>void}){
  const staff=useResidencyData<{user_id:string;name:string;active:number}[]>('/api/admin/residency/specialists');
  return <><details><summary>{t('assignment')}</summary>
    <ActionForm key={record.version} url={url+'/assignment'} label={t('save')} t={t} refresh={refresh} payload={data=>({
      userId:data.get('specialist')||null,reason:data.get('reason'),confirmed:data.has('confirmed'),version:record.version,
    })}>
      <Field title={t('specialist')}><select name="specialist" defaultValue={record.specialistId??''}><option value="">—</option>
        {staff.data?.filter(row=>row.active||row.user_id===record.specialistId).map(row=><option value={row.user_id} key={row.user_id}>{row.name}</option>)}
      </select></Field><Reason t={t} confirm/>
    </ActionForm>
  </details><details><summary>{t('priority')}</summary>
    <ActionForm key={record.version} url={url+'/priority'} label={t('save')} t={t} refresh={refresh} payload={data=>({
      priority:Number(data.get('priority')),dueAt:data.get('due')||null,reason:data.get('reason'),version:record.version,
    })}>
      <Field title={t('priority')}><input type="number" name="priority" min={0} max={3} defaultValue={record.priority} required/></Field>
      <Field title={t('due')}><input type="date" name="due" defaultValue={record.due_at??''}/></Field><Reason t={t}/>
    </ActionForm>
  </details></>;
}
function CaseMessages({url,mode,lang,t,disabled}:{url:string;mode:Mode;lang:'fa'|'en'|'ru'|'hy';t:ResidencyText;disabled:boolean}){
  const [page,setPage]=useState(1);
  const listing=useResidencyData<Message[]>(url+'/messages?page='+page);
  const unread=listing.data?.filter(item=>!item.mine&&!item.read_at).map(item=>item.id)??[];
  return <section className="residency-panel"><h2>{t('messages')}</h2>
    <Load loading={!listing.data} error={listing.error} t={t} retry={listing.refresh}/>
    {listing.data?.length===0&&<Callout>{t('empty')}</Callout>}
    {listing.data?.map(item=><article className="residency-row" key={item.id}><div>
      <strong className={!item.mine&&!item.read_at?'font-bold underline':undefined}>{item.name}</strong> · <bdi>{displayTime(item.created_at,lang)}</bdi>
      {item.audience==='staff'&&<p><strong>{t('note')}</strong></p>}
      <p className="whitespace-pre-wrap">{item.body}</p>
    </div></article>)}
    {(page>1||listing.data?.length===25)&&<Pages page={page} next={listing.data?.length===25} onPage={setPage} t={t}/>}
    {!!unread.length&&<ActionForm url={url+'/messages/read'} label={t('markRead')} t={t} refresh={listing.refresh} payload={()=>({ids:unread})}/>}
    {!disabled&&<ActionForm url={url+'/messages'} label={t('send')} t={t} refresh={()=>{setPage(1);listing.refresh();}} payload={data=>({
      body:data.get('body'),audience:data.has('staff')?'staff':'applicant',
    })}>
      <p>{t('privacyNotice')}</p><Field title={t('messages')}><textarea name="body" maxLength={2000} required/></Field>
      {mode!=='applicant'&&<label className="residency-check"><input type="checkbox" name="staff"/>{t('note')}</label>}
    </ActionForm>}
  </section>;
}

export function ResidencyNotifications({t,lang}:{t:ResidencyText;lang:'en'|'fa'|'ru'|'hy'}){
  const listing=useResidencyData<{id:string;event:string;created_at:string;read_at:string|null}[]>('/api/residency/notifications');
  const unread=listing.data?.filter(item=>!item.read_at).map(item=>item.id)??[];
  const labels:Record<string,Parameters<ResidencyText>[0]>={status:'workflow',assignment:'assignment',document:'documents',message:'messages',
    appointment:'appointments',quotation:'quotation',payment:'payment',expiry:'expiry',submission:'submitted',deadline:'due'};
  return <section className="residency-panel"><h2>{t('notifications')}</h2>
    <Load loading={!listing.data} error={listing.error} t={t} retry={listing.refresh}/>
    {listing.data?.length===0&&<Callout>{t('empty')}</Callout>}
    {listing.data?.map(item=><div className="residency-row" key={item.id}>
      <span className={!item.read_at?'font-bold':undefined}>{t(labels[item.event]??'notifications')}</span><bdi>{displayTime(item.created_at,lang)}</bdi>
    </div>)}
    {!!unread.length&&<ActionForm url="/api/residency/notifications/read" label={t('markRead')} t={t} refresh={listing.refresh} payload={()=>({ids:unread})}/>}
  </section>;
}
