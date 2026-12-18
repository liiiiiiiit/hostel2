// Stable identifiers, independent of translated labels/browser preferences.
export const adminNavigationGroups = [
 {id:'dashboard',items:['overview','records-activity']},
 {id:'accounts',items:['records-users','access']},
 {id:'hostels',items:['properties','managers','records-rooms','bookings','reception','operations']},
 {id:'rentals',items:['rental-owners','records-rentals','rentals','records-inquiries']},
 {id:'recruitment',items:['records-employers','records-seekers','jobs','records-applications','providers']},
 {id:'tours',items:['records-tour-providers','tours','records-tour-bookings']},
 {id:'services',items:['residency','service-providers','services','records-categories','records-service-requests']},
 {id:'content',items:['moderation','articles','records-translations','reviews']},
 {id:'marketing',items:['marketing','marketing-campaigns','coupons','marketing-banners','marketing-popups','marketing-announcements','media','marketing-analytics','marketing-archive']},
 {id:'finance',items:['finance']},
 {id:'support',items:['cases']},
 {id:'system',items:['records','settings','audit','health','profile','demo']},
] as const;
export type AdminNavigationGroup = typeof adminNavigationGroups[number]['id'];
