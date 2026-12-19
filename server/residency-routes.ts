import {residencyCategoryNames} from '../src/i18n/residency-categories.js';
import {assess,assessmentConfig,getAssessment} from './residency-assessment.js';
import express from 'express';
import { createHash, randomUUID } from 'node:crypto';
import type { Row, Transaction } from '@libsql/client';
import { z } from 'zod';
import type { Database } from './database.js';
import type { User } from '../src/types/index.js';
import { revokeAuthorizationSessions } from './authorization.js';
import { activeDate, admin, assign, audit, caseRow, checkVersion, createDraft, editDraft, flag, member, notify, now, one, readIntake,
  principal, requireFlag, ResidencyError, residencyNotice, residencySettings, saveService, select, services, transition, write, type CaseMode } from './residency-storage.js';
import { application, checklistItem, day, editApplication, identifier, language, note, page, serviceInput, settings, slug,
  status, timestamp, version } from './residency-validation.js';
import { attachDocument, documentRow, maxDocumentBytes, prepareDocument, readDocument, uploadAllowed } from './residency-documents.js';
import { appointmentChange, appointmentInput, changeAppointment, decideQuote, offerQuote, paymentInput, quoteInput,
  recordPayment, schedule } from './residency-operations.js';

type Session = (request: express.Request,tx: Transaction)=>Promise<User|null>;
type Operation = (tx: Transaction, req: express.Request, actor: User|null)=>Promise<unknown>;
const idParam = (req:express.Request,key='id') => z.uuid().parse(req.params[key]);
const listQuery=z.strictObject({page,search:z.string().trim().max(56).optional(),status:status.optional()});
const pageQuery=z.strictObject({page});
const terms=z.strictObject({version,notice:z.literal(residencyNotice),accepted:z.literal(true)});
const reasonChange=z.strictObject({version,status,reason:z.string().trim().max(2000).default('')});
const specialistInput=z.strictObject({userId:identifier,active:z.boolean(),languages:z.array(language).max(4),
  specialization:z.string().trim().max(300),qualifications:z.string().trim().max(500),
  limit:z.number().int().min(1).max(200),reason:note,confirmed:z.literal(true)});
const publicFields = 'id,reference,service_id,service_version,status,external_status,financial_status,priority,due_at,created_at,updated_at,submitted_at,version';

export function mountResidency(app: express.Express, db: Database, session: Session) {
  const router=express.Router();
  const privateRouter=express.Router();
  const rate = async (req: express.Request, key: string, limit: number) => {
    const result=await db.sqlTransaction(async tx=>{
      const time=Date.now(), hash=createHash('sha256').update(key).update(req.ip??'unknown').digest('hex');
      await write(tx,'DELETE FROM rate_limits WHERE expires_at<=?',[time]);
      return one(tx,`INSERT INTO rate_limits(key,count,expires_at) VALUES(?,1,?)
        ON CONFLICT(key) DO UPDATE SET count=count+1 RETURNING count`,['residency:'+hash,time+60000]);
    });
    if(Number(result.count)>limit) throw new ResidencyError(429,'rate');
  };
  const localError: express.ErrorRequestHandler=(error, _req,res,_next)=>{
    if(error instanceof ResidencyError) {res.status(error.status).json({code:error.code}); return;}
    if(error instanceof z.ZodError) {res.status(400).json({code:'invalid'}); return;}
    if(error?.type==='entity.too.large') {res.status(413).json({code:'quota'}); return;}
    console.error('Residency request failed');
    res.status(500).json({code:'error'});
  };
  const serve=(mode: 'read'|'write', operation: Operation, isPublic=false): express.RequestHandler =>
    async(req,res,next)=>{
      try {
        if(mode==='write'||isPublic&&req.method!=='GET') await rate(req,mode==='write'?'mutation':'public',mode==='write'?90:180);
        const result=await db.sqlTransaction(async tx=>operation(tx,req,isPublic?null:await session(req,tx)),mode);
        res.json(result);
      } catch(error) {next(error);}
    };
  const read=(operation:Operation)=>serve('read',operation);
  const mutate=(operation:Operation)=>serve('write',operation);
  for(const group of [router,privateRouter]) group.use((req,res,next)=>{
    res.set({'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer'});
    if(req.method==='GET'||req.method==='HEAD') {next();return;}
    try {
      const origin=req.get('origin');
      if(req.get('x-requested-with')==='YerevanHub' && (!origin || new URL(origin).origin===req.protocol+'://'+req.get('host'))) {
        next();return;
      }
    } catch { /* Reject malformed origins. */ }
    res.status(403).json({code:'forbidden'});
  });

  router.get('/availability',serve('read',async tx=>({publicPages:await flag(tx,'publicPages')}),true));
  router.get('/services',serve('read',async(tx,req)=>{
    await requireFlag(tx,'publicPages');
    const {page:current}=pageQuery.parse(req.query);
    return services(tx,true,(current-1)*24);
  },true));
  router.get('/services/:slug',serve('read',async(tx,req)=>{
    await requireFlag(tx,'publicPages');
    const service=(await services(tx,true,0,1,slug.parse(req.params.slug)))[0];
    if(!service) throw new ResidencyError(404,'missing');
    return service;
  },true));
  router.get('/assessment',serve('read',async tx=>{
    await requireFlag(tx,'publicPages');
    return {fields:(await getAssessment(tx)).config.fields};
  },true));
  router.post('/assessment',serve('read',async(tx,req)=>{
    await requireFlag(tx,'publicPages');
    const input=await assess(tx,req.body);
    return (await select(tx,`SELECT s.slug,r.payload FROM residency_services s JOIN residency_service_revisions r
      ON r.service_id=s.id AND r.version=s.version WHERE s.status='published' ORDER BY s.priority DESC,s.slug LIMIT 200`))
      .flatMap(row=>{
        const service=JSON.parse(String(row.payload));
        return service.category[input.language]===input.purpose||input.suggested.has(String(row.slug))
          ? [{slug:row.slug,title:service.title[input.language],sources:service.sources.map((source:{url:string})=>source.url)}] : [];
      });
  },true));
  router.get('/access',read(async(tx,_req,actor)=>{
    const user=member(actor,false);
    return {verified:!!user.emailVerifiedAt,applications:await flag(tx,'applications'),
      specialist:await flag(tx,'specialists')&&!!await one(tx,'SELECT 1 FROM residency_specialists WHERE user_id=? AND active=1',[user.id])};
  }));
  router.get('/specialist/availability',read(async(tx,_req,actor)=>{
    const user=await principal(tx,actor,'specialist');
    return select(tx,'SELECT id,starts_at,ends_at FROM residency_availability WHERE specialist_id=? AND ends_at>? ORDER BY starts_at LIMIT 100',[user.id,now()]);
  }));
  router.post('/specialist/availability',mutate(async(tx,req,actor)=>{
    const user=await principal(tx,actor,'specialist');
    await requireFlag(tx,'scheduling');
    const input=z.strictObject({startsAt:timestamp,endsAt:timestamp}).parse(req.body);
    const starts=new Date(input.startsAt),ends=new Date(input.endsAt);
    if(starts<=new Date()||ends<=starts||ends.getTime()-starts.getTime()>86400000||starts.getTime()>Date.now()+366*86400000)
      throw new ResidencyError(400,'invalid');
    if(await one(tx,'SELECT 1 FROM residency_availability WHERE specialist_id=? AND starts_at<? AND ends_at>?',[user.id,ends.toISOString(),starts.toISOString()]))
      throw new ResidencyError(409,'slot');
    const id=randomUUID();
    await write(tx,'INSERT INTO residency_availability VALUES(?,?,?,?)',[id,user.id,starts.toISOString(),ends.toISOString()]);
    await audit(tx,user.id,'availability_added',id);
    return {id};
  }));
  router.post('/specialist/availability/:id/remove',mutate(async(tx,req,actor)=>{
    const user=await principal(tx,actor,'specialist'), id=idParam(req);
    z.strictObject({}).parse(req.body);
    const slot=await one(tx,'SELECT * FROM residency_availability WHERE id=? AND specialist_id=?',[id,user.id]);
    if(!slot)throw new ResidencyError(404,'missing');
    if(await one(tx,"SELECT 1 FROM residency_appointments WHERE specialist_id=? AND status='scheduled' AND starts_at<? AND ends_at>?",
      [user.id,slot.ends_at,slot.starts_at])) throw new ResidencyError(409,'slot');
    await write(tx,'DELETE FROM residency_availability WHERE id=?',[id]);
    await audit(tx,user.id,'availability_removed',id);
    return {ok:true};
  }));
  router.post('/applications',mutate(async(tx,req,actor)=>{
    await requireFlag(tx,'applications');
    return createDraft(tx,member(actor),application.parse(req.body));
  }));

  const groups: { router:express.Router; root:string; mode:CaseMode }[] = [
    {router,root:'/cases',mode:'applicant'},
    {router,root:'/specialist/cases',mode:'specialist'},
    {router:privateRouter,root:'/cases',mode:'admin'},
  ];
  for(const {router:target,root,mode} of groups) {
    const base=root+'/:id';
    const caseOperation=(operation:(tx:Transaction,req:express.Request,record:Row,user:User)=>Promise<unknown>):Operation =>
      async(tx,req,actor)=>{
        const {record,user}=await caseRow(tx,actor,mode,idParam(req));
        return operation(tx,req,record,user);
      };
    target.get(root+'/overview',read(async(tx,_req,actor)=>{
      const user=await principal(tx,actor,mode);
      const condition=mode==='admin'?"c.status<>'draft'":mode==='applicant'?'c.owner_id=?':"c.specialist_id=? AND c.status<>'draft'";
      const args=mode==='admin'?[]:[user.id];
      const counts=await select(tx,`SELECT c.status,count(*) AS total FROM residency_cases c WHERE ${condition} GROUP BY c.status`,args);
      const pending=await one(tx,`SELECT count(*) AS total FROM residency_documents d
        JOIN residency_case_requirements r ON r.id=d.requirement_id JOIN residency_cases c ON c.id=r.case_id
        WHERE ${condition} AND d.status='pending'`,args);
      const unread=await one(tx,'SELECT count(*) AS total FROM residency_notifications WHERE user_id=? AND read_at IS NULL',[user.id]);
      const unreadMessages=await one(tx,`SELECT count(*) AS total FROM residency_messages m JOIN residency_cases c ON m.case_id=c.id
        WHERE ${condition} ${mode==='applicant'?"AND m.audience='applicant'":''} AND m.sender_id<>?
          AND NOT EXISTS(SELECT 1 FROM residency_message_reads r WHERE r.user_id=? AND r.message_id=m.id)`,[...args,user.id,user.id]);
      const appointments=await select(tx,`SELECT a.id,a.starts_at,a.method,c.reference FROM residency_appointments a
        JOIN residency_cases c ON c.id=a.case_id WHERE ${condition} AND a.status='scheduled' AND a.starts_at>=?
        ORDER BY a.starts_at LIMIT 12`,[...args,now()]);
      return {counts,pending:Number(pending.total),unread:Number(unread.total),unreadMessages:Number(unreadMessages.total),appointments};
    }));
    target.get(root,read(async(tx,req,actor)=>{
      const user=await principal(tx,actor,mode), q=listQuery.parse(req.query);
      const scope=mode==='admin'?"c.status<>'draft'":mode==='applicant'?'c.owner_id=?':"c.specialist_id=? AND c.status<>'draft'";
      const args=mode==='admin'?[]:[user.id];
      return select(tx,`SELECT ${publicFields.split(',').map(field=>'c.'+field).join(',')},s.slug
        FROM residency_cases c JOIN residency_services s ON c.service_id=s.id WHERE ${scope}
        AND (? IS NULL OR c.status=?) AND (? IS NULL OR instr(c.reference,upper(?))>0)
        ORDER BY c.updated_at DESC,c.id LIMIT 25 OFFSET ?`,
        [...args,q.status??null,q.status??null,q.search??null,q.search??null,(q.page-1)*25]);
    }));
    target.get(base,read(caseOperation(async(tx,_req,record)=>{
      const columns=Object.fromEntries(publicFields.split(',').map(key=>[key,record[key]]));
      const service=await one(tx,'SELECT payload FROM residency_service_revisions WHERE service_id=? AND version=?',[record.service_id,record.service_version]);
      const owner=mode==='applicant'?undefined:await one(tx,'SELECT name,email FROM users WHERE id=?',[record.owner_id]);
      const assigned=record.specialist_id?await one(tx,`SELECT u.name FROM users u JOIN residency_specialists s ON s.user_id=u.id
        WHERE u.id=? AND u.is_active=1 AND s.active=1`,[record.specialist_id]):undefined;
      return {...columns,language:record.language,circumstances:record.circumstances,consultation:record.consultation,
        intake:await readIntake(tx,String(record.id)),
        title:JSON.parse(String(service.payload)).title, owner,assigned, ...(mode==='admin'?{specialistId:record.specialist_id}:{}),
        canUpload:mode==='applicant'&&await flag(tx,'documents'),
        canSchedule:mode!=='applicant'&&await flag(tx,'scheduling'),
        canFinance:await flag(tx,'finance'),
        history:await select(tx,"SELECT target,created_at FROM residency_audit WHERE case_id=? AND kind='status' ORDER BY sequence DESC LIMIT 100",[record.id]),
        requirements:(await select(tx,'SELECT id,payload FROM residency_case_requirements WHERE case_id=? ORDER BY rowid LIMIT 75',[record.id]))
          .map(row=>({id:row.id,...JSON.parse(String(row.payload))})),
        documents:await select(tx,`SELECT d.id,d.requirement_id,d.revision,d.status,d.feedback,d.mime,d.created_at FROM residency_documents d
          JOIN residency_case_requirements r ON r.id=d.requirement_id WHERE r.case_id=? AND d.status<>'deleted' ORDER BY d.created_at DESC LIMIT 100`,[record.id]),
        appointments:await select(tx,'SELECT id,starts_at,ends_at,method,status,instructions,version FROM residency_appointments WHERE case_id=? ORDER BY starts_at DESC LIMIT 50',[record.id]),
        quotations:(await select(tx,'SELECT * FROM residency_quotations WHERE case_id=? ORDER BY created_at DESC LIMIT 30',[record.id]))
          .map(row=>({...row,items:JSON.parse(String(row.items))})),
        payments:await select(tx,`SELECT p.id,p.quote_id,p.kind,p.amount,p.reference,p.created_at FROM residency_payments p
          JOIN residency_quotations q ON q.id=p.quote_id WHERE q.case_id=? ORDER BY p.created_at DESC LIMIT 100`,[record.id]),
        tasks:mode==='applicant'?undefined:await select(tx,'SELECT * FROM residency_tasks WHERE case_id=? ORDER BY due_at LIMIT 100',[record.id]),
      };
    })));
    target.get(base+'/messages',read(caseOperation(async(tx,req,record,user)=>{
      const {page:current}=pageQuery.parse(req.query);
      return select(tx,`SELECT m.id,m.body,m.audience,m.created_at,u.name,(m.sender_id=?) AS mine,r.read_at
        FROM residency_messages m JOIN users u ON u.id=m.sender_id LEFT JOIN residency_message_reads r ON r.message_id=m.id AND r.user_id=?
        WHERE m.case_id=? ${mode==='applicant'?"AND m.audience='applicant'":''} ORDER BY m.created_at DESC,m.id LIMIT 25 OFFSET ?`,
        [user.id,user.id,record.id,(current-1)*25]);
    })));
    target.post(base+'/messages/read',mutate(caseOperation(async(tx,req,record,user)=>{
      const {ids}=z.strictObject({ids:z.array(z.uuid()).min(1).max(25)}).parse(req.body);
      const placeholders=ids.map(()=>'?').join(',');
      await write(tx,`INSERT OR IGNORE INTO residency_message_reads
        SELECT m.id,?,? FROM residency_messages m WHERE m.case_id=? AND m.id IN (${placeholders})
          AND m.sender_id<>? ${mode==='applicant'?"AND m.audience='applicant'":''}`,
        [user.id,now(),record.id,...ids,user.id]);
      return {ok:true};
    })));
    target.post(base+'/messages',mutate(caseOperation(async(tx,req,record,user)=>{
      const {body,audience}=z.strictObject({body:note,audience:z.enum(['applicant','staff'])}).parse(req.body);
      if(mode==='applicant'&&audience==='staff') throw new ResidencyError(403,'forbidden');
      if(['draft','archived'].includes(String(record.status))) throw new ResidencyError(409,'transition');
      const id=randomUUID();
      await write(tx,'INSERT INTO residency_messages VALUES(?,?,?,?,?,?)',[id,record.id,user.id,audience,body,now()]);
      const recipient=mode==='applicant'?record.specialist_id:audience==='applicant'?record.owner_id:null;
      if(recipient) await notify(tx,String(recipient),'message');
      return {id};
    })));
    target.post(base+'/status',mutate(caseOperation(async(tx,req,record,user)=>{
      const update=reasonChange.parse(req.body);
      if(mode==='applicant'&&update.status!=='withdrawn') throw new ResidencyError(403,'forbidden');
      await transition(tx,record,user,mode,update.status,update.version,update.reason);
      return {ok:true};
    })));
    target.post(base+'/appointments/:appointment',mutate(caseOperation(async(tx,req,record,user)=>
      changeAppointment(tx,record,user,mode,idParam(req,'appointment'),appointmentChange.parse(req.body)))));
    if(mode!=='applicant') {
      target.post(base+'/appointments',mutate(caseOperation(async(tx,req,record,user)=>schedule(tx,record,user,appointmentInput.parse(req.body)))));
      target.post(base+'/requirements',mutate(caseOperation(async(tx,req,record,user)=>{
        if(['draft','archived','completed','withdrawn','cancelled'].includes(String(record.status))) throw new ResidencyError(409,'transition');
        const {item,reason}=z.strictObject({item:checklistItem,reason:note}).parse(req.body);
        if(await one(tx,'SELECT 1 FROM residency_case_requirements WHERE case_id=? AND item_key=?',[record.id,item.key]))
          throw new ResidencyError(409,'conflict');
        const count=await one(tx,'SELECT count(*) AS n FROM residency_case_requirements WHERE case_id=?',[record.id]);
        if(Number(count.n)>=75) throw new ResidencyError(409,'quota');
        const id=randomUUID();
        await write(tx,'INSERT INTO residency_case_requirements VALUES(?,?,?,?)',[id,record.id,item.key,JSON.stringify(item)]);
        await audit(tx,user.id,'requirement_added',id,String(record.id),reason);
        await notify(tx,String(record.owner_id),'document');
        return {id};
      })));
      target.post(base+'/tasks',mutate(caseOperation(async(tx,req,record,user)=>{
        const input=z.strictObject({body:note,dueAt:timestamp}).parse(req.body), id=randomUUID();
        if(['draft','archived'].includes(String(record.status))) throw new ResidencyError(409,'transition');
        await write(tx,'INSERT INTO residency_tasks VALUES(?,?,?,?,?,NULL)',[id,record.id,input.body,input.dueAt,now()]);
        await audit(tx,user.id,'task_added',id,String(record.id));
        return {id};
      })));
      target.post(base+'/tasks/:task',mutate(caseOperation(async(tx,req,record,user)=>{
        z.strictObject({}).parse(req.body);
        const id=idParam(req,'task');
        if(!(await write(tx,'UPDATE residency_tasks SET completed_at=? WHERE id=? AND case_id=? AND completed_at IS NULL',[now(),id,record.id])).rowsAffected)
          throw new ResidencyError(404,'missing');
        await audit(tx,user.id,'task_completed',id,String(record.id));
        return {ok:true};
      })));
      target.post(base+'/documents/:document/review',mutate(caseOperation(async(tx,req,record,user)=>{
        await requireFlag(tx,'documents');
        const input=z.strictObject({status:z.enum(['accepted','correction','rejected']),reason:z.string().trim().max(2000)}).parse(req.body);
        const document=await documentRow(tx,String(record.id),idParam(req,'document'));
        if(document.status!=='pending') throw new ResidencyError(409,'conflict');
        if(input.status!=='accepted'&&!input.reason) throw new ResidencyError(400,'reason');
        await write(tx,'UPDATE residency_documents SET status=?,reviewed_by=?,feedback=? WHERE id=?',[input.status,user.id,input.reason,document.id]);
        await audit(tx,user.id,'document_'+input.status,String(document.id),String(record.id));
        await notify(tx,String(record.owner_id),'document');
        return {ok:true};
      })));
    }
    target.get(base+'/documents/:document/download',async(req,res,next)=>{
      try {
        await rate(req,'document_read',30);
        const file=await db.sqlTransaction(async tx=>{
          const {record,user}=await caseRow(tx,await session(req,tx),mode,idParam(req));
          await requireFlag(tx,'documents');
          const row=await documentRow(tx,String(record.id),idParam(req,'document'));
          const contents=await readDocument(row);
          await audit(tx,user.id,'document_download',String(row.id),String(record.id));
          return {contents,mime:String(row.mime)};
        });
        const extension=({'application/pdf':'pdf','image/jpeg':'jpg','image/png':'png'} as Record<string,string>)[file.mime];
        if(!extension) throw new ResidencyError(503,'storage');
        res.set({'Content-Type':'application/octet-stream','Content-Disposition':`attachment; filename="document.${extension}"`,
          'Content-Security-Policy':"sandbox; default-src 'none'",'X-Content-Type-Options':'nosniff'}).send(file.contents);
      }catch(error){next(error);}
    });
  }

  router.put('/cases/:id/draft',mutate(async(tx,req,actor)=>{
    await requireFlag(tx,'applications');
    const {record}=await caseRow(tx,actor,'applicant',idParam(req));
    await editDraft(tx,record,editApplication.parse(req.body)); return {ok:true};
  }));
  router.post('/cases/:id/submit',mutate(async(tx,req,actor)=>{
    await requireFlag(tx,'applications');
    const {user,record}=await caseRow(tx,actor,'applicant',idParam(req)), input=terms.parse(req.body);
    await transition(tx,record,user,'applicant','submitted',input.version,'');
    return {reference:record.reference};
  }));
  router.post('/cases/:id/quotations/:quote',mutate(async(tx,req,actor)=>{
    const {record,user}=await caseRow(tx,actor,'applicant',idParam(req));
    const {accept}=z.strictObject({accept:z.boolean()}).parse(req.body);
    await decideQuote(tx,record,user,idParam(req,'quote'),accept);
    return {ok:true};
  }));
  router.post('/cases/:id/requirements/:requirement/upload',async(req,_res,next)=>{
    try{
      await rate(req,'document_write',6);
      const id=idParam(req), requirement=idParam(req,'requirement');
      await db.sqlTransaction(async tx=>{
        await requireFlag(tx,'documents');
        const {record,user}=await caseRow(tx,await session(req,tx),'applicant',id);
        await uploadAllowed(tx,user,record,requirement);
      },'read');
      next();
    }catch(error){next(error);}
  },express.raw({type:['application/pdf','image/jpeg','image/png'],limit:maxDocumentBytes}),async(req,res,next)=>{
      try{
        const id=idParam(req), requirement=idParam(req,'requirement');
        const file=await prepareDocument(req.body,(req.get('content-type')??'').split(';')[0]);
        const result=await db.sqlTransaction(async tx=>{
          await requireFlag(tx,'documents');
          const {record,user}=await caseRow(tx,await session(req,tx),'applicant',id);
          return attachDocument(tx,user,record,requirement,file);
        });
        res.status(201).json(result);
      }catch(error){next(error);}
    });
  router.get('/notifications',read(async(tx,_req,actor)=>{
    const user=member(actor);
    return select(tx,'SELECT id,event,created_at,read_at FROM residency_notifications WHERE user_id=? ORDER BY created_at DESC,id LIMIT 50',[user.id]);
  }));
  router.post('/notifications/read',mutate(async(tx,req,actor)=>{
    const user=member(actor), input=z.strictObject({ids:z.array(z.string().max(100)).max(50)}).parse(req.body);
    for(const id of input.ids) await write(tx,'UPDATE residency_notifications SET read_at=? WHERE id=? AND user_id=? AND read_at IS NULL',[now(),id,user.id]);
    return {ok:true};
  }));
  router.get('/reminders',read(async(tx,_req,actor)=>{
    const user=member(actor);
    return select(tx,'SELECT expires_on,notify_on,processed_at FROM residency_reminders WHERE user_id=? ORDER BY notify_on',[user.id]);
  }));
  router.post('/reminders',mutate(async(tx,req,actor)=>{
    const user=member(actor), {expiry,optIn}=z.strictObject({expiry:day.nullable(),optIn:z.boolean()}).parse(req.body);
    if(optIn&&(!expiry||expiry<activeDate())) throw new ResidencyError(400,'invalid');
    await write(tx,'DELETE FROM residency_reminders WHERE user_id=?',[user.id]);
    if(expiry&&optIn) for(const days of [30,7,1]) {
      const notice=new Date(Date.parse(expiry)-days*86400000).toISOString().slice(0,10);
      if(notice>=activeDate()) await write(tx,'INSERT INTO residency_reminders VALUES(?,?,?,?,NULL)',[randomUUID(),user.id,expiry,notice]);
    }
    return {ok:true};
  }));
  router.post('/privacy',mutate(async(tx,req,actor)=>{
    const user=member(actor), {kind}=z.strictObject({kind:z.enum(['access','correction','deletion'])}).parse(req.body);
    const existing=await one(tx,'SELECT id FROM residency_privacy_requests WHERE user_id=? AND kind=? AND resolved_at IS NULL',[user.id,kind]);
    if(existing) return {id:existing.id};
    const id=randomUUID();
    await write(tx,'INSERT INTO residency_privacy_requests VALUES(?,?,?,?,NULL)',[id,user.id,kind,now()]);
    await audit(tx,user.id,'privacy_requested',id);
    return {id};
  }));

  privateRouter.get('/assessment',read(async(tx,_req,actor)=>{
    admin(actor);return getAssessment(tx);
  }));
  privateRouter.put('/assessment',mutate(async(tx,req,actor)=>{
    const user=admin(actor),input=z.strictObject({config:assessmentConfig,version,reason:note}).parse(req.body);
    if(input.version!==(await getAssessment(tx)).version)throw new ResidencyError(409,'stale');
    for(const rule of input.config.suggestions)if(!await one(tx,'SELECT id FROM residency_services WHERE slug=?',[rule.service]))
      throw new ResidencyError(400,'invalid');
    await write(tx,'UPDATE residency_assessment SET payload=?,version=version+1 WHERE id=1',[JSON.stringify(input.config)]);
    await audit(tx,user.id,'assessment_updated','assessment',null,input.reason);
    return {ok:true};
  }));
  privateRouter.get('/settings',read(async(tx,_req,actor)=>{
    admin(actor);
    return {...await residencySettings(tx),casesReady:process.env.RESIDENCY_CASES_READY==='true',documentsReady:await flag(tx,'documents')};
  }));
  privateRouter.put('/settings',mutate(async(tx,req,actor)=>{
    const user=admin(actor), input=z.strictObject({flags:settings,version,reason:note,confirmed:z.literal(true)}).parse(req.body);
    if(input.flags.documents && process.env.RESIDENCY_DOCUMENTS_READY!=='true') throw new ResidencyError(409,'storage');

    if((await residencySettings(tx)).version!==input.version) throw new ResidencyError(409,'stale');
    await write(tx,'UPDATE residency_settings SET flags=?,version=version+1 WHERE id=1',[JSON.stringify(input.flags)]);
    await audit(tx,user.id,'settings','residency',null,input.reason);
    return {ok:true};
  }));
  privateRouter.get('/services',read(async(tx,req,actor)=>{
    admin(actor); return services(tx,false,(pageQuery.parse(req.query).page-1)*24);
  }));
  privateRouter.get('/services/:id/revisions',read(async(tx,req,actor)=>{
    admin(actor);
    const id=idParam(req),{page:current}=pageQuery.parse(req.query);
    return select(tx,`SELECT revision.version,revision.created_at,u.name AS reviewer FROM residency_service_revisions revision
      JOIN users u ON u.id=revision.author_id WHERE revision.service_id=? ORDER BY revision.version DESC LIMIT 25 OFFSET ?`,[id,(current-1)*25]);
  }));
  privateRouter.post('/services/initial-drafts',mutate(async(tx,req,actor)=>{
    const user=admin(actor);
    z.strictObject({confirmed:z.literal(true)}).parse(req.body);
    const blank={fa:'',en:'',ru:'',hy:''};
    const slugs=['temporary-residence','permanent-residence','employment-residence','business-residence','study-residence',
      'family-residence','special-residence','application-before-expiry','company-registration','social-number','translation-notarization',
      'immigration-consultation','administrative-assistance'];
    let created=0;
    for(const [index,title] of residencyCategoryNames.entries()){
      const slug=slugs[index];
      if(await one(tx,'SELECT 1 FROM residency_services WHERE slug=?',[slug]))continue;
      await saveService(tx,user,serviceInput.parse({slug,title,category:title,description:title,status:'draft',
        details:blank,eligibility:blank,process:blank,faq:blank,terms:blank,duration:blank,extraCosts:blank,
        cover:'',featured:false,priority:0,priceMode:'quote',fee:null,governmentEstimate:null,consultation:true,sources:[],checklist:[]}));
      created++;
    }
    return {created};
  }));
  privateRouter.put('/services',mutate(async(tx,req,actor)=>saveService(tx,admin(actor),serviceInput.parse(req.body))));
  privateRouter.get('/specialists',read(async(tx,req,actor)=>{
    admin(actor); const {page:current}=pageQuery.parse(req.query);
    return select(tx,`SELECT s.*,u.name,u.email,
      (SELECT count(*) FROM residency_cases c WHERE c.specialist_id=s.user_id AND c.status NOT IN ('archived','completed','withdrawn','cancelled')) AS assigned
      FROM residency_specialists s JOIN users u ON u.id=s.user_id ORDER BY u.name,u.id LIMIT 25 OFFSET ?`,[(current-1)*25]);
  }));
  privateRouter.put('/specialists',mutate(async(tx,req,actor)=>{
    const user=admin(actor), input=specialistInput.parse(req.body);
    const target=await one(tx,"SELECT id FROM users WHERE (id=? OR email=? COLLATE NOCASE) AND role='traveler' AND is_active=1",[input.userId,input.userId]);
    if(!target) throw new ResidencyError(404,'missing');
    await write(tx,`INSERT INTO residency_specialists VALUES(?,?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET
      active=excluded.active,languages=excluded.languages,specialization=excluded.specialization,qualifications=excluded.qualifications,
      workload_limit=excluded.workload_limit,updated_at=excluded.updated_at`,
      [target.id,input.active?1:0,JSON.stringify([...new Set(input.languages)]),input.specialization,input.qualifications,input.limit,now()]);
    if(!input.active) await revokeAuthorizationSessions(tx,String(target.id));
    await audit(tx,user.id,input.active?'specialist_enabled':'specialist_suspended',String(target.id),null,input.reason);
    return {ok:true};
  }));
  privateRouter.post('/cases/:id/assignment',mutate(async(tx,req,actor)=>{
    const {user,record}=await caseRow(tx,actor,'admin',idParam(req));
    const input=z.strictObject({userId:identifier.nullable(),version,reason:note,confirmed:z.literal(true)}).parse(req.body);
    await assign(tx,record,user,input.userId,input.reason,input.version);
    return {ok:true};
  }));
  privateRouter.post('/cases/:id/priority',mutate(async(tx,req,actor)=>{
    const {user,record}=await caseRow(tx,actor,'admin',idParam(req));
    const input=z.strictObject({priority:z.number().int().min(0).max(3),dueAt:day.nullable(),version,reason:note}).parse(req.body);
    checkVersion(record,input.version);
    await write(tx,'UPDATE residency_cases SET priority=?,due_at=?,version=version+1,updated_at=? WHERE id=?',[input.priority,input.dueAt,now(),record.id]);
    await audit(tx,user.id,'priority',String(record.id),String(record.id),input.reason);
    return {ok:true};
  }));
  privateRouter.post('/cases/:id/quotations',mutate(async(tx,req,actor)=>{
    const {user,record}=await caseRow(tx,actor,'admin',idParam(req));
    return offerQuote(tx,record,user,quoteInput.parse(req.body));
  }));
  privateRouter.post('/cases/:id/quotations/:quote/payments',mutate(async(tx,req,actor)=>{
    const {user,record}=await caseRow(tx,actor,'admin',idParam(req));
    return recordPayment(tx,record,user,idParam(req,'quote'),paymentInput.parse(req.body));
  }));
  privateRouter.post('/cases/:id/external',mutate(async(tx,req,actor)=>{
    const {user,record}=await caseRow(tx,actor,'admin',idParam(req));
    await requireFlag(tx,'documents');
    const input=z.strictObject({status:z.enum(['submitted','additional','approved','refused','withdrawn']),document:z.uuid(),
      occurredAt:timestamp,version,reason:note,confirmed:z.literal(true)}).parse(req.body);
    checkVersion(record,input.version);
    const valid=input.status==='submitted'?record.status==='ready'&&record.external_status==='unrecorded'
      : (record.status==='authority'||record.status==='additional')&&['submitted','additional'].includes(String(record.external_status));
    const document=await documentRow(tx,String(record.id),input.document);
    if(!valid||document.status!=='accepted'||new Date(input.occurredAt)>new Date()) throw new ResidencyError(409,'transition');
    const id=randomUUID(), next=input.status==='submitted'?'authority':input.status==='additional'?'additional':'outcome';
    await write(tx,'INSERT INTO residency_external_events VALUES(?,?,?,?,?,?,?)',
      [id,record.id,input.document,user.id,input.status,new Date(input.occurredAt).toISOString(),now()]);
    await write(tx,'UPDATE residency_cases SET external_status=?,status=?,updated_at=?,version=version+1 WHERE id=?',
      [input.status,next,now(),record.id]);
    await audit(tx,user.id,'external_'+input.status,id,String(record.id),input.reason);
    await audit(tx,user.id,'status',record.status+':'+next,String(record.id));
    await notify(tx,String(record.owner_id),'status');
    return {id};
  }));
  privateRouter.get('/audit',read(async(tx,req,actor)=>{
    admin(actor);
    return select(tx,'SELECT * FROM residency_audit ORDER BY sequence DESC LIMIT 25 OFFSET ?',[(pageQuery.parse(req.query).page-1)*25]);
  }));
  privateRouter.get('/privacy',read(async(tx,req,actor)=>{
    admin(actor);
    return select(tx,`SELECT p.*,u.email FROM residency_privacy_requests p JOIN users u ON u.id=p.user_id
      ORDER BY p.created_at DESC,p.id LIMIT 25 OFFSET ?`,[(pageQuery.parse(req.query).page-1)*25]);
  }));
  privateRouter.post('/privacy/:id/resolve',mutate(async(tx,req,actor)=>{
    const user=admin(actor), id=idParam(req);
    const {reason}=z.strictObject({reason:note,confirmed:z.literal(true)}).parse(req.body);
    if(!(await write(tx,'UPDATE residency_privacy_requests SET resolved_at=? WHERE id=? AND resolved_at IS NULL',[now(),id])).rowsAffected)
      throw new ResidencyError(404,'missing');
    await audit(tx,user.id,'privacy_resolved',id,null,reason);
    return {ok:true};
  }));
  for(const target of [router,privateRouter]) {
    target.use((_req,res)=>res.status(404).json({code:'missing'}));
    target.use(localError);
  }
  app.use('/api/residency',router);
  app.use('/api/admin/residency',privateRouter);
}
