import {useState} from 'react';
import {useLanguage} from '../../../context/LanguageContext';
import {residencyText,type ResidencyWord,type ResidencyText} from '../../../i18n/residency';
import {useResidencyData} from '../../../services/residency';
import {residencyFlagDefaults,type ResidencyFlags} from '../../../types/residency';
import {ResidencyCases,ResidencyOverview} from '../../residency/ResidencyCases';
import {ActionForm,Callout,Field,languageNames,langs,Load,Pages,Reason} from '../../residency/ResidencyShared';
import {ResidencyCatalogAdmin} from './ResidencyCatalogAdmin';
import '../../../views/residency.css';

const base='/api/admin/residency';
const pages=['overview','catalog','specialists','assessment','settings','audit','privacy'] as const;
type Specialist={user_id:string;email:string;name:string;active:number;languages:string;specialization:string;qualifications:string;workload_limit:number;assigned:number};
export function ResidencyAdmin(){
  const {currentLang:lang}=useLanguage(),t=residencyText(lang);
  const [tab,setTab]=useState<typeof pages[number]>('overview');
  return <div className="residency-shell">
    <nav className="residency-tabs" aria-label={t('admin')}>{pages.map(page=><button key={page} type="button" className="button-secondary"
      aria-current={tab===page?'page':undefined} onClick={()=>setTab(page)}>{t(page)}</button>)}</nav>
    {tab==='overview'&&<><ResidencyOverview mode="admin"/><ResidencyCases mode="admin"/></>}
    {tab==='catalog'&&<ResidencyCatalogAdmin t={t} lang={lang}/>}
    {tab==='assessment'&&<AssessmentEditor t={t}/>}
    {tab==='settings'&&<Settings t={t}/>}
    {tab==='specialists'&&<Specialists t={t}/>}
    {tab==='audit'&&<Records t={t} type="audit"/>}
    {tab==='privacy'&&<Records t={t} type="privacy"/>}
  </div>;
}
function AssessmentEditor({t}:{t:ResidencyText}){
  const data=useResidencyData<{config:unknown;version:number}>(base+'/assessment');
  return <section className="residency-panel"><h3>{t('assessment')}</h3>
    <Load loading={!data.data} error={data.error} t={t} retry={data.refresh}/>
    {data.data&&<ActionForm key={data.data.version} url={base+'/assessment'} method="PUT" t={t} label={t('save')} refresh={data.refresh}
      payload={form=>({config:JSON.parse(String(form.get('config'))),version:data.data?.version,reason:form.get('reason')})}>
      <p>{t('assessmentNote')}</p>
      <Field title={t('settings')+' · JSON'}><textarea className="font-mono" dir="ltr" name="config" rows={10} defaultValue={JSON.stringify(data.data.config,null,2)} required/></Field>
      <Reason t={t}/>
    </ActionForm>}
  </section>;
}
function Settings({t}:{t:ResidencyText}){
  const data=useResidencyData<{flags:ResidencyFlags;version:number;casesReady:boolean;documentsReady:boolean}>(base+'/settings');
  const labels:Record<keyof ResidencyFlags,ResidencyWord>={publicPages:'catalog',applications:'applicant',specialists:'specialist',
    documents:'documents',scheduling:'appointments',finance:'finance',email:'notifications'};
  const names=Object.keys(residencyFlagDefaults) as (keyof ResidencyFlags)[];
  return <section className="residency-panel"><h3>{t('settings')}</h3><Load loading={!data.data} error={data.error} t={t} retry={data.refresh}/>
    {data.data&&<><Callout>{t('readiness')}</Callout>
      <ActionForm key={data.data.version} url={base+'/settings'} method="PUT" label={t('save')} t={t} refresh={data.refresh} payload={form=>({
        flags:Object.fromEntries(names.map(name=>[name,form.has(name)])),version:data.data?.version,
        reason:form.get('reason'),confirmed:form.has('confirmed'),
      })}>
        {names.map(name=><label className="residency-check" key={name}>
          <input name={name} type="checkbox" defaultChecked={data.data?.flags[name]}/>{t(labels[name])}
        </label>)}
        <Reason t={t} confirm/>
      </ActionForm></>}
  </section>;
}
function Specialists({t}:{t:ResidencyText}){
  const [page,setPage]=useState(1),[selected,select]=useState<Specialist|null>(null);
  const data=useResidencyData<Specialist[]>(base+'/specialists?page='+page);
  return <section className="residency-panel"><h3>{t('specialists')}</h3>
    <Load loading={!data.data} error={data.error} t={t} retry={data.refresh}/>
    {data.data?.map(row=><article className="residency-row" key={row.user_id}>
      <p>{row.name} · <bdi>{row.email}</bdi> · {row.assigned}/{row.workload_limit}</p>
      <button type="button" className="button-secondary" onClick={()=>select(row)}>{t('edit')}</button>
    </article>)}
    {(page>1||data.data?.length===25)&&<Pages t={t} page={page} next={data.data?.length===25} onPage={setPage}/>}
    {selected&&<button type="button" className="button-secondary" onClick={()=>select(null)}>{t('create')}</button>}
    <ActionForm key={selected?.user_id??'new'} url={base+'/specialists'} method="PUT" label={t('save')} t={t} refresh={data.refresh}
      payload={form=>({userId:form.get('who'),active:form.has('active'),languages:form.getAll('language'),specialization:form.get('category'),
        qualifications:form.get('qualifications'),limit:Number(form.get('limit')),reason:form.get('reason'),confirmed:form.has('confirmed')})}>
      <Field title={t('specialistId')}><input name="who" required maxLength={150} dir="ltr" defaultValue={selected?.email} readOnly={!!selected}/></Field>
      <Field title={t('category')}><input name="category" maxLength={300} defaultValue={selected?.specialization}/></Field>
      <Field title={t('qualifications')}><input name="qualifications" maxLength={500} defaultValue={selected?.qualifications}/></Field>
      <Field title={t('workload')}><input name="limit" type="number" min={1} max={200} defaultValue={selected?.workload_limit??15} required/></Field>
      <div className="residency-actions">{langs.map(lang=><label className="residency-check" key={lang}>
        <input name="language" value={lang} type="checkbox" defaultChecked={!!selected&&JSON.parse(selected.languages).includes(lang)}/>{languageNames[lang]}
      </label>)}</div>
      <label className="residency-check"><input name="active" type="checkbox" defaultChecked={!selected||!!selected.active}/>{t('active')}</label>
      <Reason t={t} confirm/>
    </ActionForm>
  </section>;
}
function Records({t,type}:{t:ResidencyText;type:'audit'|'privacy'}){
  const [page,setPage]=useState(1);
  const data=useResidencyData<{id?:string;sequence?:number;kind:string;detail?:string;email?:string;created_at:string;resolved_at?:string|null}[]>(base+'/'+type+'?page='+page);
  return <section className="residency-panel"><h3>{t(type)}</h3><Load loading={!data.data} error={data.error} t={t} retry={data.refresh}/>
    {data.data?.length===0&&<Callout>{t('empty')}</Callout>}
    {data.data?.map(item=><article className="residency-row" key={item.id??item.sequence}>
      <div><strong>{item.kind}</strong> · <bdi>{item.created_at}</bdi><p>{item.detail??item.email}</p></div>
      {type==='privacy'&&!item.resolved_at&&<details><summary>{t('completed')}</summary>
        <ActionForm url={base+'/privacy/'+item.id+'/resolve'} label={t('save')} t={t} refresh={data.refresh}
          payload={form=>({reason:form.get('reason'),confirmed:form.has('confirmed')})}><Reason t={t} confirm/></ActionForm></details>}
    </article>)}
    {(page>1||data.data?.length===25)&&<Pages t={t} page={page} next={data.data?.length===25} onPage={setPage}/>}
  </section>;
}
