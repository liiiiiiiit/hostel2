import type { Tour } from '../types/index.js';

/** Management state may include listings that are not eligible for the public catalog. */
export function isPublicTour(tour: Pick<Tour, 'publiclyVisible' | 'published' | 'hidden' | 'approved' | 'moderationStatus'>): boolean {
  return tour.publiclyVisible ?? (tour.published && !tour.hidden && tour.approved!==false && (!tour.moderationStatus || tour.moderationStatus==='published'));
}
