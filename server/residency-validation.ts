import { z } from 'zod';
import { residencyFlagDefaults, residencyIntakeStatuses, residencyWorkflow } from '../src/types/residency.js';

export const language = z.enum(['fa','en','ru','hy']);
export const method = z.enum(['online','phone','in_person']);
export const identifier = z.string().trim().min(1).max(150);
export const version = z.number().int().positive().max(2147483647);
export const note = z.string().trim().min(1).max(2000);
export const money = z.number().int().nonnegative().max(1_000_000_000);
export const day = z.iso.date();
export const timestamp = z.iso.datetime();
const localized = (max: number, minimum = 0) => z.record(language, z.string().trim().min(minimum).max(max));
const officialHosts = new Set(['www.arlis.am','arlis.am','migration.mia.gov.am','mia.gov.am','www.mfa.am','mfa.am','mcs-permits.am']);
const officialUrl = z.url().max(1000).refine(value => {
  const url = new URL(value);
  return url.protocol === 'https:' && officialHosts.has(url.hostname) && !url.username && !url.password && !url.port;
});
export const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(96);
export const checklistItem = z.strictObject({
  key: slug, title: localized(180,1), instructions: localized(1500), required: z.boolean(),
});
const source = z.strictObject({
  url: officialUrl, authority: identifier, reference: identifier, effectiveDate: day, verifiedOn: day,
  nextReview: day, conditions: localized(1500), summary: localized(3000,1),
}).refine(s => s.nextReview > s.verifiedOn && s.verifiedOn >= s.effectiveDate);
export const serviceInput = z.strictObject({
  id: z.uuid().optional(), version: version.optional(), slug,
  status: z.enum(['draft','published','hidden','archived']),
  category: localized(100,1), title: localized(180,1), description: localized(450,1), details: localized(3500),
  eligibility: localized(2500), process: localized(2500), faq: localized(3500), terms: localized(2500),
  duration: localized(500), extraCosts: localized(500),
  cover: z.string().max(150).regex(/^(?:\/api\?media=[a-f0-9-]{36}|\/images\/[a-zA-Z0-9_.-]+)?$/),
  featured: z.boolean(), priority: z.number().int().min(0).max(1000),
  priceMode: z.enum(['fixed','starting','quote','free','consultation']),
  fee: money.nullable(), governmentEstimate: money.nullable(), consultation: z.boolean(),
  sources: z.array(source).max(12), checklist: z.array(checklistItem).max(25),
}).refine(s => new Set(s.checklist.map(i => i.key)).size === s.checklist.length)
  .refine(s => s.priceMode === 'quote' ? s.fee === null : s.priceMode === 'free' ? s.fee === 0 : s.fee !== null);
const intakeText = z.string().trim().max(120).optional();
const intake = z.strictObject({
  fullName: intakeText,
  nationality: intakeText,
  currentCountry: intakeText,
  permitStatus: z.enum(residencyIntakeStatuses).optional(),
  deadline: day.optional(),
  contactPhone: z.string().trim().max(32).regex(/^\+?[0-9 ()-]+$/)
    .refine(value => {const digits=value.replace(/[^0-9]/g,'').length; return digits>=6 && digits<=15;}).optional(),
});
export const application = z.strictObject({
  serviceId: z.uuid(), requestId: z.uuid(), language, consultation: method,
  circumstances: z.string().trim().max(3000), intake: intake.optional(),
});
export const editApplication = application.omit({serviceId:true,requestId:true}).extend({version});
export const status = z.enum(Object.keys(residencyWorkflow) as [keyof typeof residencyWorkflow, ...(keyof typeof residencyWorkflow)[]]);
export const page = z.coerce.number().int().min(1).max(5000).default(1);
export const settings = z.strictObject(Object.fromEntries(Object.keys(residencyFlagDefaults).map(key => [key,z.boolean()])) as Record<keyof typeof residencyFlagDefaults,z.ZodBoolean>);
