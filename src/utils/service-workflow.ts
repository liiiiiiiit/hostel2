import type {ServiceRequest,ServiceListing,ServiceCategory} from '../types/services.js';

type Status=ServiceRequest['status'];
/** Existing provider lifecycle is also used by administration. Closed is terminal. */
export const serviceRequestTransitions:Readonly<Record<Status,readonly Status[]>>={new:['contacted','closed'],contacted:['closed'],closed:[]};
export function serviceRequestOptions(status:Status):readonly Status[]{return [status,...serviceRequestTransitions[status]];}

/** Use current server eligibility; older clients retain the category/activity fallback. */
export function isPublicService(service:Pick<ServiceListing,'publiclyVisible'|'isActive'|'categoryId'>,categories:Pick<ServiceCategory,'id'|'isActive'>[]):boolean{
 return service.publiclyVisible??(service.isActive&&categories.some(c=>c.id===service.categoryId&&c.isActive));
}
