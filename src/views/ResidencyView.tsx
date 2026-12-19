import { useEffect,useState } from 'react';
import { ArrowUpRight, FileCheck2, Landmark, MessageCircle, ShieldCheck } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { residencyText } from '../i18n/residency';
import type { AssessmentField, ResidencyService } from '../types/residency';
import {residencyMutation,useResidencyData} from '../services/residency';
import {Callout,Field,Load,money,Pages,useSave,type Navigate} from '../components/residency/ResidencyShared';
import './residency.css';

export function ResidencyView({slug,catalogEnabled,onNavigate,onCatalog}:{slug?:string;catalogEnabled?:boolean;onNavigate:Navigate;onCatalog:(catalog:ResidencyService[])=>void}){
  const {currentLang:lang}=useLanguage(),t=residencyText(lang),[page,setPage]=useState(1);
  const [matches,setMatches]=useState<{slug:string;title:string;sources:string[]}[]|null>(null);
  const [answers,setAnswers]=useState<Record<string,string>>({});
  const assessment=useResidencyData<{fields:AssessmentField[]}>(catalogEnabled&&!slug?'/api/residency/assessment':null);
  const visible:AssessmentField[]=[];
  const effective:Record<string,string>={};
  for(const field of assessment.data?.fields??[]) {
    if(field.visibleWhen&&effective[field.visibleWhen.field]!==field.visibleWhen.option)continue;
    visible.push(field);
    if(Object.hasOwn(answers,field.key)&&answers[field.key])Object.defineProperty(effective,field.key,{value:answers[field.key],enumerable:true});
  }
  const listing=useResidencyData<ResidencyService[]>(catalogEnabled&&!slug?'/api/residency/services?page='+page:null);
  const detail=useResidencyData<ResidencyService>(catalogEnabled&&slug?'/api/residency/services/'+encodeURIComponent(slug):null);
  const {run,busy,feedback}=useSave(t);
  const service=detail.data, records=listing.data;
  useEffect(()=>{if(slug&&service)onCatalog([service]);else if(!slug&&records)onCatalog(records);},[slug,service,records,onCatalog]);
  const open=(item:ResidencyService)=>onNavigate('residency-detail',{slug:item.slug});
  const apply=(item?:ResidencyService)=>onNavigate('residency-applicant',item?{serviceSlug:item.slug}:{});
  const moneyCopy=(item:ResidencyService)=>item.priceMode==='quote'||item.fee===null?t('quote'):item.priceMode==='free'?t('free')
    :(item.priceMode==='starting'?t('starting')+' ':'')+money(item.fee,lang);
  return <div className="page-shell residency-shell">
    <section className="residency-hero">
      <div className="residency-hero-icon"><Landmark aria-hidden="true" size={38}/></div>
      <h1>{service?.title[lang]??t('title')}</h1>
      <p>{service?.description[lang]??t('overviewIntro')}</p>
      {catalogEnabled&&(!slug||service)&&<div className="residency-actions">
        <button className="button-primary" onClick={()=>apply(service)}>{t('apply')}<ArrowUpRight size={17} aria-hidden="true"/></button>
        <button className="button-secondary" onClick={()=>onNavigate(slug?'residency':'residency-applicant')}>{t(slug?'catalog':'applicant')}</button>
      </div>}
    </section>
    <aside className="residency-disclaimer"><ShieldCheck aria-hidden="true" size={21}/><p>{t('disclaimer')}</p></aside>
    {catalogEnabled===false?<section className="residency-panel" aria-label={t('catalog')}>
      <p>{t('catalogUnavailable')}</p>
    </section>:catalogEnabled===undefined?<Callout>{t('loading')}</Callout>:slug?<><Load loading={!service} error={detail.error} t={t} retry={detail.refresh}/>{service&&<>
      <div className="residency-grid">
        <section className="residency-panel">
          {service.cover&&<img className="residency-cover" src={service.cover} alt="" loading="lazy"/>}
          <h2>{t('details')}</h2><p>{service.details[lang]}</p>
          {([['eligibility','conditions'],['process','process'],['duration','duration'],['faq','faq'],['terms','terms']] as const)
            .map(([field,label])=>service[field][lang]&&<div key={field}><h3>{t(label)}</h3><p className="whitespace-pre-line">{service[field][lang]}</p></div>)}
        </section>
        <section className="residency-panel">
          <h2>{t('costs')}</h2><p>{t('privateFee')} · {moneyCopy(service)}</p>
          {service.governmentEstimate!==null&&<p>{t('governmentFee')} · {money(service.governmentEstimate,lang)}</p>}
          {service.extraCosts[lang]&&<p>{service.extraCosts[lang]}</p>}<p>{t('estimate')}</p>
          {service.checklist.length>0&&<><h3>{t('documents')}</h3><ul>{service.checklist.map(item=><li key={item.key}>{item.title[lang]} · {t(item.required?'required':'optional')}</li>)}</ul></>}
          {service.consultation&&<button className="button-secondary" onClick={()=>apply(service)}>{t('consultation')}</button>}
        </section>
      </div>
      <section className="residency-panel"><h2>{t('source')}</h2>
        {service.sources.map((source,index)=><article key={source.url+index}><a href={source.url} target="_blank" rel="noreferrer">{source.authority} · {source.reference}</a>
          <p>{source.summary[lang]}</p>{source.conditions[lang]&&<p>{source.conditions[lang]}</p>}
          <p>{t('verified')} <bdi>{source.verifiedOn}</bdi> · {t('effective')} <bdi>{source.effectiveDate}</bdi></p></article>)}
      </section>
    </>}</>:<>
      <section className="residency-panel"><h2>{t('catalog')}</h2>
        <Load loading={!records} error={listing.error} t={t} retry={listing.refresh}/>
        {records&&(!records.length?<Callout>{t('empty')}</Callout>:<div className="residency-grid">
          {[...records].sort((a,b)=>Number(b.featured)-Number(a.featured)).map(item=><article className="residency-card" key={item.id}>
            {item.cover&&<img className="residency-cover" src={item.cover} alt="" loading="lazy"/>}
            <p>{item.category[lang]}</p><h3>{item.title[lang]}</h3><p>{item.description[lang]}</p>
            <p>{t('privateFee')} · {moneyCopy(item)}</p>
            <a className="button-secondary" href={`/${lang}/residency/${item.slug}`} onClick={event=>{if(!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){event.preventDefault();open(item);}}}>{t('details')}</a>
          </article>)}</div>)}
        {(page>1||records?.length===24)&&<Pages t={t} page={page} next={records?.length===24} onPage={setPage}/>}
      </section>
      {!!records?.length&&<section className="residency-panel"><h2>{t('assessment')}</h2><p>{t('assessmentNote')}</p>
        <form className="residency-form" onSubmit={event=>{event.preventDefault();const purpose=new FormData(event.currentTarget).get('purpose');
          void run(()=>residencyMutation<NonNullable<typeof matches>>('/api/residency/assessment',{purpose,language:lang,answers:effective}),setMatches);}}>
          <Field title={t('category')}><select name="purpose" required defaultValue=""><option value="" disabled>{t('choose')}</option>
            {[...new Set(records.map(item=>item.category[lang]))].map(value=><option key={value}>{value}</option>)}</select></Field>
          {visible.map(field=><Field key={field.key} title={field.label[lang]}>
            <select value={Object.hasOwn(answers,field.key)?answers[field.key]:''} required={field.required}
              onChange={event=>{setMatches(null);setAnswers({...answers,[field.key]:event.target.value});}}>
              <option value="">{t('choose')}</option>{field.options.map(option=><option key={option.key} value={option.key}>{option.label[lang]}</option>)}
            </select>
          </Field>)}
          <button className="button-secondary" disabled={busy}>{t('assessment')}</button></form>
        {matches?<ul>{matches.map(item=><li key={item.slug}><button className="residency-link" onClick={()=>onNavigate('residency-detail',{slug:item.slug})}>{item.title}</button></li>)}</ul>:feedback}
      </section>}
    </>}
    <div className="residency-actions">
      <button className="button-secondary" onClick={()=>onNavigate('guide')}><FileCheck2 size={16} aria-hidden="true"/>{t('guides')}</button>
      <button className="button-secondary" onClick={()=>onNavigate('contact')}><MessageCircle size={16} aria-hidden="true"/>{t('contact')}</button>
      <button className="button-secondary" onClick={()=>onNavigate('privacy')}>{t('privacy')}</button>
      <button className="button-secondary" onClick={()=>onNavigate('rules')}>{t('terms')}</button>
    </div>
  </div>;
}
