import {useEffect,useState} from 'react';
import type {ResidencyText,ResidencyWord} from '../../../i18n/residency';
import type {ResidencyService,ResidencySource,ResidencyRequirement,ResidencyTranslation,ResidencyLanguage} from '../../../types/residency';
import {residencyMutation,useResidencyData} from '../../../services/residency';
import {ActionForm,Callout,Field,languageNames,langs,Load,Pages,useSave} from '../../residency/ResidencyShared';

const emptyTranslation=():ResidencyTranslation=>({fa:'',en:'',ru:'',hy:''});
const blank=():Omit<ResidencyService,'id'|'version'>=>({
  slug:'',status:'draft',category:emptyTranslation(),title:emptyTranslation(),description:emptyTranslation(),details:emptyTranslation(),
  eligibility:emptyTranslation(),process:emptyTranslation(),faq:emptyTranslation(),terms:emptyTranslation(),duration:emptyTranslation(),
  extraCosts:emptyTranslation(),cover:'',featured:false,priority:0,priceMode:'quote',fee:null,governmentEstimate:null,
  consultation:true,sources:[],checklist:[],
});
const source=():ResidencySource=>({url:'',authority:'',reference:'',effectiveDate:'',verifiedOn:'',nextReview:'',conditions:emptyTranslation(),summary:emptyTranslation()});
const requirement=():ResidencyRequirement=>({key:'',required:true,title:emptyTranslation(),instructions:emptyTranslation()});
type ServiceForm=ReturnType<typeof blank>&{id?:string;version?:number};
type TextGroup=[keyof Pick<ResidencyService,'category'|'title'|'description'|'details'|'eligibility'|'process'|'faq'|'terms'|'duration'|'extraCosts'>,ResidencyWord,number,boolean?];
const localizedFields:TextGroup[]=[
  ['category','category',100,true],['title','name',180,true],['description','description',450,true],['details','details',3500],
  ['eligibility','conditions',2500],['process','process',2500],['faq','faq',3500],['terms','terms',2500],['duration','duration',500],['extraCosts','extraCosts',500],
];

export function ResidencyCatalogAdmin({t,lang}:{t:ResidencyText;lang:ResidencyLanguage}){
  const [page,setPage]=useState(1),[selected,select]=useState<ServiceForm|null>(null);
  const listing=useResidencyData<ResidencyService[]>('/api/admin/residency/services?page='+page);
  if(selected)return <ServiceEditor initial={selected} t={t} close={()=>select(null)} finished={()=>{select(null);listing.refresh();}}/>;
  return <section className="residency-panel"><h2>{t('catalog')}</h2>
    <button className="button-primary" onClick={()=>select(blank())}>{t('create')}</button>
    {listing.data?.length===0&&<ActionForm url="/api/admin/residency/services/initial-drafts" label={t('initialDrafts')}
      t={t} refresh={listing.refresh} payload={form=>({confirmed:form.has('confirmed')})}>
      <label className="residency-check"><input type="checkbox" name="confirmed" required/>{t('confirmation')}</label>
    </ActionForm>}
    <Load loading={!listing.data} error={listing.error} t={t} retry={listing.refresh}/>
    {listing.data?.length===0&&<Callout>{t('empty')}</Callout>}
    {listing.data?.map(item=><article className="residency-row" key={item.id}>
      <div><strong>{item.title[lang]}</strong><p>{t(item.status)} · v{item.version}</p></div>
      <button className="button-secondary" onClick={()=>select(item)}>{t('edit')}</button>
    </article>)}
    {(page>1||listing.data?.length===24)&&<Pages t={t} page={page} next={listing.data?.length===24} onPage={setPage}/>}
  </section>;
}
function TranslationFields({t,label,value,max,required,onChange}:{t:ResidencyText;label:ResidencyWord;value:ResidencyTranslation;max:number;required?:boolean;onChange:(value:ResidencyTranslation)=>void}){
  return <fieldset className="residency-grid"><legend>{t(label)}</legend>
    {langs.map(lang=><Field key={lang} title={languageNames[lang]}>
      {max>300?<textarea lang={lang} dir={lang==='fa'?'rtl':'ltr'} value={value[lang]} maxLength={max} required={required}
        onChange={e=>onChange({...value,[lang]:e.target.value})}/>
        :<input lang={lang} dir={lang==='fa'?'rtl':'ltr'} value={value[lang]} maxLength={max} required={required}
          onChange={e=>onChange({...value,[lang]:e.target.value})}/>}
    </Field>)}
  </fieldset>;
}
function ServiceEditor({initial,t,close,finished}:{initial:ServiceForm;t:ResidencyText;close:()=>void;finished:()=>void}){
  const [value,setValue]=useState(initial);
  const [historyPage,setHistoryPage]=useState(1);
  const history=useResidencyData<{version:number;created_at:string;reviewer:string}[]>(initial.id?
    '/api/admin/residency/services/'+initial.id+'/revisions?page='+historyPage:null);
  const dirty=value!==initial;
  useEffect(()=>{
    if(!dirty)return;
    const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};
    window.addEventListener('beforeunload',warn);return ()=>window.removeEventListener('beforeunload',warn);
  },[dirty]);
  const change=<K extends keyof ServiceForm>(key:K,next:ServiceForm[K])=>setValue(previous=>({...previous,[key]:next}));
  const {run,busy,feedback}=useSave(t);
  return <section className="residency-panel"><h2>{t(initial.id?'edit':'create')} · {t('catalog')}</h2>
    {initial.id&&<details><summary>{t('audit')}</summary>
      <Load t={t} loading={!history.data} error={history.error} retry={history.refresh}/>
      <ul>{history.data?.map(item=><li key={item.version}>v{item.version} · {item.reviewer} · <bdi>{item.created_at}</bdi></li>)}</ul>
      {(historyPage>1||history.data?.length===25)&&<Pages t={t} page={historyPage} next={history.data?.length===25} onPage={setHistoryPage}/>}
    </details>}
    <form className="residency-editor" onSubmit={event=>{
      event.preventDefault();
      void run(()=>residencyMutation('/api/admin/residency/services',value,'PUT'),finished);
    }}>
      <div className="residency-grid">
        <Field title={t('slug')}><input value={value.slug} dir="ltr" readOnly={!!initial.id} maxLength={96}
          pattern="[a-z0-9]+(-[a-z0-9]+)*" required onChange={e=>change('slug',e.target.value)}/></Field>
        <Field title={t('workflow')}><select value={value.status} onChange={e=>change('status',e.target.value as ServiceForm['status'])}>
          {(['draft','published','hidden','archived'] as const).map(status=><option key={status} value={status}>{t(status)}</option>)}</select></Field>
        <Field title={t('priority')}><input type="number" min={0} max={1000} value={value.priority} onChange={e=>change('priority',Number(e.target.value))}/></Field>
      </div>
      {localizedFields.map(([field,label,max,required])=><TranslationFields key={field} t={t} label={label} value={value[field]}
        max={max} required={required} onChange={next=>change(field,next)}/>)}
      <fieldset className="residency-grid"><legend>{t('costs')}</legend>
        <Field title={t('priceMode')}><select value={value.priceMode} onChange={e=>{
          const priceMode=e.target.value as ServiceForm['priceMode'];
          setValue(previous=>({...previous,priceMode,fee:priceMode==='free'?0:priceMode==='quote'?null:previous.fee}));
        }}>{(['quote','fixed','starting','free','consultation'] as const).map(mode=><option key={mode} value={mode}>{t(mode)}</option>)}</select></Field>
        <Field title={t('privateFee')}><input type="number" min={0} max={1000000000} value={value.fee??''}
          readOnly={value.priceMode==='free'||value.priceMode==='quote'} onChange={e=>change('fee',e.target.value===''?null:Number(e.target.value))}/></Field>
        <Field title={t('governmentFee')}><input type="number" min={0} max={1000000000} value={value.governmentEstimate??''}
          onChange={e=>change('governmentEstimate',e.target.value===''?null:Number(e.target.value))}/></Field>
      </fieldset>
      <Field title={t('cover')}><input dir="ltr" value={value.cover} maxLength={150} onChange={e=>change('cover',e.target.value)}/></Field>
      <label className="residency-check"><input type="checkbox" checked={value.featured} onChange={e=>change('featured',e.target.checked)}/>{t('featured')}</label>
      <label className="residency-check"><input type="checkbox" checked={value.consultation} onChange={e=>change('consultation',e.target.checked)}/>{t('consultation')}</label>
      <h3>{t('source')}</h3>
      {value.sources.map((item,index)=>{
        const update=(next:ResidencySource)=>change('sources',value.sources.map((row,i)=>i===index?next:row));
        return <fieldset className="residency-editor" key={index}>
          <Field title="URL"><input type="url" dir="ltr" value={item.url} onChange={e=>update({...item,url:e.target.value})} required/></Field>
          <Field title={t('authorityName')}><input value={item.authority} onChange={e=>update({...item,authority:e.target.value})} required/></Field>
          <Field title={t('legalRef')}><input value={item.reference} onChange={e=>update({...item,reference:e.target.value})} required/></Field>
          <div className="residency-grid">
            {([['effectiveDate','effective'],['verifiedOn','verified'],['nextReview','nextReview']] as const).map(([field,label])=><Field key={field} title={t(label)}>
              <input type="date" value={item[field]} required onChange={e=>update({...item,[field]:e.target.value})}/></Field>)}
          </div>
          <TranslationFields t={t} label="description" value={item.summary} max={3000} required onChange={summary=>update({...item,summary})}/>
          <TranslationFields t={t} label="conditions" value={item.conditions} max={1500} onChange={conditions=>update({...item,conditions})}/>
          <button type="button" className="button-secondary" onClick={()=>change('sources',value.sources.filter((_,i)=>i!==index))}>{t('remove')}</button>
        </fieldset>;
      })}
      {value.sources.length<12&&<button type="button" className="button-secondary" onClick={()=>change('sources',[...value.sources,source()])}>{t('add')} · {t('source')}</button>}
      <h3>{t('documents')}</h3>
      {value.checklist.map((item,index)=>{
        const update=(next:ResidencyRequirement)=>change('checklist',value.checklist.map((row,i)=>i===index?next:row));
        return <fieldset className="residency-editor" key={index}>
          <Field title={t('slug')}><input value={item.key} dir="ltr" required pattern="[a-z0-9]+(-[a-z0-9]+)*" onChange={e=>update({...item,key:e.target.value})}/></Field>
          <TranslationFields t={t} label="name" value={item.title} max={180} required onChange={title=>update({...item,title})}/>
          <TranslationFields t={t} label="instructions" value={item.instructions} max={1500} onChange={instructions=>update({...item,instructions})}/>
          <label className="residency-check"><input type="checkbox" checked={item.required} onChange={e=>update({...item,required:e.target.checked})}/>{t('required')}</label>
          <button type="button" className="button-secondary" onClick={()=>change('checklist',value.checklist.filter((_,i)=>i!==index))}>{t('remove')}</button>
        </fieldset>;
      })}
      {value.checklist.length<25&&<button type="button" className="button-secondary" onClick={()=>change('checklist',[...value.checklist,requirement()])}>{t('add')} · {t('documents')}</button>}
      {feedback}<div className="residency-actions">
        <button className="button-primary" disabled={busy}>{t('save')}</button>
        <button type="button" className="button-secondary" onClick={()=>{if(!dirty||window.confirm(t('confirmation')))close();}}>{t('back')}</button>
      </div>
    </form>
  </section>;
}
