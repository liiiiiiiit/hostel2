import { applicationEnvironment } from './environment.js';
import { randomBytes, randomUUID } from 'node:crypto';
import type { InValue, Row, Transaction } from '@libsql/client';
import type { User } from '../src/types/index.js';
import { residencyFlagDefaults, residencyWorkflow, type ResidencyIntake, type ResidencyFlags, type ResidencyService, type ResidencyStatus } from '../src/types/residency.js';
import { can } from '../src/utils/authorization.js';
import type { application, editApplication, serviceInput } from './residency-validation.js';
import type { z } from 'zod';

export class ResidencyError extends Error {
  constructor(readonly status: number, readonly code: string) { super(code); }
}
export const now = () => new Date().toISOString();
export const select = async (tx: Transaction, sql: string, args: InValue[] = []) => (await tx.execute({sql,args})).rows;
export const one = async (tx: Transaction, sql: string, args: InValue[] = []) => (await select(tx,sql,args))[0];
export const write = (tx: Transaction, sql: string, args: InValue[] = []) => tx.execute({sql,args});
export const activeDate = () => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Yerevan',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());

export async function residencySettings(tx: Transaction) {
  const row = await one(tx,'SELECT flags,version FROM residency_settings WHERE id=1');
  return { flags: {...residencyFlagDefaults,...JSON.parse(String(row.flags))} as ResidencyFlags, version:Number(row.version) };
}
export async function flag(tx: Transaction, key: keyof ResidencyFlags) {
  if ((key === 'applications' || key === 'specialists') && process.env.RESIDENCY_CASES_READY !== 'true') return false;
  if (key === 'documents' && !documentOperationsReady()) return false;
  return (await residencySettings(tx)).flags[key];
}
export function documentOperationsReady() {
  return process.env.RESIDENCY_DOCUMENTS_READY === 'true' && process.env.RESIDENCY_CASES_READY === 'true';
}
export async function requireFlag(tx: Transaction, key: keyof ResidencyFlags) {
  if (!await flag(tx,key)) throw new ResidencyError(404,'unavailable');
}
export function member(actor: User | null, verified = true): User {
  if (!actor?.isActive) throw new ResidencyError(401,'signin');
  if (actor.mustChangePassword || (verified && !actor.emailVerifiedAt)) throw new ResidencyError(403,'verify');
  return actor;
}
export function admin(actor: User | null): User {
  const user = member(actor,false);
  if (!can(user,'platform.admin')) throw new ResidencyError(403,'forbidden');
  return user;
}
export async function specialist(tx: Transaction, actor: User | null) {
  const user = member(actor);
  await requireFlag(tx,'specialists');
  if (!await one(tx,'SELECT 1 FROM residency_specialists WHERE user_id=? AND active=1',[user.id]))
    throw new ResidencyError(403,'forbidden');
  return user;
}
export type CaseMode = 'applicant' | 'specialist' | 'admin';
export async function principal(tx: Transaction, actor: User | null, mode: CaseMode) {
  if (mode === 'admin') return admin(actor);
  if (mode === 'specialist') return specialist(tx,actor);
  return member(actor);
}
export async function caseRow(tx: Transaction, actor: User | null, mode: CaseMode, id: string) {
  const user = await principal(tx,actor,mode);
  const scope = mode==='admin' ? {where:" AND status<>'draft'",args:[]} : mode==='applicant'
    ? {where:' AND owner_id=?',args:[user.id]} : {where:" AND specialist_id=? AND status!='draft'",args:[user.id]};
  const record = await one(tx,'SELECT * FROM residency_cases WHERE id=?'+scope.where,[id,...scope.args]);
  if (!record) throw new ResidencyError(404,'missing');
  return {user,record};
}
export function checkVersion(record: Row, version: number) {
  if (record.version !== version) throw new ResidencyError(409,'stale');
}
export async function audit(tx: Transaction, actorId: string | null, kind: string, target: string, caseId: string | null = null, detail = '') {
  await write(tx,'INSERT INTO residency_audit(case_id,actor_id,kind,target,detail,created_at) VALUES(?,?,?,?,?,?)',
    [caseId,actorId,kind,target,detail,now()]);
}
export async function notify(tx: Transaction, userId: string, event: string, eventId: string = randomUUID()) {
  const result=await write(tx,'INSERT OR IGNORE INTO residency_notifications(id,user_id,event,created_at) VALUES(?,?,?,?)',
    [eventId,userId,event,now()]);
  if(!result.rowsAffected||applicationEnvironment()!=='production'||!await flag(tx,'email')) return;
  const url=process.env.APP_URL;
  if(!url||url!=='https://yerevanhub.ir')return;
  const user=await one(tx,'SELECT email,language FROM users WHERE id=? AND is_active=1 AND email_verified_at IS NOT NULL AND email_notifications=1',[userId]);
  if(!user)return;
  const copy={
    fa:['اعلان جدید YEREVANHUB','برای مشاهدهٔ اعلان به حساب خود وارد شوید.'],
    en:['New YEREVANHUB notification','Sign in to your account to view the notification.'],
    ru:['Новое уведомление YEREVANHUB','Войдите в аккаунт, чтобы просмотреть уведомление.'],
    hy:['YEREVANHUB-ի նոր ծանուցում','Ծանուցումը դիտելու համար մուտք գործեք ձեր հաշիվ։'],
  };
  const [subject,text]=copy[String(user.language) as keyof typeof copy]??copy.fa;
  await write(tx,'INSERT OR IGNORE INTO outbox(id,channel,recipient,subject,text,created_at) VALUES(?,?,?,?,?,?)',
    ['residency:'+eventId,'email',user.email,subject,text+'\n'+url+'/#/residency-account',Date.now()]);
}

const serviceSQL = `SELECT s.id,s.slug,s.status,s.version,r.payload FROM residency_services s JOIN residency_service_revisions r
  ON r.service_id=s.id AND r.version=s.version`;
function serviceRecord(row: Row): ResidencyService {
  return {...JSON.parse(String(row.payload)),id:row.id,slug:row.slug,status:row.status,version:row.version};
}
export async function services(tx: Transaction, publicOnly: boolean, offset=0, size=24, serviceSlug?: string) {
  if (publicOnly && !await flag(tx,'publicPages')) return [];
  const filters = publicOnly ? " WHERE s.status='published'" : ' WHERE 1=1';
  const slugFilter = serviceSlug ? ' AND s.slug=?' : '';
  const rows = await select(tx,serviceSQL+filters+slugFilter+' ORDER BY s.priority DESC,s.slug LIMIT ? OFFSET ?',
    [...(serviceSlug?[serviceSlug]:[]),size,offset]);
  return rows.map(serviceRecord);
}
export async function saveService(tx: Transaction, user: User, input: z.infer<typeof serviceInput>) {
  const {id,version,slug,status,...payload} = input;
  const existing = id ? await one(tx,'SELECT * FROM residency_services WHERE id=?',[id]) : undefined;
  if (id && !existing) throw new ResidencyError(404,'missing');
  if (existing) checkVersion(existing,version ?? 0);
  if (existing && existing.slug !== slug) throw new ResidencyError(409,'slugLocked');
  if (await one(tx,'SELECT 1 FROM residency_services WHERE slug=? AND id<>?',[slug,id??''])) throw new ResidencyError(409,'slugTaken');
  if (status === 'published' && (!payload.sources.length || payload.sources.some(s => s.verifiedOn>activeDate() || s.nextReview<activeDate())))
    throw new ResidencyError(409,'review');
  const serviceId = id ?? randomUUID(), revision = Number(existing?.version ?? 0)+1, time = now();
  await write(tx,`INSERT INTO residency_services(id,slug,status,version,priority,updated_at) VALUES(?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET status=excluded.status,version=excluded.version,priority=excluded.priority,updated_at=excluded.updated_at`,
    [serviceId,slug,status,revision,payload.priority,time]);
  await write(tx,'INSERT INTO residency_service_revisions VALUES(?,?,?,?,?)',[serviceId,revision,JSON.stringify(payload),user.id,time]);
  await audit(tx,user.id,'service_'+status,serviceId);
  return {id:serviceId,version:revision};
}
export async function readIntake(tx: Transaction, caseId: string) {
  const row = await one(tx,'SELECT payload FROM residency_application_intake WHERE case_id=?',[caseId]);
  return row ? JSON.parse(String(row.payload)) as ResidencyIntake : undefined;
}
async function saveIntake(tx: Transaction, caseId: string, intake: ResidencyIntake) {
  await write(tx,`INSERT INTO residency_application_intake(case_id,payload) VALUES(?,?)
    ON CONFLICT(case_id) DO UPDATE SET payload=excluded.payload`,[caseId,JSON.stringify(intake)]);
}
export async function createDraft(tx: Transaction, user: User, input: z.infer<typeof application>) {
  const existing = await one(tx,'SELECT id,reference,status,version,service_id FROM residency_cases WHERE owner_id=? AND request_id=?',[user.id,input.requestId]);
  if (existing) {
    if (existing.service_id !== input.serviceId) throw new ResidencyError(409,'conflict');
    return {id:existing.id,reference:existing.reference,status:existing.status,version:existing.version};
  }
  const service = await one(tx,serviceSQL+" WHERE s.id=? AND s.status='published'",[input.serviceId]);
  if (!service) throw new ResidencyError(404,'missing');
  const time = now(), id = randomUUID(), reference = 'RES-'+time.slice(0,4)+'-'+randomBytes(8).toString('hex').toUpperCase();
  await write(tx,`INSERT INTO residency_cases(id,reference,owner_id,service_id,service_version,status,circumstances,
    language,consultation,created_at,updated_at,request_id) VALUES(?,?,?,?,?,'draft',?,?,?,?,?,?)`,
    [id,reference,user.id,input.serviceId,service.version,input.circumstances,input.language,input.consultation,time,time,input.requestId]);
  if(input.intake) await saveIntake(tx,id,input.intake);
  for (const item of serviceRecord(service).checklist)
    await write(tx,'INSERT INTO residency_case_requirements VALUES(?,?,?,?)',[randomUUID(),id,item.key,JSON.stringify(item)]);
  return {id,reference,status:'draft',version:1};
}
export async function editDraft(tx: Transaction, record: Row, input: z.infer<typeof editApplication>) {
  checkVersion(record,input.version);
  if (record.status !== 'draft') throw new ResidencyError(409,'conflict');
  await write(tx,'UPDATE residency_cases SET circumstances=?,language=?,consultation=?,updated_at=?,version=version+1 WHERE id=?',
    [input.circumstances,input.language,input.consultation,now(),record.id]);
  if(input.intake) await saveIntake(tx,String(record.id),input.intake);
}
export const residencyNotice = 'residency-2026-12-18-v1';
export async function transition(tx: Transaction, record: Row, user: User, mode: CaseMode, target: ResidencyStatus, version: number, reason: string) {
  if (mode==='applicant' && target==='submitted' && record.submitted_at) return;
  checkVersion(record,version);
  const from=String(record.status) as ResidencyStatus;
  if (!(residencyWorkflow[from] as readonly string[]).includes(target)) throw new ResidencyError(409,'transition');
  if (mode==='applicant' && !['submitted','withdrawn'].includes(target)
    || mode!=='applicant' && (from==='draft'||['submitted','withdrawn','authority','outcome','additional'].includes(target))
    || mode!=='admin' && target==='archived') throw new ResidencyError(403,'forbidden');
  if (['withdrawn','cancelled','archived','hold'].includes(target) && !reason) throw new ResidencyError(400,'reason');
  const time=now();
  if(target==='submitted') {
    const intake=await readIntake(tx,String(record.id));
    if(!intake?.fullName||!intake.nationality||!intake.currentCountry||!intake.permitStatus
      ||!String(record.circumstances).trim()||(record.consultation==='phone'&&!intake.contactPhone))
      throw new ResidencyError(400,'intakeIncomplete');
    if(!await one(tx,"SELECT 1 FROM residency_services WHERE id=? AND status='published'",[record.service_id]))
      throw new ResidencyError(409,'unavailable');
    await write(tx,'UPDATE residency_cases SET submitted_at=?,terms_version=? WHERE id=?',[time,residencyNotice,record.id]);
  }
  await write(tx,'UPDATE residency_cases SET status=?,updated_at=?,version=version+1 WHERE id=?',[target,time,record.id]);
  await audit(tx,user.id,'status',from+':'+target,String(record.id),reason);
  if(target==='submitted') {
    const managers=await select(tx,"SELECT id FROM users WHERE role='admin' AND is_active=1");
    for(const manager of managers)await notify(tx,String(manager.id),'submission');
  } else if (mode!=='applicant') await notify(tx,String(record.owner_id),'status');
}
export async function assign(tx: Transaction, record: Row, actor: User, userId: string|null, reason: string, version: number) {
  checkVersion(record,version);
  if (['draft','archived','completed','withdrawn','cancelled'].includes(String(record.status))) throw new ResidencyError(409,'transition');
  if (record.specialist_id === userId) return;
  if (userId) {
    const candidate=await one(tx,`SELECT s.workload_limit,(SELECT count(*) FROM residency_cases c WHERE c.specialist_id=s.user_id
      AND c.status NOT IN ('archived','completed','withdrawn','cancelled')) AS assigned FROM residency_specialists s
      JOIN users u ON u.id=s.user_id WHERE s.user_id=? AND s.active=1 AND u.is_active=1`,[userId]);
    if(!candidate || Number(candidate.assigned)>=Number(candidate.workload_limit)) throw new ResidencyError(409,'workload');
  }
  await write(tx,'UPDATE residency_cases SET specialist_id=?,updated_at=?,version=version+1 WHERE id=?',[userId,now(),record.id]);
  await audit(tx,actor.id,'assignment',userId??'',String(record.id),reason);
  await notify(tx,String(record.owner_id),'assignment');
  if (userId) await notify(tx,userId,'assignment');
}
