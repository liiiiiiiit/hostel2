import {useEffect,useId,useRef,useState,type ReactNode} from 'react';
import {ChevronDown,ChevronRight,LayoutDashboard,LogOut,Menu,PanelLeftClose,PanelLeftOpen,Search,X} from 'lucide-react';
import {useLanguage} from '../../context/LanguageContext';
import {adminRedesignText} from '../../i18n/adminRedesign';
import {centralText} from '../../i18n/centralAdmin';
import {dashboardText} from '../../i18n/dashboard';
import {adminNavigationGroups} from './adminNavigation';
import type {DashboardNavItem} from '../DashboardLayout';
import './admin-workspace.css';

const preference='yh_admin_navigation_v1';
function readPreferences():{compact:boolean;closed:string[]}{try{const p=JSON.parse(localStorage.getItem(preference)||'{}');return {compact:p.compact===true,closed:Array.isArray(p.closed)?p.closed.filter((x:unknown)=>typeof x==='string'):[]};}catch{return {compact:false,closed:[]};}}
export function AdminWorkspaceLayout({title,nav,active,onChange,children,actions,disabled,identity,environment,onLogout}:{title:string;nav:DashboardNavItem[];active:string;onChange:(id:string)=>void;children:ReactNode;actions?:ReactNode;disabled?:boolean;identity:string;environment:string|null;onLogout:()=>void}){
 const {currentLang,t:ui}=useLanguage(),c=adminRedesignText[currentLang],t=centralText[currentLang],dash=dashboardText(currentLang),[prefs,setPrefs]=useState(readPreferences),[query,setQuery]=useState(''),[drawer,setDrawer]=useState(false),[mobile,setMobile]=useState(()=>typeof window!=='undefined'&&window.matchMedia('(max-width:1023px)').matches);
 const drawerId=useId(),navRef=useRef<HTMLElement>(null),menuRef=useRef<HTMLButtonElement>(null),contentRef=useRef<HTMLDivElement>(null),searchRef=useRef<HTMLInputElement>(null),closeRef=useRef<HTMLButtonElement>(null),requestedFocus=useRef(false);
 const selected=nav.find(n=>n.id===active),activeGroup=adminNavigationGroups.find(g=>(g.items as readonly string[]).includes(active));
 const normalized=query.trim().toLocaleLowerCase(currentLang),compact=prefs.compact&&!mobile&&!normalized;
 const items=adminNavigationGroups.map(g=>({...g,items:g.items.flatMap(id=>nav.find(n=>n.id===id)??[]).filter(n=>!normalized||n.label.toLocaleLowerCase(currentLang).includes(normalized)||c[g.id].toLocaleLowerCase(currentLang).includes(normalized))})).filter(g=>g.items.length);
 useEffect(()=>{try{localStorage.setItem(preference,JSON.stringify(prefs));}catch{}},[prefs]);
 useEffect(()=>{if(activeGroup)setPrefs(p=>p.closed.includes(activeGroup.id)?{...p,closed:p.closed.filter(x=>x!==activeGroup.id)}:p);},[activeGroup]);
 useEffect(()=>{if(requestedFocus.current&&!disabled){contentRef.current?.focus({preventScroll:true});requestedFocus.current=false;}},[active,disabled]);
 useEffect(()=>{const media=window.matchMedia('(max-width:1023px)'),update=()=>{setMobile(media.matches);if(!media.matches)setDrawer(false);};update();media.addEventListener('change',update);return()=>media.removeEventListener('change',update);},[]);
 useEffect(()=>{if(!drawer||!mobile)return;const previous=document.body.style.overflow;document.body.style.overflow='hidden';closeRef.current?.focus();return()=>{document.body.style.overflow=previous;};},[drawer,mobile]);
 const closeDrawer=()=>{setDrawer(false);menuRef.current?.focus();};
 const change=(id:string)=>{if(disabled)return;requestedFocus.current=true;onChange(id);setDrawer(false);setQuery('');const group=adminNavigationGroups.find(g=>(g.items as readonly string[]).includes(id));if(group)setPrefs(p=>({...p,closed:p.closed.filter(x=>x!==group.id)}));requestAnimationFrame(()=>contentRef.current?.focus({preventScroll:true}));};
 const toggleGroup=(id:string)=>setPrefs(p=>({...p,closed:p.closed.includes(id)?p.closed.filter(x=>x!==id):[...p.closed,id]}));
 const search=(value:string)=>setQuery(value);
 const env=environment==='production'||environment==='staging'||environment==='development'||environment==='testing'?c[environment]:c.unknown;
 return <div className={'dashboard-shell admin-redesign'+(compact?' admin-sidebar-compact':'')} data-testid="admin-redesign">
  <header className="admin-topbar">
   <div className="admin-topbar-heading"><p className="admin-breadcrumb" aria-label={title}><span className="admin-brand"><LayoutDashboard size={16} aria-hidden="true"/> YEREVANHUB</span><ChevronRight size={13} className="admin-breadcrumb-arrow" aria-hidden="true"/><button type="button" className="admin-crumb-link" disabled={disabled} onClick={()=>change('overview')}>{title}</button>{activeGroup&&<><ChevronRight size={13} className="admin-breadcrumb-arrow" aria-hidden="true"/><span>{c[activeGroup.id]}</span></>}</p><h1>{selected?.label??title}</h1></div>
   <div className="admin-topbar-tools"><span className={'admin-environment'+(environment==='staging'?' admin-environment-staging':'')} title={c.environment}>{c.environment}: {env}</span>{actions}</div>
  </header>
  <div className="admin-layout-grid">
   <aside className="admin-sidebar">
    <button ref={menuRef} className="dashboard-menu-toggle admin-mobile-trigger" aria-expanded={drawer} aria-controls={drawerId} onClick={()=>setDrawer(true)}><Menu size={20} aria-hidden="true"/><span>{c.openNavigation}</span><span className="admin-mobile-active">{selected?.label}</span></button>
    {drawer&&mobile&&<button className="admin-drawer-backdrop" aria-label={c.closeNavigation} onClick={closeDrawer} tabIndex={-1}/>}
    <nav ref={navRef} id={drawerId} aria-label={dash.menu} role={drawer&&mobile?'dialog':undefined} aria-modal={drawer&&mobile?true:undefined} className={'dashboard-nav admin-navigation'+(drawer?' is-open':'')} onKeyDown={e=>{if(e.key==='Escape'&&drawer){e.preventDefault();closeDrawer();}if(e.key==='Tab'&&drawer&&mobile){const focusable=[...navRef.current!.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),a[href]')].filter(el=>el.getClientRects().length);const first=focusable[0],last=focusable.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}}}>
     <div className="admin-nav-header"><span className="admin-nav-title">{title}</span><button ref={closeRef} className="admin-icon-control admin-drawer-close" type="button" onClick={closeDrawer} aria-label={c.closeNavigation}><X size={20}/></button><button type="button" className="admin-icon-control admin-desktop-collapse" data-testid="admin-collapse" onClick={()=>{setQuery('');setPrefs(p=>({...p,compact:!p.compact}));}} aria-label={prefs.compact?c.expand:c.collapse} title={prefs.compact?c.expand:c.collapse} aria-pressed={prefs.compact}>{prefs.compact?<PanelLeftOpen size={20}/>:<PanelLeftClose size={20}/>}</button></div>
     <div className="admin-nav-search"><Search size={16} aria-hidden="true"/><input ref={searchRef} aria-label={t.navSearch} placeholder={c.searchHint} value={query} maxLength={120} onChange={e=>search(e.target.value)}/>{query&&<button type="button" aria-label={c.clearSearch} onClick={()=>{setQuery('');searchRef.current?.focus();}}><X size={15}/></button>}</div>
     {compact&&<button type="button" className="admin-icon-control admin-compact-search" aria-label={t.navSearch} title={t.navSearch} onClick={()=>{setPrefs(p=>({...p,compact:false}));requestAnimationFrame(()=>searchRef.current?.focus());}}><Search size={19}/></button>}
     <div className="admin-nav-groups">{items.map(group=>{const closed=!compact&&!normalized&&prefs.closed.includes(group.id);return <section className="admin-nav-group" key={group.id}><button type="button" className="admin-group-toggle" aria-expanded={!closed} aria-controls={drawerId+'-'+group.id} title={c[group.id]} onClick={()=>toggleGroup(group.id)}><span>{c[group.id]}</span><ChevronDown aria-hidden="true" size={15} className={closed?'admin-group-closed':''}/></button><div id={drawerId+'-'+group.id} hidden={closed} className="admin-group-items">{group.items.map(item=><button key={item.id} type="button" disabled={disabled} className={'dashboard-nav-item'+(active===item.id?' is-active':'')} data-testid={'workspace-tab-'+item.id} aria-current={active===item.id?'page':undefined} aria-label={item.label} title={compact?item.label:undefined} onClick={()=>change(item.id)}>{item.icon}<span className="admin-nav-label">{item.label}</span>{item.count!==undefined&&item.count>0&&<span className="dashboard-nav-count" aria-hidden="true">{item.count.toLocaleString(currentLang)}</span>}</button>)}</div></section>})}{!items.length&&<p className="admin-nav-empty" role="status">{c.noNavigation}</p>}</div>
     <div className="admin-sidebar-footer"><button type="button" className="admin-profile-button" title={c.profile} aria-label={c.profile} onClick={()=>change('profile')} disabled={disabled}><span className="admin-profile-avatar" aria-hidden="true">{Array.from(identity||'A')[0]}</span><span className="admin-profile-name"><strong dir="auto">{identity}</strong><small>{c.profile}</small></span></button><button type="button" className="admin-logout" aria-label={ui.logout} title={ui.logout} disabled={disabled} onClick={onLogout}><LogOut size={18} aria-hidden="true"/><span>{ui.logout}</span></button></div>
    </nav>
   </aside>
   <div ref={contentRef} tabIndex={-1} aria-label={selected?.label} className="dashboard-content admin-main" key={active} aria-busy={disabled||undefined}>{children}</div>
  </div>
 </div>;
}
