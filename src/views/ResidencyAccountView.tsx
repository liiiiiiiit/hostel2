import {useEffect,useRef,useState} from 'react';
import {useLanguage} from '../context/LanguageContext';
import {residencyText,type ResidencyText} from '../i18n/residency';
import type {User} from '../types';
import {residencyIntakeStatuses,type ResidencyIntake,type ResidencyLanguage,type ResidencyService} from '../types/residency';
import {residencyMutation,useResidencyData} from '../services/residency';
import {ActionForm,Callout,Field,IntakeSummary,LanguageSelect,Load,useSave,displayTime,yerevanTimestamp,type CaseDetail,type Navigate} from '../components/residency/ResidencyShared';
import {ResidencyCases,ResidencyNotifications,ResidencyOverview} from '../components/residency/ResidencyCases';
import './residency.css';

export function ResidencyAccountView({user,mode,initialSlug,onNavigate,onSignIn}:{user:User|null;mode:'applicant'|'specialist';initialSlug:string;onNavigate:Navigate;onSignIn:()=>void}){
  const {currentLang:lang}=useLanguage(),t=residencyText(lang);
  const access=useResidencyData<{verified:boolean;applications:boolean;specialist:boolean}>(user?'/api/residency/access':null);
  const [tab,setTab]=useState(initialSlug?'apply':'overview'),[draft,setDraft]=useState<CaseDetail>();
  const [rev,setRevision]=useState(0);
  const nav=mode==='applicant'?['overview','apply','notifications','reminders','privacy'] as const:['overview','appointments','availability','notifications'] as const;
  const available=mode==='applicant'||access.data?.specialist;
  return <div className="page-shell residency-shell">
    <h1 className="residency-heading">{t(mode==='applicant'?'applicant':'specialist')}</h1>
    <aside className="residency-disclaimer">{t('disclaimer')}</aside>
    {!user?<button className="button-primary justify-self-start" onClick={onSignIn}>{t('signIn')}</button>
      :<Load loading={!access.data} error={access.error} t={t} retry={access.refresh}/>}
    {access.data&&!access.data.verified&&<section className="residency-panel"><Callout>{t('verify')}</Callout>
      <button className="button-secondary" onClick={()=>onNavigate('account')}>{t('details')}</button></section>}
    {access.data?.verified&&!available&&<Callout>{t('unavailable')}</Callout>}
    {access.data?.verified&&available&&<>
      <nav className="residency-tabs" aria-label={t(mode==='applicant'?'applicant':'specialist')}>{nav.map(item=><button type="button"
        className="button-secondary" aria-current={tab===item?'page':undefined} onClick={()=>{setDraft(undefined);setTab(item);}} key={item}>{t(item)}</button>)}</nav>
      <div className="residency-actions">
        {mode==='applicant'&&access.data.specialist&&<button className="button-secondary" onClick={()=>onNavigate('residency-specialist')}>{t('specialist')}</button>}
        {mode==='specialist'&&<button className="button-secondary" onClick={()=>onNavigate('residency-applicant')}>{t('applicant')}</button>}
      </div>
      {tab==='overview'&&<><ResidencyOverview key={'summary-'+rev} mode={mode}/>
        <ResidencyCases key={rev} mode={mode} onEdit={value=>{setDraft(value);setTab('apply');}}/></>}
      {tab==='appointments'&&<ResidencyOverview mode={mode} calendarOnly/>}
      {tab==='apply'&&(access.data.applications
        ?<ApplicationForm key={draft?.id??initialSlug} existing={draft} initialSlug={initialSlug} user={user!} lang={lang} t={t}
          onNavigate={onNavigate} done={()=>{setRevision(rev+1);setTab('overview');setDraft(undefined);}}/>
        :<Callout>{t('unavailable')}</Callout>)}
      {tab==='availability'&&<Availability t={t} lang={lang}/>}
      {tab==='notifications'&&<ResidencyNotifications lang={lang} t={t}/>}
      {tab==='reminders'&&<Reminders t={t}/>}
      {tab==='privacy'&&<section className="residency-panel"><h2>{t('privacy')}</h2><p>{t('privacyNotice')}</p>
        <ActionForm url="/api/residency/privacy" label={t('send')} t={t} payload={data=>({kind:data.get('kind')})}>
          <Field title={t('privacy')}><select name="kind">
            {(['access','correction','deletion'] as const).map(value=><option value={value} key={value}>{t(value)}</option>)}
          </select></Field>
        </ActionForm></section>}
    </>}
  </div>;
}

function Availability({t,lang}:{t:ResidencyText;lang:ResidencyLanguage}){
  const url='/api/residency/specialist/availability';
  const data=useResidencyData<{id:string;starts_at:string;ends_at:string}[]>(url);
  return <section className="residency-panel"><h2>{t('availability')} · {t('time')}</h2>
    <Load loading={!data.data} error={data.error} t={t} retry={data.refresh}/>
    {data.data?.map(item=><article className="residency-row" key={item.id}>
      <p>{displayTime(item.starts_at,lang)} · {displayTime(item.ends_at,lang)}</p>
      <ActionForm url={url+'/'+item.id+'/remove'} label={t('remove')} t={t} refresh={data.refresh} payload={()=>({})}/>
    </article>)}
    <ActionForm url={url} label={t('save')} t={t} refresh={data.refresh}
      payload={data=>({startsAt:yerevanTimestamp(String(data.get('starts'))),endsAt:yerevanTimestamp(String(data.get('ends')))})}>
      <Field title={t('starts')}><input type="datetime-local" name="starts" required/></Field>
      <Field title={t('ends')}><input type="datetime-local" name="ends" required/></Field>
    </ActionForm>
  </section>;
}

function Reminders({t}:{t:ResidencyText}){
  const data=useResidencyData<{expires_on:string;notify_on:string}[]>('/api/residency/reminders');
  return <section className="residency-panel"><h2>{t('reminders')}</h2>
    <Load loading={!data.data} error={data.error} t={t} retry={data.refresh}/>
    {data.data?.map(item=><p key={item.notify_on}><bdi>{item.notify_on}</bdi></p>)}
    <ActionForm url="/api/residency/reminders" label={t('save')} t={t} refresh={data.refresh} payload={form=>({
      expiry:form.get('expiry')||null,optIn:form.has('optIn'),
    })}>
      <Field title={t('expiry')}><input type="date" name="expiry" defaultValue={data.data?.[0]?.expires_on??''}/></Field>
      <label className="residency-check"><input name="optIn" type="checkbox" defaultChecked={!!data.data?.length}/>{t('optIn')}</label>
    </ActionForm>
  </section>;
}

function ApplicationForm({existing,initialSlug,user,lang,t,onNavigate,done}:{existing?:CaseDetail;initialSlug:string;user:User;lang:ResidencyLanguage;t:ResidencyText;onNavigate:Navigate;done:()=>void}){
  const [workflow,setWorkflow]=useState<'service'|'information'|'submit'>(existing?'information':'service');
  const [circumstances,setCircumstances]=useState(existing?.circumstances??'');
  const [intake,setIntake]=useState<ResidencyIntake>(existing?.intake??{fullName:user.name});
  const updateIntake=<K extends keyof ResidencyIntake,>(key:K,value:ResidencyIntake[K])=>{
    setIntake(previous=>({...previous,[key]:value}));setChanged(true);
  };
  const [language,setLanguage]=useState(existing?.language??lang),[method,setMethod]=useState(existing?.consultation??'online');
  const [serviceId,setServiceId]=useState(''),[notice,setNotice]=useState(false),[changed,setChanged]=useState(false);
  const [saved,setSaved]=useState<{id:string;version:number;reference:string}|undefined>(existing);
  const [submitted,setSubmitted]=useState('');
  const catalog=useResidencyData<ResidencyService[]>(existing?null:'/api/residency/services');
  const linked=useResidencyData<ResidencyService>(!existing&&initialSlug?'/api/residency/services/'+encodeURIComponent(initialSlug):null);
  const requestId=useRef<string|null>(null),heading=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{heading.current?.focus();},[workflow]);
  useEffect(()=>{
    if(!changed)return;
    const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};
    window.addEventListener('beforeunload',warn);return ()=>window.removeEventListener('beforeunload',warn);
  },[changed]);
  const {run,busy,feedback}=useSave(t);
  const options=linked.data&&!catalog.data?.some(item=>item.id===linked.data?.id)?[linked.data,...catalog.data??[]]:catalog.data??[];
  const selected=serviceId||linked.data?.id||'';
  const selectedService=options.find(item=>item.id===selected);
  const save=async()=>{
    const input={circumstances,language,consultation:method,intake:{
      ...intake,contactPhone:method==='phone'?intake.contactPhone?.trim()||undefined:undefined,
    }};
    if(saved){
      if(!changed)return saved;
      await residencyMutation('/api/residency/cases/'+saved.id+'/draft',{...input,version:saved.version},'PUT');
      const next={...saved,version:saved.version+1};setSaved(next);setChanged(false);return next;
    }
    requestId.current??=crypto.randomUUID();
    const next=await residencyMutation<NonNullable<typeof saved>>('/api/residency/applications',{...input,serviceId:selected,requestId:requestId.current});
    setSaved(next);setChanged(false);return next;
  };
  return <section className="residency-panel">
    <h2 tabIndex={-1} ref={heading}>{t(submitted?'submitted':workflow==='service'?'requestedService':workflow==='information'?'intakeHeading':'terms')}</h2>
    {submitted?<><Callout>{t('caseRef')} <bdi>{submitted}</bdi></Callout><button className="button-primary" onClick={done}>{t('applicant')}</button></>:
      <form className="residency-form" onSubmit={event=>{
        event.preventDefault();
        if(workflow==='service'){setWorkflow('information');return;}
        if(workflow==='information'){void run(save,()=>setWorkflow('submit'));return;}
        void run(async()=>{
          const item=await save();
          const result=await residencyMutation<{reference:string}>('/api/residency/cases/'+item.id+'/submit',{
            version:item.version,notice:'residency-2026-12-18-v1',accepted:notice,
          });
          return result.reference;
        },setSubmitted);
      }}>
        {workflow==='service'&&<>
          <Load loading={!catalog.data} error={catalog.error} t={t} retry={catalog.refresh}/>
          <Field title={t('requestedService')}><select value={selected} required onChange={e=>{setServiceId(e.target.value);setChanged(true);}}>
            <option disabled value="">{t('choose')}</option>{options.map(item=><option key={item.id} value={item.id}>{item.title[lang]}</option>)}</select></Field>
        </>}
        {workflow==='information'&&<>
          <p><bdi>{user.email}</bdi></p><p>{t('privacyNotice')}</p><p>{t('intakePrivacy')}</p>
          <Field title={t('fullName')}><input autoComplete="name" value={intake.fullName??''} maxLength={120} required onChange={e=>updateIntake('fullName',e.target.value)}/></Field>
          <Field title={t('nationality')}><input value={intake.nationality??''} maxLength={120} required onChange={e=>updateIntake('nationality',e.target.value)}/></Field>
          <Field title={t('currentCountry')}><input autoComplete="country-name" value={intake.currentCountry??''} maxLength={120} required onChange={e=>updateIntake('currentCountry',e.target.value)}/></Field>
          <Field title={t('permitStatus')}><select required value={intake.permitStatus??''} onChange={e=>updateIntake('permitStatus',residencyIntakeStatuses.find(value=>value===e.target.value))}>
            <option value="" disabled>{t('choose')}</option>
            {residencyIntakeStatuses.map(value=><option key={value} value={value}>{t(value)}</option>)}
          </select></Field>
          <Field title={t('intakeDeadline')}><input type="date" value={intake.deadline??''} onChange={e=>updateIntake('deadline',e.target.value||undefined)}/></Field>
          <Field title={t('circumstances')}><textarea value={circumstances} maxLength={3000} required onChange={e=>{setCircumstances(e.target.value);setChanged(true);}}/></Field>
          <Field title={t('method')}><select value={method} onChange={e=>{setMethod(e.target.value);setChanged(true);}}>
            {(['online','phone','in_person'] as const).map(value=><option value={value} key={value}>{t(value)}</option>)}</select></Field>
          {method==='phone'&&<Field title={t('intakePhone')}><input type="tel" autoComplete="tel" dir="ltr" value={intake.contactPhone??''} maxLength={32} required onChange={e=>updateIntake('contactPhone',e.target.value)}/></Field>}
          <Field title={t('language')}><LanguageSelect value={language} onChange={value=>{setLanguage(value);setChanged(true);}}/></Field>
        </>}
        {workflow==='submit'&&<>
          <p>{existing?.title[lang]??selectedService?.title[lang]} · <bdi>{user.email}</bdi></p>
          <IntakeSummary intake={{...intake,contactPhone:method==='phone'?intake.contactPhone:undefined}} t={t}/>
          <p className="whitespace-pre-wrap break-words">{circumstances}</p>
          {selectedService?.terms[lang]&&<p>{selectedService.terms[lang]}</p>}<p>{t('privacyNotice')}</p>
          <div className="residency-actions">
            <a href={'/'+lang+'/rules'} target="_blank" rel="noreferrer">{t('terms')}</a>
            <a href={'/'+lang+'/privacy'} target="_blank" rel="noreferrer">{t('privacy')}</a>
          </div>
          <label className="residency-check"><input type="checkbox" required checked={notice} onChange={event=>setNotice(event.target.checked)}/>{t('consent')}</label>
        </>}
        {feedback}
        <div className="residency-actions">
          <button type="submit" className="button-primary" disabled={busy}>{t(workflow==='submit'?'submit':'next')}</button>
          {workflow==='information'&&<button type="button" className="button-secondary" disabled={busy} onClick={()=>void run(save,done)}>{t('saveDraft')}</button>}
          {workflow==='submit'&&<button type="button" className="button-secondary" disabled={busy} onClick={()=>setWorkflow('information')}>{t('back')}</button>}
          {workflow==='service'&&<button type="button" className="button-secondary" onClick={()=>onNavigate('residency')}>{t('catalog')}</button>}
        </div>
      </form>}
  </section>;
}
