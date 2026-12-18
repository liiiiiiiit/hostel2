import assert from 'node:assert/strict';
import {test} from 'node:test';
import {adminNavigationGroups} from './admin/adminNavigation';
import {adminRedesignText} from '../i18n/adminRedesign';

test('admin navigation retains all workspaces and groups each once',()=>{
 const ids=adminNavigationGroups.flatMap(group=>[...group.items]);
 const existing=['records','health','cases','settings','records-users','records-rooms','records-inquiries','records-employers','records-seekers','records-applications','records-tour-providers','records-tour-bookings','records-service-requests','records-translations','media','overview','bookings','properties','operations','managers','coupons','reviews','rentals','demo','service-providers','rental-owners','moderation','services','tours','access','providers','jobs','articles','audit','reception','finance','profile'];
 assert.deepEqual([...ids].sort(),[...existing,'records-rentals','records-categories','records-activity','marketing','marketing-campaigns','marketing-banners','marketing-popups','marketing-announcements','marketing-analytics','marketing-archive','residency'].sort());
 assert.equal(new Set(ids).size,ids.length);
});
test('every redesign label has four nonempty localized versions',()=>{
 for(const lang of ['fa','en','ru','hy'] as const){assert.deepEqual(Object.keys(adminRedesignText[lang]).sort(),Object.keys(adminRedesignText.en).sort());for(const label of Object.values(adminRedesignText[lang]))assert(label.trim());for(const group of adminNavigationGroups)assert(adminRedesignText[lang][group.id]);}
});
