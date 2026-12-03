import type {Transaction} from '@libsql/client';
import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import type {AppLanguage,User} from '../src/types/index.js';
import {campaignPages,campaignPlacements,campaignStates,campaignStatus,campaignEligible,contrastRatio,creativeFields,localCreative,listingTargetPages,emptyCampaign,type Campaign,type CampaignConfig,type PublicCampaign,type ListingTargetPage} from '../src/types/marketing.js';
import {requirePermission} from '../src/utils/authorization.js';
import {calculateNights,calculateBookingPrice} from '../src/utils/pricing.js';
import {moderationVisible} from './moderation-storage.js';
import {adminEvent} from './central-admin-storage.js';
import {rentalOwnerVisible} from './rental-owner-storage.js';
import {publicJobEligibility} from './recruitment-storage.js';
import {servicePublicVisibility} from './services.js';

const invalid=()=>new Error('اطلاعات واردشده معتبر نیست.');
const blocked=()=>new Error('کد تخفیف معتبر نیست.');
const short=z.string().trim().max(180),date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s=>Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s),optionalDate=z.union([z.literal(''),date]);
const utc=z.union([z.literal(''),z.iso.datetime({precision:3})]);
const color=z.string().regex(/^#[0-9a-fA-F]{6}$/);
const textFields=z.object(Object.fromEntries(creativeFields.map(k=>[k,z.string().trim().max(['description','terms','popup'].includes(k)?1800:250)])) as Record<typeof creativeFields[number],z.ZodString>);
const targetIds=z.array(z.string().min(1).max(180)).max(100);
const listingTargetsSchema=z.object({'rental-detail':targetIds,jobs:targetIds,tours:targetIds,'service-detail':targetIds,'article-detail':targetIds}).default(emptyCampaign().listingTargets);
export const marketingConfig=z.object({name:short,category:short,priority:z.number().int().min(0).max(1000),start:utc,end:utc,publication:z.enum(campaignStates),couponCode:z.string().trim().toUpperCase().regex(/^(?:[A-Z0-9_-]{1,60})?$/),pages:z.array(z.enum(campaignPages)).max(campaignPages.length),placements:z.array(z.enum(campaignPlacements)).max(campaignPlacements.length),listingTargets:listingTargetsSchema,hostelIds:z.array(z.string().min(1).max(180)).max(100),roomIds:z.array(z.string().min(1).max(360)).max(200),minNights:z.number().int().min(1).max(90),stayFrom:optionalDate,stayUntil:optionalDate,perTraveler:z.number().int().min(0).max(100),translations:z.object({fa:textFields,en:textFields,ru:textFields,hy:textFields}),destination:z.enum(campaignPages),image:z.string().max(500),mobileImage:z.string().max(500),background:color,color,alignment:z.enum(['start','center','end']),size:z.enum(['compact','regular','large']),position:z.enum(['center','top','bottom']),overlay:z.number().int().min(0).max(80),radius:z.number().int().min(0).max(24),countdown:z.boolean(),decorations:z.boolean(),delay:z.number().int().min(2).max(120),frequency:z.enum(['session','day','version']),desktop:z.boolean(),mobile:z.boolean()});
export const marketingInput=z.object({id:z.uuid().optional(),version:z.number().int().min(0),config:marketingConfig});
export const couponContext=z.object({hostelId:z.string().min(1).max(180),roomTypeId:z.string().min(1).max(180),checkIn:date,checkOut:date,quantity:z.number().int().min(1).max(100)});
export const publicCampaignQuery=z.object({page:z.enum(campaignPages),listing:z.string().max(180).optional().default(''),language:z.enum(['fa','en','ru','hy']).default('fa')});
export const adminCampaignQuery=z.object({search:z.string().max(120).default(''),status:z.enum(['all','draft','scheduled','active','paused','expired','archived']).default('all'),page:z.coerce.number().int().min(1).max(10000).default(1),sort:z.enum(['updated','priority','start']).default('updated'),category:z.string().max(180).default(''),placement:z.enum(['all',...campaignPlacements]).default('all'),from:optionalDate.default(''),until:optionalDate.default('')});
const read=(r:Record<string,unknown>,now=Date.now()):Campaign=>{const config=marketingConfig.parse(JSON.parse(String(r.config_json))) as CampaignConfig;return {...config,id:String(r.id),version:Number(r.version),createdAt:String(r.created_at),updatedAt:String(r.updated_at),status:campaignStatus(config,now)};};
const transitions:Record<CampaignConfig['publication'],CampaignConfig['publication'][]>= {draft:['draft','published','archived'],published:['published','paused','archived'],paused:['paused','published','archived'],archived:[]};
const distinct=(a:unknown[])=>new Set(a).size===a.length;
const canHostel=async(tx:Transaction,id:string)=>!!(await tx.execute({sql:`SELECT 1 FROM properties p WHERE p.kind='hostel' AND p.id=? AND p.is_published=1 AND COALESCE(p.public_preview,0)=0 AND ${moderationVisible('hostel','p.id')}`,args:[id]})).rows.length;
const destinationPages=['home','hostels','rentals','jobs','tours','services','guide','recommendations','about','contact'];
const listingSources:Record<ListingTargetPage,{select:string;match:string;visible:string;id:string}>= {
 'rental-detail':{select:"FROM properties p WHERE kind='rental'",match:'(p.id=? OR p.slug=?)',visible:`p.listing_status='published' AND ${moderationVisible('rental','p.id')} AND ${rentalOwnerVisible('p.id')}`,id:'p.id'},
 jobs:{select:'FROM job_postings j WHERE 1=1',match:'j.id=?',visible:publicJobEligibility('j'),id:'j.id'},
 tours:{select:'FROM tour_listings t WHERE 1=1',match:'t.id=?',visible:`${moderationVisible('tour','t.id')} AND t.published=1 AND t.hidden=0 AND t.approved=1 AND t.owner_id IN (SELECT id FROM users WHERE is_active=1)`,id:'t.id'},
 'service-detail':{select:'FROM service_listings s JOIN service_categories c ON c.id=s.category_id WHERE 1=1',match:'(s.id=? OR s.slug=?)',visible:servicePublicVisibility(),id:'s.id'},
 'article-detail':{select:'FROM articles a WHERE 1=1',match:'(a.id=? OR a.slug=?)',visible:`a.status='published' AND ${moderationVisible('article','a.id')}`,id:'a.id'},
};
async function listingId(tx:Transaction,page:ListingTargetPage,requested:string,published:boolean){if(!requested)return '';const source=listingSources[page];const row=(await tx.execute({sql:`SELECT ${source.id} AS id ${source.select} AND ${published?source.visible+' AND ':''}${source.match} LIMIT 1`,args:source.match.includes(' OR ')?[requested,requested]:[requested]})).rows[0];return row?String(row.id):'';}
export async function saveMarketingCampaign(tx:Transaction,actor:User|null,input:z.infer<typeof marketingInput>){
 requirePermission(actor,'platform.admin');const c=input.config,oldRow=input.id?(await tx.execute({sql:'SELECT * FROM marketing_campaigns WHERE id=?',args:[input.id]})).rows[0]:undefined;const old=oldRow?read(oldRow):undefined;
 if(input.id?(!old||old.version!==input.version||!transitions[old.publication].includes(c.publication)):(input.version!==0||c.publication!=='draft'))throw invalid();
 if(!c.name||!distinct(c.pages)||!distinct(c.placements)||!distinct(c.hostelIds)||!distinct(c.roomIds)||!destinationPages.includes(c.destination)||contrastRatio(c.background,c.color)<4.5||c.stayFrom&&c.stayUntil&&c.stayFrom>=c.stayUntil)throw invalid();
 if(c.start&&c.end&&c.start>=c.end)throw invalid();
 if(c.publication==='published'&&(!c.start||!c.end||!c.pages.length||!c.placements.length||!c.desktop&&!c.mobile||!c.translations.fa.title||!c.translations.en.title||Date.parse(c.end)<=Date.now()))throw invalid();
 if(c.placements.includes('hero')&&!c.pages.includes('home'))throw invalid();
 if(c.placements.includes('booking')&&(!c.pages.includes('hostel-detail')||!c.couponCode))throw invalid();
 // Campaign coupons are deliberately immutable associations. A code that has ever
 // been used (including released reservations) cannot be repurposed as a campaign.
 if(old?.couponCode&&old.couponCode!==c.couponCode)throw invalid();
 if(c.couponCode){
  if(c.pages.some(p=>!['home','hostels','hostel-detail'].includes(p))||!['hostels','home'].includes(c.destination)||Object.values(c.listingTargets).some(v=>v.length))throw invalid();
  const coupon=(await tx.execute({sql:'SELECT * FROM coupons WHERE code=? COLLATE NOCASE',args:[c.couponCode]})).rows[0];if(!coupon||Number(coupon.percent)<=0)throw invalid();
  if(!old?.couponCode&&(Number(coupon.used_count)>0||(await tx.execute({sql:'SELECT 1 FROM bookings WHERE coupon_code=? COLLATE NOCASE LIMIT 1',args:[c.couponCode]})).rows.length))throw invalid();
  if((await tx.execute({sql:'SELECT 1 FROM marketing_campaigns WHERE coupon_code=? COLLATE NOCASE AND id<>?',args:[c.couponCode,input.id??'']})).rows.length)throw invalid();
  if(c.publication==='published'&&(!coupon.active||String(coupon.starts_at)&&Date.parse(String(coupon.starts_at))>Date.parse(c.start)||String(coupon.expires_at)&&Date.parse(String(coupon.expires_at))<Date.parse(c.end)))throw invalid();
 }else if(c.perTraveler||c.stayFrom||c.stayUntil||c.minNights>1||c.roomIds.length)throw invalid();
 if(c.hostelIds.length&&c.pages.includes('hostel-detail')===false&&c.couponCode)throw invalid();
 for(const id of c.hostelIds)if(!(await tx.execute({sql:"SELECT 1 FROM properties WHERE kind='hostel' AND id=?",args:[id]})).rows.length)throw invalid();
 for(const page of listingTargetPages){const ids=c.listingTargets[page];if(!distinct(ids)||ids.length&&!c.pages.includes(page))throw invalid();if(c.publication!=='paused'&&c.publication!=='archived')for(const id of ids)if(await listingId(tx,page,id,false)!==id)throw invalid();}
 for(const pair of c.roomIds){const [hostel,room,...rest]=pair.split('::');if(rest.length||!hostel||!room||c.hostelIds.length&&!c.hostelIds.includes(hostel)||!(await tx.execute({sql:'SELECT 1 FROM room_types WHERE hostel_id=? AND id=?',args:[hostel,room]})).rows.length)throw invalid();}
 for(const image of [c.image,c.mobileImage])if(image&&!(await tx.execute({sql:'SELECT 1 FROM media_assets WHERE url=? AND created_by=?',args:[image,actor!.id]})).rows.length){
  // Existing images created by a different administrator can be retained but
  // new selections must be the current administrator's authorized uploads.
  if(!old||![old.image,old.mobileImage].includes(image))throw invalid();
 }
 const id=input.id??randomUUID(),now=new Date().toISOString(),args=[c.publication,c.start,c.end,c.priority,c.couponCode||null,JSON.stringify(c),now];
 if(old)await tx.execute({sql:'UPDATE marketing_campaigns SET publication=?,starts_at=?,ends_at=?,priority=?,coupon_code=?,config_json=?,updated_at=?,version=version+1 WHERE id=? AND version=?',args:[...args,id,input.version]});
 else await tx.execute({sql:'INSERT INTO marketing_campaigns(id,version,publication,starts_at,ends_at,priority,coupon_code,config_json,created_at,updated_at) VALUES(?,1,?,?,?,?,?,?,?,?)',args:[id,...args,now]});
 await adminEvent(tx,actor!.id,old?'campaign_'+c.publication:'campaign_created','marketing',id,c.name);
 return {success:true};
}
// All coupon decisions are in the booking write transaction. Legacy unbound
// codes continue through the existing validateCoupon/pricing implementation.
export async function enforceCampaignCoupon(tx:Transaction,actor:User|null,code:string,context:z.infer<typeof couponContext>|undefined,now=Date.now()){
 const row=(await tx.execute({sql:'SELECT * FROM marketing_campaigns WHERE coupon_code=? COLLATE NOCASE',args:[code.trim()]})).rows[0];if(!row)return false;const c=read(row,now);
 if(!campaignEligible(c,now)||!context||!await canHostel(tx,context.hostelId))throw blocked();
 if(c.hostelIds.length&&!c.hostelIds.includes(context.hostelId)||c.roomIds.length&&!c.roomIds.includes(context.hostelId+'::'+context.roomTypeId)||calculateNights(context.checkIn,context.checkOut)<c.minNights||c.stayFrom&&context.checkIn<c.stayFrom||c.stayUntil&&context.checkOut>c.stayUntil)throw blocked();
 if(c.perTraveler){if(actor?.role!=='traveler')throw blocked();const used=(await tx.execute({sql:"SELECT COUNT(*) n FROM bookings WHERE coupon_code=? COLLATE NOCASE AND traveler_user_id=? AND status IN ('pending','confirmed','completed','no_show')",args:[code.trim(),actor.id]})).rows[0];if(Number(used.n)>=c.perTraveler)throw blocked();}
 return true;
}
export async function campaignQuoteBase(tx:Transaction,context:z.infer<typeof couponContext>){const room=(await tx.execute({sql:'SELECT price_per_night_amd,pricing_rules FROM room_types WHERE hostel_id=? AND id=?',args:[context.hostelId,context.roomTypeId]})).rows[0];if(!room)throw blocked();const price=calculateBookingPrice({pricePerNight:Number(room.price_per_night_amd),rules:room.pricing_rules?JSON.parse(String(room.pricing_rules)):undefined,checkIn:context.checkIn,checkOut:context.checkOut,quantity:context.quantity});if(!price.isValidDates)throw blocked();return price.baseAmount;}
// A later accepted amendment may retain the already agreed percentage, but
// cannot extend a campaign discount beyond the allowed stay/amount conditions.
// Pause/expiration does not retrospectively invalidate a held reservation.
export async function enforceCampaignAmendment(tx:Transaction,code:string,hostelId:string,roomId:string,checkIn:string,checkOut:string,baseAmount:number){const row=(await tx.execute({sql:'SELECT m.*,c.min_amount_amd AS minimum FROM marketing_campaigns m JOIN coupons c ON c.code=m.coupon_code WHERE m.coupon_code=? COLLATE NOCASE',args:[code]})).rows[0];if(!row)return;const c=read(row);if(c.hostelIds.length&&!c.hostelIds.includes(hostelId)||c.roomIds.length&&!c.roomIds.includes(hostelId+'::'+roomId)||calculateNights(checkIn,checkOut)<c.minNights||c.stayFrom&&checkIn<c.stayFrom||c.stayUntil&&checkOut>c.stayUntil||baseAmount<Number(row.minimum))throw blocked();}
export async function publicCampaigns(tx:Transaction,q:z.infer<typeof publicCampaignQuery>,now=Date.now()):Promise<PublicCampaign[]>{
 const instant=new Date(now).toISOString();const rows=(await tx.execute({sql:"SELECT m.*,c.active AS ca,c.percent AS cp,c.min_amount_amd AS cm,c.max_uses AS mx,c.used_count AS cu,c.starts_at AS cs,c.expires_at AS ce FROM marketing_campaigns m LEFT JOIN coupons c ON c.code=m.coupon_code WHERE m.publication='published' AND m.starts_at<=? AND m.ends_at>? AND EXISTS(SELECT 1 FROM json_each(m.config_json,'$.pages') WHERE value=?) ORDER BY m.priority DESC,m.id LIMIT 200",args:[instant,instant,q.page]})).rows;
 const output:PublicCampaign[]=[];for(const row of rows){const c=read(row,now);if(!campaignEligible(c,now)||!c.pages.includes(q.page))continue;
  if(q.page==='hostel-detail'){if(!q.listing||!await canHostel(tx,q.listing)||c.hostelIds.length&&!c.hostelIds.includes(q.listing)||c.roomIds.length&&!c.roomIds.some(r=>r.startsWith(q.listing+'::')))continue;}
  if(listingTargetPages.includes(q.page as ListingTargetPage)){const page=q.page as ListingTargetPage,ids=c.listingTargets[page];if(ids.length||q.page.endsWith('-detail')){const id=await listingId(tx,page,q.listing,true);if(!id||ids.length&&!ids.includes(id))continue;}}
  if(c.couponCode&&(!row.ca||Number(row.cp)<=0||Number(row.mx)>0&&Number(row.cu)>=Number(row.mx)||row.cs&&(!Number.isFinite(Date.parse(String(row.cs)))||Date.parse(String(row.cs))>now)||row.ce&&(!Number.isFinite(Date.parse(String(row.ce)))||Date.parse(String(row.ce))<=now)))continue;
  if(c.couponCode&&c.hostelIds.length&&q.page!=='hostel-detail'){let eligible=false;for(const id of c.hostelIds){if(await canHostel(tx,id)){eligible=true;break;}}if(!eligible)continue;}
  // Expose only public rendering fields, not private names, targeting IDs or history.
  output.push({id:c.id,version:c.version,end:c.end,priority:c.priority,placements:c.placements,content:localCreative(c,q.language as AppLanguage),destination:c.destination,image:c.image,mobileImage:c.mobileImage,background:c.background,color:c.color,alignment:c.alignment,size:c.size,position:c.position,overlay:c.overlay,radius:c.radius,countdown:c.countdown,decorations:c.decorations,delay:c.delay,frequency:c.frequency,desktop:c.desktop,mobile:c.mobile,coupon:c.couponCode?{code:c.couponCode,percent:Number(row.cp),minimum:Number(row.cm),minimumNights:c.minNights,selectedHostels:!!c.hostelIds.length,selectedRooms:!!c.roomIds.length,requiresAccount:!!c.perTraveler,stayFrom:c.stayFrom,stayUntil:c.stayUntil}:undefined});
 }return output;
}
export async function adminCampaigns(tx:Transaction,actor:User|null,q:z.infer<typeof adminCampaignQuery>){
 requirePermission(actor,'platform.admin');const now=new Date().toISOString(),filters=['1=1'],args:(string|number)[]=[];
 if(q.search){filters.push("instr(lower(json_extract(m.config_json,'$.name')),lower(?))>0");args.push(q.search);}
 if(q.category){filters.push("json_extract(m.config_json,'$.category')=?");args.push(q.category);}
 if(q.placement!=='all'){filters.push("EXISTS(SELECT 1 FROM json_each(m.config_json,'$.placements') WHERE value=?)");args.push(q.placement);}
 if(q.from&&q.until&&q.from>q.until)throw invalid();
 if(q.from){filters.push('m.ends_at>?');args.push(new Date(q.from+'T00:00:00+04:00').toISOString());}
 if(q.until){filters.push('m.starts_at<?');args.push(new Date(Date.parse(q.until+'T00:00:00+04:00')+86400000).toISOString());}
 if(q.status==='active'){filters.push("m.publication='published' AND m.starts_at<=? AND m.ends_at>?");args.push(now,now);}else if(q.status==='scheduled'){filters.push("m.publication='published' AND m.starts_at>?");args.push(now);}else if(q.status==='expired'){filters.push("m.publication='published' AND m.ends_at<=?");args.push(now);}else if(q.status!=='all'){filters.push('m.publication=?');args.push(q.status);}
 const where=filters.join(' AND '),order={updated:'m.updated_at DESC',priority:'m.priority DESC',start:'m.starts_at ASC'}[q.sort];
 const total=Number((await tx.execute({sql:`SELECT COUNT(*) n FROM marketing_campaigns m WHERE ${where}`,args})).rows[0].n);
 const rows=(await tx.execute({sql:`SELECT m.* FROM marketing_campaigns m WHERE ${where} ORDER BY ${order},m.id LIMIT 20 OFFSET ?`,args:[...args,(q.page-1)*20]})).rows;
 const campaigns=[];for(const row of rows){const campaign=read(row);const usage=campaign.couponCode?(await tx.execute({sql:"SELECT COUNT(*) reservations,COALESCE(SUM(discount_amount_amd),0) discounts FROM bookings WHERE coupon_code=? COLLATE NOCASE AND status IN ('pending','confirmed','completed','no_show')",args:[campaign.couponCode]})).rows[0]:null;const events=(await tx.execute({sql:"SELECT kind,created_at FROM admin_activity WHERE module='marketing' AND target_id=? ORDER BY created_at DESC,id LIMIT 20",args:[campaign.id]})).rows;campaigns.push({campaign,usage:{reservations:Number(usage?.reservations??0),discounts:Number(usage?.discounts??0)},events});}
 const summary=(await tx.execute({sql:"SELECT COUNT(*) total,SUM(publication='published' AND starts_at<=? AND ends_at>?) active,SUM(publication='published' AND starts_at>?) scheduled,SUM(publication='published' AND ends_at<=?) expired FROM marketing_campaigns",args:[now,now,now,now]})).rows[0];
 const totals=(await tx.execute("SELECT COUNT(*) reservations,COALESCE(SUM(b.discount_amount_amd),0) discounts FROM bookings b JOIN marketing_campaigns m ON b.coupon_code=m.coupon_code COLLATE NOCASE WHERE b.status IN ('pending','confirmed','completed','no_show')")).rows[0];
 const coupons=(await tx.execute("SELECT code,percent,min_amount_amd,max_uses,used_count,active,starts_at,expires_at FROM coupons ORDER BY code LIMIT 500")).rows;
 const hostels=(await tx.execute("SELECT p.id,COALESCE((SELECT value FROM property_translations WHERE kind=p.kind AND property_id=p.id AND field='name' AND language='en'),p.id) name FROM properties p WHERE p.kind='hostel' ORDER BY p.id LIMIT 500")).rows;
 const rooms=(await tx.execute("SELECT r.hostel_id,r.id,COALESCE((SELECT value FROM room_translations WHERE hostel_id=r.hostel_id AND room_id=r.id AND field='name' AND language='en'),r.id) name FROM room_types r ORDER BY r.hostel_id,r.id LIMIT 2000")).rows;
 const choices:Record<ListingTargetPage,{id:string;name:string}[]>={} as any;const names:Record<ListingTargetPage,string>={'rental-detail':"COALESCE((SELECT value FROM property_translations WHERE kind='rental' AND property_id=p.id AND field='name' AND language='en'),p.id)",jobs:'j.title',tours:'t.title','service-detail':"COALESCE(json_extract(s.title_json,'$.en'),s.id)",'article-detail':'a.title'};
 for(const page of listingTargetPages){const source=listingSources[page];const rows=(await tx.execute(`SELECT ${source.id} id,${names[page]} name ${source.select} ORDER BY ${source.id} LIMIT 500`)).rows;choices[page]=rows.map(r=>({id:String(r.id),name:String(r.name)}));}
 return {campaigns,total,summary:Object.fromEntries(Object.entries({...summary,...totals}).map(([k,v])=>[k,Number(v??0)])),coupons,hostels,rooms,choices};
}
