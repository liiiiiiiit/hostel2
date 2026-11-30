import test from 'node:test';
import assert from 'node:assert/strict';
import { moderationText } from '../i18n/moderation.js';
import { toursText } from '../i18n/tours.js';
import { moderationStates } from '../types/moderation.js';
import { tourStatusLabel } from './tour-status.js';
import { isPublicTour } from './tour-visibility.js';

test('QA19: tour management badge reflects canonical moderation in all four languages', () => {
  for (const lang of ['fa', 'en', 'ru', 'hy'] as const) {
    for (const status of moderationStates) {
      const published = status === 'published' || status === 'pending_review';
      const approved = status === 'published' || status === 'approved';
      assert.equal(tourStatusLabel({published, approved, hidden:false, moderationStatus:status}, lang), moderationText[lang][status], `${lang}: ${status}`);
    }
    assert.equal(tourStatusLabel({published:true, approved:false, hidden:false}, lang), moderationText[lang].pending_review);
    assert.equal(tourStatusLabel({published:true, approved:true, hidden:true}, lang), toursText[lang].hidden);
    assert.equal(tourStatusLabel({published:true, approved:true, hidden:false}, lang), toursText[lang].live);
    assert.equal(tourStatusLabel({published:false, approved:true, hidden:false}, lang), toursText[lang].draft);
  }
});

test('QA19: homepage and public tours use server eligibility rather than management flags', () => {
  const legacy={published:true,hidden:false,approved:true};
  assert.equal(isPublicTour(legacy),true);
  assert.equal(isPublicTour({...legacy,publiclyVisible:false}),false);
  assert.equal(isPublicTour({...legacy,publiclyVisible:true}),true);
  assert.equal(isPublicTour({...legacy,moderationStatus:'approved'}),false);
});
