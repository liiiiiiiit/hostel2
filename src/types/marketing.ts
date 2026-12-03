import type {AppLanguage} from './index.js';

export const campaignPages=['home','hostels','hostel-detail','rentals','rental-detail','jobs','tours','services','service-detail','guide','article-detail','recommendations','about','contact'] as const;
export const campaignPlacements=['banner','announcement','hero','popup','booking'] as const;
export const campaignStates=['draft','published','paused','archived'] as const;
export const listingTargetPages=['rental-detail','jobs','tours','service-detail','article-detail'] as const;
export type ListingTargetPage=typeof listingTargetPages[number];
export type MarketingPage=typeof campaignPages[number];
export type Placement=typeof campaignPlacements[number];
export type Publication=typeof campaignStates[number];
export type CampaignStatus='draft'|'scheduled'|'active'|'paused'|'expired'|'archived';
export const creativeFields=['title','subtitle','description','banner','popup','announcement','cta','alt','terms'] as const;
export type Creative=Record<typeof creativeFields[number],string>;
export interface CampaignConfig {
 name:string;category:string;priority:number;start:string;end:string;publication:Publication;
 couponCode:string;pages:MarketingPage[];placements:Placement[];hostelIds:string[];roomIds:string[];
 listingTargets:Record<ListingTargetPage,string[]>;
 minNights:number;stayFrom:string;stayUntil:string;perTraveler:number;
 translations:Record<AppLanguage,Creative>;destination:MarketingPage;image:string;mobileImage:string;
 background:string;color:string;alignment:'start'|'center'|'end';size:'compact'|'regular'|'large';position:'center'|'top'|'bottom';overlay:number;radius:number;countdown:boolean;decorations:boolean;
 delay:number;frequency:'session'|'day'|'version';desktop:boolean;mobile:boolean;
}
export interface Campaign extends CampaignConfig {id:string;version:number;createdAt:string;updatedAt:string;status:CampaignStatus}
export interface PublicCampaign {id:string;version:number;end:string;priority:number;placements:Placement[];content:Creative;destination:MarketingPage;image:string;mobileImage:string;background:string;color:string;alignment:CampaignConfig['alignment'];size:CampaignConfig['size'];position:CampaignConfig['position'];overlay:number;radius:number;countdown:boolean;decorations:boolean;delay:number;frequency:CampaignConfig['frequency'];desktop:boolean;mobile:boolean;coupon?:{code:string;percent:number;minimum:number;minimumNights:number;selectedHostels:boolean;selectedRooms:boolean;requiresAccount:boolean;stayFrom:string;stayUntil:string}}
export const campaignStatus=(c:Pick<CampaignConfig,'publication'|'start'|'end'>, now=Date.now()):CampaignStatus=>c.publication!=='published'?c.publication:now>=Date.parse(c.end)?'expired':now<Date.parse(c.start)?'scheduled':'active';
export const campaignEligible=(c:Pick<CampaignConfig,'publication'|'start'|'end'>,now=Date.now())=>c.publication==='published'&&Date.parse(c.start)<=now&&now<Date.parse(c.end);
export const emptyCreative=():Creative=>Object.fromEntries(creativeFields.map(k=>[k,''])) as Creative;
export const emptyCampaign=():CampaignConfig=>({name:'',category:'custom',priority:0,start:'',end:'',publication:'draft',couponCode:'',pages:['home'],placements:['banner'],hostelIds:[],roomIds:[],listingTargets:{'rental-detail':[],jobs:[],tours:[],'service-detail':[],'article-detail':[]},minNights:1,stayFrom:'',stayUntil:'',perTraveler:0,translations:{fa:emptyCreative(),en:emptyCreative(),ru:emptyCreative(),hy:emptyCreative()},destination:'hostels',image:'',mobileImage:'',background:'#123e32',color:'#ffffff',alignment:'start',size:'regular',position:'center',overlay:40,radius:12,countdown:false,decorations:false,delay:5,frequency:'session',desktop:true,mobile:true});
export function localCreative(c:CampaignConfig,language:AppLanguage):Creative {return Object.fromEntries(creativeFields.map(k=>[k,c.translations[language][k]||c.translations.fa[k]||c.translations.en[k]||''])) as Creative;}
export function contrastRatio(a:string,b:string){const lum=(hex:string)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[0.2126,0.7152,0.0722][i],0);const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
