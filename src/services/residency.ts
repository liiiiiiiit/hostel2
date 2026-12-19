import {useEffect,useState} from 'react';
import type {ResidencyText,ResidencyWord} from '../i18n/residency';

const publicRoot='/api/residency';
export const residencyRoot=(mode:'applicant'|'specialist'|'admin')=>mode==='admin'?'/api/admin/residency':mode==='specialist'?publicRoot+'/specialist':publicRoot;

export class ResidencyRequestError extends Error {
  constructor(readonly code:string) {super(code);}
}
export async function residencyRequest<T>(url:string, options:RequestInit={}):Promise<T>{
  const headers=new Headers(options.headers);
  headers.set('X-Requested-With','YerevanHub');
  const response=await fetch(url,{...options,headers,credentials:'same-origin',cache:'no-store'});
  if(!response.ok) {
    const body=await response.json().catch(()=>null);
    throw new ResidencyRequestError(body?.code??'error');
  }
  return response.json();
}
export function residencyMutation<T>(url:string,body:unknown,method='POST'){
  return residencyRequest<T>(url,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
}
export function useResidencyData<T>(url:string|null){
  const [state,setState]=useState<{url:string|null,data?:T,error?:unknown}>({url:null});
  const [version,refresh]=useState(0);
  useEffect(()=>{
    if(!url)return;
    const controller=new AbortController();
    residencyRequest<T>(url,{signal:controller.signal}).then(
      data=>{if(!controller.signal.aborted)setState({url,data});},
      error=>{if(!controller.signal.aborted)setState({url,error});},
    );
    return ()=>controller.abort();
  },[url,version]);
  return {data:state.url===url?state.data:undefined,error:state.url===url?state.error:undefined,refresh:()=>refresh(value=>value+1)};
}
export function errorText(error:unknown,t:ResidencyText){
  const codes:Record<string,ResidencyWord>={verify:'verify',signin:'signIn',forbidden:'unavailable',unavailable:'unavailable',
    missing:'unavailable',stale:'stale',invalid:'invalid',slot:'slot',review:'reviewRequired',storage:'storage',scanner:'storage',
    fileType:'fileType',fileRejected:'fileRejected',quota:'fileLimit',transition:'conflict',conflict:'conflict',balance:'invalid',
    reason:'reason',intakeIncomplete:'intakeIncomplete',slugLocked:'conflict',slugTaken:'conflict'};
  return t(error instanceof ResidencyRequestError?(codes[error.code]??'error'):'error');
}
