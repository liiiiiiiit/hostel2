import {useLanguage} from '../../context/LanguageContext';
import {centralStatus} from '../../i18n/centralAdmin';
export function AdminStatusBadge({status,label}:{status:string;label?:string}){
 const {currentLang}=useLanguage();
 const tone=['active','published','confirmed','approved','completed','resolved','accepted'].includes(status)?'success':['pending','pending_review','changes_requested','open','contacted','queued','processing'].includes(status)?'warning':['rejected','suspended','cancelled','failed','disabled'].includes(status)?'danger':'neutral';
 return <span className="admin-status-pill" data-tone={tone}>{label??centralStatus(currentLang,status)}</span>;
}
