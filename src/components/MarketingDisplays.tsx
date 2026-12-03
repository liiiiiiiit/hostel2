import {useEffect,useRef,useState,type CSSProperties} from 'react';
import type {AppLanguage} from '../types';
import {campaignPages,type MarketingPage,type Placement,type PublicCampaign} from '../types/marketing';
import {marketingText,marketingPageLabels} from '../i18n/marketing';
import {browserPath} from '../utils/public-routes';

export const eligiblePage=(page:string):page is MarketingPage=>campaignPages.includes(page as MarketingPage);
export function usePublicCampaigns(page:string,listing:string,language:AppLanguage,enabled:boolean){
 const key=enabled&&eligiblePage(page)?JSON.stringify([page,listing,language]):'';
 const [result,setResult]=useState<{key:string;campaigns:PublicCampaign[]}>({key:'',campaigns:[]}),[now,setNow]=useState(Date.now());
 useEffect(()=>{if(!key)return;const controller=new AbortController();let running=false;
  const load=async()=>{if(running||controller.signal.aborted)return;running=true;try{const q=new URLSearchParams({page,listing,language});const r=await fetch('/api/marketing?'+q,{cache:'no-store',signal:controller.signal});if(!r.ok)throw Error('Unavailable');const campaigns=await r.json();if(!controller.signal.aborted){setNow(Date.now());setResult({key,campaigns:Array.isArray(campaigns)?campaigns:[]});}}catch{if(!controller.signal.aborted)setResult({key,campaigns:[]});}finally{running=false;}};
  void load();const refresh=setInterval(load,30000);const visible=()=>{if(!document.hidden)void load();};document.addEventListener('visibilitychange',visible);return()=>{controller.abort();clearInterval(refresh);document.removeEventListener('visibilitychange',visible);};
 },[key,page,listing,language]);
 // Do not rerender the application every second; only the displayed countdown
 // owns a ticking clock. Schedule the next actual expiration of a campaign.
 useEffect(()=>{if(result.key!==key)return;const next=Math.min(...result.campaigns.map(c=>Date.parse(c.end)).filter(end=>end>now));if(!Number.isFinite(next))return;const timer=setTimeout(()=>setNow(Date.now()),Math.max(0,Math.min(2147483647,next-Date.now()+10)));return()=>clearTimeout(timer);},[result,key,now]);
 return result.key===key?result.campaigns.filter(c=>Date.parse(c.end)>now):[];
}
export function useMobile(){const [mobile,setMobile]=useState(()=>typeof window!=='undefined'&&typeof window.matchMedia==='function'&&window.matchMedia('(max-width:767px)').matches);useEffect(()=>{const mq=window.matchMedia('(max-width:767px)'),update=()=>setMobile(mq.matches);mq.addEventListener('change',update);return()=>mq.removeEventListener('change',update);},[]);return mobile;}
export function preferredCampaign(campaigns:PublicCampaign[],placement:Placement,mobile:boolean){return campaigns.find(c=>c.placements.includes(placement)&&(mobile?c.mobile:c.desktop));}
function Countdown({end,language}:{end:string;language:AppLanguage}){const [now,setNow]=useState(Date.now()),t=marketingText(language);useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[]);let n=Math.max(0,Math.floor((Date.parse(end)-now)/1000));const values=[Math.floor(n/86400),Math.floor(n/3600)%24,Math.floor(n/60)%60,n%60];return <span className="promotion-countdown" aria-live="off" aria-label={t.countdown}>{values.map((v,i)=><span key={i}><b>{String(v).padStart(2,'0')}</b> {t[(['days','hours','minutes','seconds'] as const)[i]]}</span>)}</span>;}
export function CampaignCreative({campaign:c,language,placement='banner',onNavigate,preview=false}:{campaign:PublicCampaign;language:AppLanguage;placement?:Placement;onNavigate?:(page:string)=>void;preview?:boolean}){
 const t=marketingText(language),content=c.content,compact=placement==='announcement',style={'--promo-bg':c.background,'--promo-text':c.color,'--promo-radius':c.radius+'px','--promo-overlay':c.overlay/100,'--promo-position':c.position,textAlign:c.alignment} as CSSProperties;
 const copy=compact?content.announcement||content.title:placement==='popup'?content.popup||content.description:content.banner||content.description;
 return <section data-testid={'campaign-'+placement} className={'promotion-creative promotion-'+placement+' promotion-size-'+c.size+' promotion-align-'+c.alignment} dir={language==='fa'?'rtl':'ltr'} style={style} aria-label={content.title||t.campaigns}>
  {!compact&&(c.image||c.mobileImage)&&<div className="promotion-picture"><picture>{c.mobileImage&&<source media="(max-width: 767px)" srcSet={c.mobileImage}/>}<img src={c.image||c.mobileImage} alt={content.alt} loading="lazy"/></picture></div>}
  <div className="promotion-body">{c.decorations&&!compact&&<span className="promotion-decoration" aria-hidden="true">✦ ❄ ✦</span>}{compact?<strong>{copy}</strong>:<><h2>{content.title}</h2>{content.subtitle&&<p className="promotion-subtitle">{content.subtitle}</p>}{copy&&<p>{copy}</p>}</>}
   {c.coupon&&<div className="promotion-offer"><strong>{c.coupon.percent}% · {t.offer}</strong> <code dir="ltr">{c.coupon.code}</code>{compact&&<span className="text-sm">{(c.coupon.selectedHostels||c.coupon.selectedRooms)?t.selected+" · ":""}{c.coupon.requiresAccount?t.accountRequired+" · ":""}{c.coupon.minimum>0?t.minimum+": "+c.coupon.minimum+" AMD":""}</span>}{!compact&&<div className="promotion-conditions">{c.coupon.minimum>0&&<span>{t.minimum}: {c.coupon.minimum.toLocaleString(language)} AMD</span>}{c.coupon.minimumNights>1&&<span>{t.minNights}: {c.coupon.minimumNights}</span>}{(c.coupon.selectedHostels||c.coupon.selectedRooms)&&<span>{t.selected}</span>}{c.coupon.requiresAccount&&<span>{t.accountRequired}</span>}{c.coupon.stayFrom&&<span>{t.stayFrom}: {c.coupon.stayFrom}</span>}{c.coupon.stayUntil&&<span>{t.stayUntil}: {c.coupon.stayUntil}</span>}<span>{t.noStack}</span></div>}</div>}
   {content.terms&&!compact&&<details><summary>{t.terms}</summary><p>{content.terms}</p></details>}{c.countdown&&!compact&&c.end&&<Countdown end={c.end} language={language}/>}
   {content.cta&&(preview?<span className="promotion-cta">{content.cta}</span>:<a className="promotion-cta" href={browserPath(c.destination,{},language,{hostels:[],rentals:[],articles:[]})} onClick={e=>{if(onNavigate&&e.button===0&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){e.preventDefault();onNavigate(c.destination);}}}>{content.cta}</a>)}
  </div>
 </section>;
}
export function CampaignStrip({campaigns,placement,language,onNavigate}:{campaigns:PublicCampaign[];placement:Placement;language:AppLanguage;onNavigate:(page:string)=>void}){const mobile=useMobile(),preferred=preferredCampaign(campaigns,placement,mobile),actual=placement==='booking'&&!preferred?'banner':placement,c=preferred??(placement==='booking'?preferredCampaign(campaigns,'banner',mobile):undefined);return c?<div className={actual==='announcement'?'promotion-strip':'promotion-slot'}><CampaignCreative campaign={c} placement={actual} language={language} onNavigate={onNavigate}/></div>:null;}
const shown=new Set<string>();
export function popupKey(c:Pick<PublicCampaign,'id'|'version'|'frequency'>,day:string){return 'yh_campaign_'+c.id+'_'+(c.frequency==='day'?day:c.frequency==='version'?c.version:'session');}
const yerevanDay=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Yerevan',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
function seen(c:PublicCampaign){const key=popupKey(c,yerevanDay());try{return shown.has(key)||!!(c.frequency==='session'?sessionStorage:localStorage).getItem(key);}catch{return shown.has(key);}}
function mark(c:PublicCampaign){const key=popupKey(c,yerevanDay());shown.add(key);try{(c.frequency==='session'?sessionStorage:localStorage).setItem(key,'1');}catch{}}
export function CampaignPopup({campaigns,page,language,enabled,onNavigate}:{campaigns:PublicCampaign[];page:string;language:AppLanguage;enabled:boolean;onNavigate:(page:string)=>void}){
 const mobile=useMobile(),t=marketingText(language),[visible,setVisible]=useState<PublicCampaign|null>(null),ref=useRef<HTMLDialogElement>(null),prior=useRef<HTMLElement|null>(null);
 // Deliberately avoid all transactional detail forms and private workflows.
 const candidate=enabled&&['home','hostels','rentals','guide','about','recommendations'].includes(page)?preferredCampaign(campaigns,'popup',mobile):undefined;
 const key=candidate?candidate.id+':'+candidate.version:'';
 useEffect(()=>{setVisible(null);if(!candidate||seen(candidate))return;const timer=setTimeout(()=>{if(seen(candidate)||Date.parse(candidate.end)<=Date.now()||document.querySelector('dialog[open]')||document.activeElement?.matches('input,textarea,select'))return;mark(candidate);prior.current=document.activeElement as HTMLElement;setVisible(candidate);},candidate.delay*1000);return()=>clearTimeout(timer);},[key,page,enabled]);
 useEffect(()=>{const d=ref.current;if(!visible||!d)return;d.showModal();return()=>{if(d.open)d.close();prior.current?.focus({preventScroll:true});};},[visible]);
 if(!visible||!candidate||visible.id!==candidate.id||visible.version!==candidate.version)return null;
 return <dialog ref={ref} className="promotion-dialog" aria-label={visible.content.title} onCancel={e=>{e.preventDefault();setVisible(null);}} onClick={e=>{if(e.target===e.currentTarget)setVisible(null);}}><button autoFocus type="button" className="promotion-close" aria-label={t.close} onClick={()=>setVisible(null)}>×</button><CampaignCreative campaign={visible} language={language} placement="popup" onNavigate={p=>{setVisible(null);onNavigate(p);}}/></dialog>;
}
