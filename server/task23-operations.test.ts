import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile,readdir,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {once} from 'node:events';
import {request} from 'node:http';
import {randomUUID} from 'node:crypto';
import sharp from 'sharp';
import {Database} from './database.js';
import {createApi} from './api.js';

test('QA23 aborted upload and unavailable storage leave no committed media; a valid retry persists actual optimized bytes',async t=>{
 const root=await mkdtemp(tmpdir()+'/yh-qa23-media-'),old={...process.env};
 Object.assign(process.env,{APP_ENV:'testing',NODE_ENV:'test',DATABASE_URL:'file:'+root+'/test.db',MEDIA_STORAGE:'local',MEDIA_DIRECTORY:root+'/uploads',PERSISTENT_STORAGE_MODE:'',REQUIRE_MIGRATION_BACKUP:'',NOTIFICATION_DELIVERY:'disabled',DEMO_MODE:'false',ADMIN_EMAIL:'',ADMIN_PASSWORD:''});
 const password=randomUUID(),db=new Database({demo:false,adminEmail:'qa23@example.test',adminPassword:password});await db.waitUntilReady();const server=createApi(db).listen(0,'127.0.0.1');await once(server,'listening');const origin='http://127.0.0.1:'+(server.address() as {port:number}).port;
 t.after(async()=>{server.closeAllConnections();await new Promise<void>(r=>server.close(()=>r()));await db.close();for(const key of Object.keys(process.env))if(!(key in old))delete process.env[key];Object.assign(process.env,old);await rm(root,{recursive:true,force:true});});
 const login=await fetch(origin+'/api/app',{method:'POST',headers:{'Content-Type':'application/json','X-Requested-With':'YerevanHub','X-Admin-Workspace':'shell'},body:JSON.stringify({action:'login',args:['qa23@example.test',password]})});assert.equal((await login.json()).success,true);const cookie=login.headers.get('set-cookie')!.split(';')[0];
 const headers={'Content-Type':'image/png','X-Requested-With':'YerevanHub','X-App-Language':'en',cookie};const png=await sharp({create:{width:600,height:400,channels:3,background:'#045034'}}).png().toBuffer();const count=async()=>Number((await db.client.execute('SELECT COUNT(*) AS n FROM media_assets')).rows[0].n);
 // Close a real loopback socket before its declared request body is complete.
 const interrupted=request(origin+'/api/app?upload=1',{method:'POST',headers:{...headers,'Content-Length':String(png.length)}});const disconnected=once(interrupted,'close');interrupted.on('error',()=>{});await new Promise<void>((resolve,reject)=>interrupted.write(png.subarray(0,32),error=>error?reject(error):resolve()));interrupted.destroy();await disconnected.catch(()=>{});assert.equal(await count(),0);
 // ENOTDIR / unavailable storage, not a real full disk or actual ENOSPC.
 await writeFile(root+'/blocked','not a directory');process.env.MEDIA_DIRECTORY=root+'/blocked/child';
 const failed=await fetch(origin+'/api/app?upload=1',{method:'POST',headers,body:new Uint8Array(png)});assert.equal(failed.status,500);const body=await failed.json();assert.equal(body.success,false);assert(!JSON.stringify(body).includes(root));assert.equal(await count(),0);
 process.env.MEDIA_DIRECTORY=root+'/uploads';const good=await fetch(origin+'/api/app?upload=1',{method:'POST',headers,body:new Uint8Array(png)});const result=await good.json();assert.equal(result.success,true);assert.equal(await count(),1);const files=await readdir(root+'/uploads');assert.equal(files.length,1);const bytes=(await stat(root+'/uploads/'+files[0])).size;assert.equal(Number((await db.client.execute('SELECT bytes FROM media_assets')).rows[0].bytes),bytes);assert.equal((await fetch(origin+result.image.url)).status,200);t.diagnostic(`synthetic upload input=${png.length} bytes, local WebP growth=${bytes} bytes`);
});
