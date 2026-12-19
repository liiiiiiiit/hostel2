import { flag, services } from './residency-storage.js';
import type { SeoState } from '../src/utils/public-seo.js';
import type { Database } from './database.js';
import type { ClientState } from '../src/types/index.js';
import { getService, searchServices, ServiceError } from './services.js';
/** Resolve deep links independently of the six-card bootstrap preview. */
export async function servicesForPage(database:Database,state:ClientState,rawPath:string):Promise<SeoState>{
 const path=new URL(rawPath,'https://local.invalid').pathname;
 const residencyPath=path.match(/^\/(fa|en|ru|hy)\/residency(?:\/([a-z0-9-]+))?\/?$/);
 const residencyCatalog=path==='/sitemap.xml'||residencyPath
  ? await database.sqlTransaction(async tx=>{
    if(!await flag(tx,'publicPages'))return undefined;
    if(residencyPath?.[2]) return services(tx,true,0,1,residencyPath[2]);
    const list=await services(tx,true);
    if(path!=='/sitemap.xml')return list;
    for(let offset=24;offset===list.length;offset+=24){
      const next=await services(tx,true,offset);
      list.push(...next);
      if(next.length<24)break;
    }
    return list;
  },'read') : undefined;
 if(residencyPath)return {...state,residencyCatalog};
 if(path==='/sitemap.xml'){
  const publicServices=await database.sqlTransaction(async tx=>{const first=await searchServices(tx,{page:1,pageSize:48});const all=[...first.items];for(let page=2;(page-1)*48<first.total;page++)all.push(...(await searchServices(tx,{page,pageSize:48})).items);return all;},'read');
  return {...state,services:publicServices,residencyCatalog};
 }
 const match=path.match(/^\/(fa|en|ru|hy)\/services\/([^/]+)\/?$/);
 if(!match)return state;
 try{const service=await database.sqlTransaction(tx=>getService(tx,decodeURIComponent(match[2])),'read');return {...state,services:[service]};}
 catch(e){if(e instanceof URIError||e instanceof ServiceError&&e.status===404)return {...state,services:[]};throw e;}
}
