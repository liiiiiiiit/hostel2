import sharp from 'sharp';
import { spawn } from 'node:child_process';
import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, open, realpath, opendir, unlink } from 'node:fs/promises';
import { isAbsolute, join, relative, resolve } from 'node:path';
import type { Row, Transaction } from '@libsql/client';
import type { User } from '../src/types/index.js';
import { audit, notify, now, one, ResidencyError, select, write } from './residency-storage.js';

export const maxDocumentBytes = 8 * 1024 * 1024;
function inside(parent: string, target: string) {
  const remainder = relative(parent,target);
  return remainder === '' || (!remainder.startsWith('../') && remainder !== '..' && !isAbsolute(remainder));
}

async function configuration() {
  const configured = process.env.RESIDENCY_PRIVATE_DIR ?? '';
  const key = process.env.RESIDENCY_DOCUMENT_KEY ?? '';
  const scanner = process.env.RESIDENCY_CLAMSCAN ?? '';
  if (!isAbsolute(configured) || !isAbsolute(scanner) || !/^[a-f0-9]{64}$/i.test(key))
    throw new ResidencyError(503,'storage');
  try {
    const root = await realpath(configured);
    const info = await lstat(configured);
    const unsafeRoots=[process.cwd(),'/var/www','/srv/www','/usr/share/nginx/html',process.env.MEDIA_DIRECTORY].filter(Boolean);
    if (root!==resolve(configured) || !info.isDirectory() || info.uid!==process.getuid?.() || (info.mode&0o077)
      || unsafeRoots.some(path=>inside(resolve(path!),root))) throw new Error('storage permissions');
    const environment=process.env.APP_ENV;
    const retention=Number(process.env.RESIDENCY_DOCUMENT_RETENTION_DAYS);
    if(['staging','production'].includes(environment??'')&&(!Number.isInteger(retention)||retention<1||retention>3650))
      throw new Error('retention configuration');
    if (environment==='staging'&&root!=='/var/lib/hostel2-staging/residency-private'
      || environment==='production'&&root!=='/var/lib/hostel2/residency-private') throw new Error('storage isolation');
    return {root,key:Buffer.from(key,'hex'),scanner};
  } catch { throw new ResidencyError(503,'storage'); }
}

function checkType(bytes: Buffer, mime: string) {
  const valid = mime==='application/pdf' ? /^%PDF-[12]\.\d/.test(bytes.subarray(0,9).toString('ascii')) &&
      /%%EOF\s*$/.test(bytes.subarray(-1024).toString('latin1'))
    : mime==='image/jpeg' ? bytes.subarray(0,3).equals(Buffer.from('ffd8ff','hex')) &&
      bytes.subarray(-2).equals(Buffer.from('ffd9','hex'))
    : mime==='image/png' && bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')) &&
      bytes.subarray(-12).equals(Buffer.from('0000000049454e44ae426082','hex'));
  if (!valid) throw new ResidencyError(415,'fileType');
}

function scan(scanner: string, bytes: Buffer) {
  return new Promise<void>((success,failure)=>{
    const child=spawn(scanner,['--no-summary','-'],{stdio:['pipe','ignore','ignore'],timeout:25_000,killSignal:'SIGKILL'});
    child.once('error',()=>failure(new ResidencyError(503,'scanner')));
    child.once('close',code=>code===0?success():failure(new ResidencyError(code===1?422:503,code===1?'fileRejected':'scanner')));
    child.stdin.on('error',()=>{});
    child.stdin.end(bytes);
  });
}

export async function prepareDocument(bytes: unknown, mime: string) {
  if (!Buffer.isBuffer(bytes) || bytes.length === 0 || bytes.length > maxDocumentBytes) throw new ResidencyError(400,'invalid');
  checkType(bytes,mime);
  const {root,key,scanner}=await configuration();
  await scan(scanner,bytes);
  let contents=bytes;
  if(mime!=='application/pdf'){
    try {
      const image=sharp(bytes,{limitInputPixels:20_000_000,failOn:'warning'});
      contents=await (mime==='image/jpeg'?image.rotate().jpeg({quality:90}):image.rotate().png()).toBuffer();
      if(contents.length>maxDocumentBytes)throw new Error('Normalized image exceeds size limit');
    } catch { throw new ResidencyError(415,'fileType'); }
  }
  const storageKey=randomBytes(32).toString('hex'), iv=randomBytes(12), cipher=createCipheriv('aes-256-gcm',key,iv);
  cipher.setAAD(Buffer.from(storageKey+':'+mime));
  const encrypted=Buffer.concat([cipher.update(contents),cipher.final()]);
  const file=await open(join(root,storageKey),constants.O_CREAT|constants.O_EXCL|constants.O_WRONLY|constants.O_NOFOLLOW,0o600);
  try { await file.writeFile(Buffer.concat([iv,cipher.getAuthTag(),encrypted])); await file.sync(); }
  finally { await file.close(); }
  const directory=await open(root,'r');
  try { await directory.sync(); } finally { await directory.close(); }
  return {storageKey,mime,bytes:contents.length};
}

export async function readDocument(row: Row) {
  const storageKey=String(row.storage_key);
  if (!/^[a-f0-9]{64}$/.test(storageKey)) throw new ResidencyError(503,'storage');
  const {root,key}=await configuration();
  try {
    const file=await open(join(root,storageKey),constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
    let bytes: Buffer;
    try {
      const stat=await file.stat();
      if(!stat.isFile()||stat.size!==Number(row.bytes)+28||stat.size>maxDocumentBytes+28) throw new Error('size');
      bytes=await file.readFile();
    } finally { await file.close(); }
    const decipher=createDecipheriv('aes-256-gcm',key,bytes.subarray(0,12));
    decipher.setAAD(Buffer.from(storageKey+':'+row.mime));
    decipher.setAuthTag(bytes.subarray(12,28));
    return Buffer.concat([decipher.update(bytes.subarray(28)),decipher.final()]);
  } catch { throw new ResidencyError(503,'storage'); }
}

export async function requestedDocument(tx: Transaction, caseId: string, requirementId: string) {
  const requirement=await one(tx,'SELECT id FROM residency_case_requirements WHERE id=? AND case_id=?',[requirementId,caseId]);
  if (!requirement) throw new ResidencyError(404,'missing');
  return one(tx,`SELECT * FROM residency_documents WHERE requirement_id=? ORDER BY revision DESC LIMIT 1`,[requirementId]);
}
export async function uploadAllowed(tx: Transaction, actor: User, record: Row, requirementId: string) {
  const previous=await requestedDocument(tx,String(record.id),requirementId);
  if (!['information','documents','document_review'].includes(String(record.status))
    || previous && !['correction','rejected'].includes(String(previous.status))) throw new ResidencyError(409,'transition');
  const quota=await one(tx,"SELECT COALESCE(sum(bytes),0) AS bytes FROM residency_documents WHERE uploaded_by=? AND status<>'deleted'",[actor.id]);
  if (Number(quota.bytes)>128*1024*1024-maxDocumentBytes) throw new ResidencyError(409,'quota');
  return previous;
}
export async function attachDocument(tx: Transaction, actor: User, record: Row, requirementId: string, file: Awaited<ReturnType<typeof prepareDocument>>) {
  const previous=await uploadAllowed(tx,actor,record,requirementId);
  if(previous) await write(tx,"UPDATE residency_documents SET status='superseded' WHERE id=?",[previous.id]);
  const id=randomUUID(), revision=Number(previous?.revision??0)+1;
  await write(tx,`INSERT INTO residency_documents(id,requirement_id,revision,storage_key,mime,bytes,status,uploaded_by,created_at)
    VALUES(?,?,?,?,?,?,'pending',?,?)`,[id,requirementId,revision,file.storageKey,file.mime,file.bytes,actor.id,now()]);
  await audit(tx,actor.id,'document_uploaded',id,String(record.id));
  if(record.specialist_id) await notify(tx,String(record.specialist_id),'document');
  return {id,revision};
}
export async function documentRow(tx: Transaction, caseId: string, id: string) {
  const row=await one(tx,`SELECT d.* FROM residency_documents d JOIN residency_case_requirements r ON r.id=d.requirement_id
    WHERE r.case_id=? AND d.id=? AND d.status<>'deleted'`,[caseId,id]);
  if(!row) throw new ResidencyError(404,'missing');
  return row;
}


export async function maintainPrivateDocuments(tx: Transaction, time: number) {
  if(process.env.RESIDENCY_DOCUMENTS_READY!=='true')return 0;
  const retention=Number(process.env.RESIDENCY_DOCUMENT_RETENTION_DAYS);
  if(!Number.isInteger(retention)||retention<1||retention>3650)throw new ResidencyError(503,'storage');
  const {root}=await configuration();
  const cutoff=new Date(time-retention*86400000).toISOString();
  const expired=await select(tx,`SELECT d.id,r.case_id FROM residency_documents d
    JOIN residency_case_requirements r ON r.id=d.requirement_id JOIN residency_cases c ON c.id=r.case_id
    WHERE c.status='archived' AND d.status<>'deleted' AND EXISTS (
      SELECT 1 FROM residency_audit a WHERE a.case_id=c.id AND a.kind='status' AND a.target LIKE '%:archived' AND a.created_at<=?)
    ORDER BY d.created_at LIMIT 50`,[cutoff]);
  for(const record of expired){
    await write(tx,"UPDATE residency_documents SET status='deleted',feedback='' WHERE id=?",[record.id]);
    await audit(tx,null,'document_retention',String(record.id),String(record.case_id));
  }
  return expired.length;
}

export async function purgePrivateDocumentFiles(db: import('./database.js').Database,time: number) {
  if(process.env.RESIDENCY_DOCUMENTS_READY!=='true')return 0;
  const {root}=await configuration();
  const directory=await opendir(root);
  let count=0;
  for await(const entry of directory){
    if(count>=50)break;
    if(!entry.isFile()||!(/^[a-f0-9]{64}$/).test(entry.name))continue;
    const file=join(root,entry.name),info=await lstat(file).catch(()=>null);
    if(!info||info.mtimeMs>time-86400000)continue;
    // A new plaintext upload is never written here. Ignore fresh encrypted files
    // so an in-flight upload can finish publishing its metadata.
    const row=await db.sqlTransaction(tx=>one(tx,'SELECT status FROM residency_documents WHERE storage_key=?',[entry.name]),'read');
    if(!row||row.status==='deleted'){await unlink(file);count++;}
  }
  return count;
}
