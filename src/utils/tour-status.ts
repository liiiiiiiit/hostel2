import type { AppLanguage, Tour } from '../types/index.js';
import { toursText } from '../i18n/tours.js';
import { moderationText } from '../i18n/moderation.js';

export function tourStatusLabel(tour: Pick<Tour, 'published' | 'hidden' | 'approved' | 'moderationStatus'>, lang: AppLanguage): string {
  const t = toursText[lang];
  if (tour.moderationStatus) return moderationText[lang][tour.moderationStatus];
  return tour.hidden ? t.hidden : !tour.published ? t.draft : tour.approved === false ? moderationText[lang].pending_review : t.live;
}

