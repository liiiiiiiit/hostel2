import { randomUUID } from 'node:crypto';
import type { Row, Transaction } from '@libsql/client';
import type { User } from '../src/types/index.js';
import { z } from 'zod';
import { activeDate, audit, checkVersion, notify, now, one, requireFlag, ResidencyError, select, write, type CaseMode } from './residency-storage.js';
import { day, method, money, note, timestamp, version } from './residency-validation.js';

export const appointmentInput = z.strictObject({
  startsAt:timestamp, minutes:z.number().int().min(15).max(180), method,
  instructions:z.string().trim().max(1000),
});
export async function schedule(tx: Transaction, record: Row, actor: User, input: z.infer<typeof appointmentInput>, previous?: Row) {
  await requireFlag(tx,'scheduling');
  if (!record.specialist_id || ['draft','archived','cancelled','completed','withdrawn'].includes(String(record.status)))
    throw new ResidencyError(409,'transition');
  const start = new Date(input.startsAt), end = new Date(start.getTime()+input.minutes*60000);
  if (start <= new Date() || start.getTime() > Date.now()+366*86400000) throw new ResidencyError(400,'invalid');
  const startsAt=start.toISOString(), endsAt=end.toISOString();
  if(!await one(tx,`SELECT 1 FROM residency_availability a JOIN residency_specialists s ON s.user_id=a.specialist_id
    JOIN users u ON u.id=s.user_id WHERE s.user_id=? AND s.active=1 AND u.is_active=1 AND a.starts_at<=? AND a.ends_at>=?`,
    [record.specialist_id,startsAt,endsAt])) throw new ResidencyError(409,'slot');
  if(await one(tx,`SELECT 1 FROM residency_appointments a JOIN residency_cases c ON a.case_id=c.id
    WHERE (a.specialist_id=? OR c.owner_id=?) AND a.status='scheduled' AND a.id<>? AND a.starts_at<? AND a.ends_at>?`,
    [record.specialist_id,record.owner_id,previous?.id??'',endsAt,startsAt])) throw new ResidencyError(409,'slot');
  const id=String(previous?.id??randomUUID());
  if (previous) await write(tx,`UPDATE residency_appointments SET specialist_id=?,starts_at=?,ends_at=?,method=?,instructions=?,
    version=version+1 WHERE id=?`,[record.specialist_id,startsAt,endsAt,input.method,input.instructions,id]);
  else await write(tx,`INSERT INTO residency_appointments(id,case_id,specialist_id,starts_at,ends_at,method,instructions,status)
    VALUES(?,?,?,?,?,?,?,'scheduled')`,[id,record.id,record.specialist_id,startsAt,endsAt,input.method,input.instructions]);
  await audit(tx,actor.id,previous?'appointment_rescheduled':'appointment_scheduled',id,String(record.id));
  await notify(tx,String(record.owner_id),'appointment');
  return {id};
}
export const appointmentChange = z.discriminatedUnion('action',[
  appointmentInput.extend({action:z.literal('reschedule'),version}),
  z.strictObject({action:z.enum(['cancelled','completed','no_show']),version,reason:note}),
]);
export async function changeAppointment(tx: Transaction, record: Row, actor: User, mode: CaseMode, id: string, input: z.infer<typeof appointmentChange>) {
  const appointment=await one(tx,'SELECT * FROM residency_appointments WHERE id=? AND case_id=?',[id,record.id]);
  if (!appointment) throw new ResidencyError(404,'missing');
  checkVersion(appointment,input.version);
  if (appointment.status!=='scheduled') throw new ResidencyError(409,'transition');
  if (mode==='applicant' && input.action!=='cancelled') throw new ResidencyError(403,'forbidden');
  if (input.action==='reschedule') return schedule(tx,record,actor,input,appointment);
  if(input.action!=='cancelled' && String(appointment.starts_at)>now()) throw new ResidencyError(409,'transition');
  await write(tx,'UPDATE residency_appointments SET status=?,version=version+1 WHERE id=?',[input.action,id]);
  await audit(tx,actor.id,'appointment_'+input.action,id,String(record.id),input.reason);
  const recipient=mode==='applicant'?record.specialist_id:record.owner_id;
  if(recipient) await notify(tx,String(recipient),'appointment');
  return {id};
}

const quoteItem = z.strictObject({
  category:z.enum(['professional','government','consultation','translation','notarization','other','discount']),
  description:z.string().trim().min(1).max(250), amount:money,
});
export const quoteInput = z.strictObject({items:z.array(quoteItem).min(1).max(20),validUntil:day,version});
export async function offerQuote(tx: Transaction, record: Row, actor: User, input: z.infer<typeof quoteInput>) {
  await requireFlag(tx,'finance');
  checkVersion(record,input.version);
  if (!['review','quotation','payment','consultation','documents','document_review'].includes(String(record.status))
    || input.validUntil<activeDate()) throw new ResidencyError(409,'transition');
  if(await one(tx,"SELECT 1 FROM residency_quotations WHERE case_id=? AND status='accepted'",[record.id]))
    throw new ResidencyError(409,'conflict');
  let amount=0, government=0;
  for(const item of input.items) {
    if(item.category==='government') government+=item.amount;
    else amount+=item.category==='discount'?-item.amount:item.amount;
  }
  if(amount<0 || amount>1_000_000_000 || government>1_000_000_000) throw new ResidencyError(400,'invalid');
  await write(tx,"UPDATE residency_quotations SET status='superseded' WHERE case_id=? AND status='offered'",[record.id]);
  const id=randomUUID();
  await write(tx,"INSERT INTO residency_quotations VALUES(?,?,?,?,?,?,'offered',?)",
    [id,record.id,JSON.stringify(input.items),amount,government,input.validUntil,now()]);
  await setFinancial(tx,record,'quoted');
  await audit(tx,actor.id,'quotation_offered',id,String(record.id));
  await notify(tx,String(record.owner_id),'quotation');
  return {id};
}
async function setFinancial(tx: Transaction, record: Row, status: string) {
  await write(tx,'UPDATE residency_cases SET financial_status=?,version=version+1,updated_at=? WHERE id=?',[status,now(),record.id]);
}
export async function decideQuote(tx: Transaction, record: Row, actor: User, id: string, accept: boolean) {
  await requireFlag(tx,'finance');
  if (['draft','archived','cancelled','completed','withdrawn'].includes(String(record.status))) throw new ResidencyError(409,'transition');
  const quote=await one(tx,'SELECT * FROM residency_quotations WHERE id=? AND case_id=?',[id,record.id]);
  if(!quote || quote.status!=='offered' || String(quote.valid_until)<activeDate()) throw new ResidencyError(409,'conflict');
  await write(tx,'UPDATE residency_quotations SET status=? WHERE id=?',[accept?'accepted':'rejected',id]);
  await setFinancial(tx,record,accept?(quote.amount===0?'paid':'accepted'):'unquoted');
  await audit(tx,actor.id,accept?'quotation_accepted':'quotation_rejected',id,String(record.id));
  if(record.specialist_id) await notify(tx,String(record.specialist_id),'quotation');
}
export const paymentInput=z.strictObject({
  kind:z.enum(['payment','refund']),amount:money.positive(),reference:z.string().trim().regex(/^[a-zA-Z0-9._-]{2,80}$/),
});
export async function recordPayment(tx: Transaction, record: Row, actor: User, id: string, input: z.infer<typeof paymentInput>) {
  await requireFlag(tx,'finance');
  const quote=await one(tx,"SELECT * FROM residency_quotations WHERE id=? AND case_id=? AND status='accepted'",[id,record.id]);
  if(!quote) throw new ResidencyError(404,'missing');
  const match=await one(tx,'SELECT * FROM residency_payments WHERE reference=?',[input.reference]);
  if(match && match.quote_id===id && match.kind===input.kind && match.amount===input.amount) return {id:match.id};
  if(match) throw new ResidencyError(409,'conflict');
  const sums=await one(tx,`SELECT COALESCE(sum(CASE kind WHEN 'payment' THEN amount ELSE -amount END),0) AS net
    FROM residency_payments WHERE quote_id=?`,[id]);
  const total=Number(quote.amount), next=Number(sums.net)+(input.kind==='refund'?-input.amount:input.amount);
  if(next<0||next>total) throw new ResidencyError(409,'balance');
  const paymentId=randomUUID();
  await write(tx,'INSERT INTO residency_payments VALUES(?,?,?,?,?,?,?)',[paymentId,id,input.reference,input.kind,input.amount,actor.id,now()]);
  await setFinancial(tx,record,next===total?'paid':next===0?'refunded':'partial');
  await audit(tx,actor.id,'finance_'+input.kind,paymentId,String(record.id));
  await notify(tx,String(record.owner_id),'payment');
  return {id:paymentId};
}

export async function runResidencyReminders(tx: Transaction) {
  const time=now(), today=activeDate();
  const reminders=await select(tx,`SELECT r.id,r.user_id FROM residency_reminders r JOIN users u ON u.id=r.user_id
    WHERE r.processed_at IS NULL AND r.notify_on<=? AND r.expires_on>=? AND u.is_active=1 ORDER BY r.notify_on LIMIT 100`,[today,today]);
  for(const reminder of reminders) {
    await notify(tx,String(reminder.user_id),'expiry',String(reminder.id));
    await write(tx,'UPDATE residency_reminders SET processed_at=? WHERE id=?',[time,reminder.id]);
  }
  const appointments=await select(tx,`SELECT a.id,a.version,c.owner_id FROM residency_appointments a JOIN residency_cases c ON c.id=a.case_id
    JOIN users u ON u.id=c.owner_id WHERE a.status='scheduled' AND u.is_active=1 AND a.starts_at BETWEEN ? AND ?
      AND NOT EXISTS(SELECT 1 FROM residency_notifications n WHERE n.id='appointment:'||a.id||':'||a.version)
    ORDER BY a.starts_at LIMIT 100`,[time,new Date(Date.now()+24*3600000).toISOString()]);
  for(const appointment of appointments) await notify(tx,String(appointment.owner_id),'appointment',`appointment:${appointment.id}:${appointment.version}`);
  const deadlines=await select(tx,`SELECT c.id,c.due_at,c.specialist_id FROM residency_cases c
    JOIN residency_specialists s ON s.user_id=c.specialist_id JOIN users u ON u.id=s.user_id
    WHERE s.active=1 AND u.is_active=1 AND c.due_at<=? AND c.status NOT IN ('draft','archived','cancelled','withdrawn','completed')
      AND NOT EXISTS(SELECT 1 FROM residency_notifications n WHERE n.id='deadline:'||c.id||':'||c.due_at||':'||s.user_id)
    ORDER BY c.due_at LIMIT 100`,[today]);
  for(const due of deadlines)await notify(tx,String(due.specialist_id),'deadline',`deadline:${due.id}:${due.due_at}:${due.specialist_id}`);
  return reminders.length+appointments.length+deadlines.length;
}
