import { issueReport } from './issue-report.mjs';
import { eventDocument, sitemapDocument } from './public-pages.mjs';
import { DEFAULT_CONTENT, TODDLER_SCREENING } from './cms-defaults.mjs';
import { validateContent, published, calendarFile } from './cms-shared.mjs';
const HOST='autismsylacauga.org';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin'};
const json=(obj,status=200)=>Response.json(obj,{status,headers});
const fail=(error,status)=>json({error},status);
const schema=[`CREATE TABLE IF NOT EXISTS sai_content (id INTEGER PRIMARY KEY CHECK(id=1), version INTEGER NOT NULL, body TEXT NOT NULL, updated_at TEXT NOT NULL, actor TEXT NOT NULL)`,`CREATE TABLE IF NOT EXISTS sai_history (version INTEGER PRIMARY KEY, body TEXT NOT NULL, updated_at TEXT NOT NULL, actor TEXT NOT NULL)`,`CREATE TRIGGER IF NOT EXISTS sai_record_history AFTER UPDATE ON sai_content BEGIN INSERT INTO sai_history(version,body,updated_at,actor) VALUES(NEW.version,NEW.body,NEW.updated_at,NEW.actor); END`,`CREATE TABLE IF NOT EXISTS sai_media (id TEXT PRIMARY KEY, filename TEXT NOT NULL, mime TEXT NOT NULL, bytes BLOB NOT NULL, size INTEGER NOT NULL, created_at TEXT NOT NULL)`];
let cachedKeys=null;
const decode=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0));
const parsePart=s=>JSON.parse(new TextDecoder().decode(decode(s)));
async function accessIdentity(request,env){
 const domain=String(env.ACCESS_TEAM_DOMAIN||'').trim().replace(/\/$/,'');const aud=String(env.ACCESS_AUD||'').trim();
 if(!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/i.test(domain)||!aud)return null;
 const token=request.headers.get('Cf-Access-Jwt-Assertion');if(!token||token.length>16000)return null;
 try{const parts=token.split('.');if(parts.length!==3)return null;const [h,p,s]=parts;const head=parsePart(h),claims=parsePart(p),now=Date.now()/1000;
 if(head.alg!=='RS256'||typeof head.kid!=='string'||claims.iss!==domain||!Array.isArray(claims.aud)||!claims.aud.includes(aud)||typeof claims.exp!=='number'||claims.exp<=now||(claims.nbf!=null&&(typeof claims.nbf!=='number'||claims.nbf>now+5))||typeof claims.email!=='string'||!claims.email.includes('@'))return null;
 if(!cachedKeys||cachedKeys.domain!==domain||cachedKeys.expires<Date.now()||!cachedKeys.keys.some(k=>k.kid===head.kid)){const res=await fetch(domain+'/cdn-cgi/access/certs');if(!res.ok)return null;const data=await res.json();if(!Array.isArray(data.keys))return null;cachedKeys={domain,keys:data.keys,expires:Date.now()+300000}}
 const jwk=cachedKeys.keys.find(k=>k.kid===head.kid&&k.kty==='RSA');if(!jwk)return null;const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);const ok=await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,decode(s),new TextEncoder().encode(h+'.'+p));return ok?claims.email.toLowerCase():null;
 }catch{return null}
}
async function initialize(db){await db.batch(schema.map(sql=>db.prepare(sql)));await db.prepare('INSERT OR IGNORE INTO sai_content(id,version,body,updated_at,actor) VALUES(1,1,?,?,?)').bind(JSON.stringify(DEFAULT_CONTENT),new Date().toISOString(),'Initial website').run();await db.prepare('INSERT OR IGNORE INTO sai_history(version,body,updated_at,actor) SELECT version,body,updated_at,actor FROM sai_content WHERE id=1').run()}
async function readContent(env){if(!env.DB)return {version:0,content:DEFAULT_CONTENT,source:'static'};for(let attempt=0;attempt<3;attempt++){let row;try{row=await env.DB.prepare('SELECT version,body,updated_at,actor FROM sai_content WHERE id=1').first()}catch(e){if(!String(e).includes('no such table'))throw e;}if(!row)return {version:0,content:DEFAULT_CONTENT,source:'static'};const content={gallery:[],...JSON.parse(row.body)};if(content.toddlerScreeningAdded!==true||content.welcomeHeadingUpdated!==true||content.welcomeStoryUpdated!==true){if(content.toddlerScreeningAdded!==true&&!content.resources.some(r=>r.id===TODDLER_SCREENING.id||String(r.url).replace(/\/$/,'')===TODDLER_SCREENING.url)){content.resources.push(TODDLER_SCREENING)}content.toddlerScreeningAdded=true;if(content.welcomeHeadingUpdated!==true){content.settings.missionTitle='Welcome to the SAI';content.welcomeHeadingUpdated=true}if(content.welcomeStoryUpdated!==true){content.settings.missionTitle=DEFAULT_CONTENT.settings.missionTitle;content.settings.missionText=DEFAULT_CONTENT.settings.missionText;content.welcomeStoryUpdated=true}const at=new Date().toISOString();const actor='Website content update';const result=await env.DB.prepare('UPDATE sai_content SET body=?,version=version+1,updated_at=?,actor=? WHERE id=1 AND version=?').bind(JSON.stringify(content),at,actor,row.version).run();if(result.meta.changes!==1)continue;return {version:row.version+1,content,updatedAt:at,actor,source:'database'}}return {version:row.version,content,updatedAt:row.updated_at,actor:row.actor,source:'database'}}throw Error('Content changed during resource update; retry request.')}
function sameOrigin(request){return request.headers.get('Origin')==='https://'+HOST&&request.headers.get('X-SAI-Admin')==='1'}
async function boundedBytes(request,max){const declared=Number(request.headers.get('content-length'));if(declared>max)throw Error('File or request is too large.');if(!request.body)return new Uint8Array();const reader=request.body.getReader();let n=0;const chunks=[];try{while(true){const {value,done}=await reader.read();if(done)break;n+=value.length;if(n>max){await reader.cancel();throw Error('File or request is too large.')}chunks.push(value)}}finally{reader.releaseLock()}const out=new Uint8Array(n);let i=0;for(const chunk of chunks){out.set(chunk,i);i+=chunk.length}return out}
function mimeFor(b){const txt=(a,z)=>String.fromCharCode(...b.slice(a,z));if(b[0]===255&&b[1]===216&&b[2]===255)return 'image/jpeg';if(b[0]===137&&txt(1,4)==='PNG'&&b[4]===13&&b[5]===10&&b[6]===26&&b[7]===10)return 'image/png';if(txt(0,4)==='RIFF'&&txt(8,12)==='WEBP')return 'image/webp';if(txt(0,5)==='%PDF-')return 'application/pdf';return null}
const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','application/pdf':'pdf'};
async function adminApi(request,env,actor,path){
 if(request.method!=='GET'&&!sameOrigin(request))return fail('Invalid request origin.',403);
 if(path==='/admin/api/content'&&request.method==='GET'){
  let state=await readContent(env);if(state.version===0){await initialize(env.DB);state=await readContent(env)}return json({...state,user:actor});
 }
 if(path==='/admin/api/content'&&request.method==='PUT'){
  let payload,content;try{payload=JSON.parse(new TextDecoder().decode(await boundedBytes(request,1000000)));content=validateContent(payload.content);if(!Number.isInteger(payload.version)||payload.version<1)throw Error('Invalid version.')}catch(e){return fail(e.message,400)}
  const at=new Date().toISOString();const result=await env.DB.prepare('UPDATE sai_content SET body=?,version=version+1,updated_at=?,actor=? WHERE id=1 AND version=?').bind(JSON.stringify(content),at,actor,payload.version).run();if(result.meta.changes!==1)return fail('Content changed since this edit began.',409);return json({version:payload.version+1,content,updatedAt:at,actor,user:actor,source:'database'});
 }
 if(path==='/admin/api/history'&&request.method==='GET'){const r=await env.DB.prepare('SELECT version,updated_at,actor FROM sai_history ORDER BY version DESC LIMIT 100').all();return json({history:r.results})}
 const ver=path.match(/^\/admin\/api\/history\/(\d+)$/);if(ver&&request.method==='GET'){const row=await env.DB.prepare('SELECT version,body FROM sai_history WHERE version=?').bind(Number(ver[1])).first();return row?json({version:row.version,content:JSON.parse(row.body)}):fail('Version not found.',404)}
 if(path==='/admin/api/media'&&request.method==='POST'){
  let bytes;try{bytes=await boundedBytes(request,1000000)}catch(e){return fail(e.message,413)}const mime=mimeFor(bytes);if(!mime)return fail('Upload a JPG, PNG, WebP or PDF.',400);const id=crypto.randomUUID()+'.'+ext[mime];let originalName=request.headers.get('X-File-Name')||'upload';try{originalName=decodeURIComponent(originalName)}catch{}const name=originalName.replace(/[^a-zA-Z0-9 ._-]/g,'').slice(0,120)||'upload';await env.DB.prepare('INSERT INTO sai_media(id,filename,mime,bytes,size,created_at) VALUES(?,?,?,?,?,?)').bind(id,name,mime,bytes.buffer,bytes.length,new Date().toISOString()).run();return json({url:'/media/'+id,size:bytes.length,mime},201);
 }
 return fail('Not found.',404);
}
export default {async fetch(request,env){const url=new URL(request.url),path=url.pathname;
 try{
  if(path==='/admin'||path.startsWith('/admin/')){
   if(url.hostname!==HOST)return new Response('Use the organization’s main website to access administration.',{status:403,headers});
   if(!env.DB||!env.ACCESS_TEAM_DOMAIN||!env.ACCESS_AUD)return new Response('Website administration is not enabled yet. Public website content remains available.',{status:503,headers});
   const actor=await accessIdentity(request,env);if(!actor)return new Response('Access denied. Sign in through the organization’s authorized admin link.',{status:403,headers});
   if(path.startsWith('/admin/api/'))return await adminApi(request,env,actor,path);
   const res=await env.ASSETS.fetch(request);const out=new Response(res.body,res);out.headers.set('Cache-Control','no-store');out.headers.set('X-Frame-Options','DENY');out.headers.set('X-Content-Type-Options','nosniff');out.headers.set('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' https: data:; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'");return out;
  }
  if((request.method==='GET'||request.method==='HEAD')&&path==='/sitemap.xml'){const state=await readContent(env);return new Response(request.method==='HEAD'?null:sitemapDocument(state.content),{headers:{...headers,'Content-Type':'application/xml; charset=utf-8'}})}
  if((request.method==='GET'||request.method==='HEAD')&&(path==='/events'||path.startsWith('/events/'))){if(path==='/events'||path==='/events/')return Response.redirect(new URL('/calendar/',request.url),302);const match=path.match(/^\/events\/([-a-zA-Z0-9_]{1,80})\/?$/);if(match&&!path.endsWith('/'))return Response.redirect(new URL(path+'/',request.url),301);const state=await readContent(env);const event=match?state.content.events.find(x=>x.id===match[1]&&x.status!=='draft'):null;return new Response(request.method==='HEAD'?null:eventDocument(event),{status:event?200:404,headers:{...headers,'Content-Type':'text/html; charset=utf-8',...(!event?{'X-Robots-Tag':'noindex'}:{})}})}
  if(path==='/api/content'&&request.method==='GET'){const state=await readContent(env);const {toddlerScreeningAdded,welcomeHeadingUpdated,welcomeStoryUpdated,...content}=published(state.content);return json({content,version:state.version})}
  if((path==='/api/calendar.ics'||path==='/assets/sai-events.ics')&&(request.method==='GET'||request.method==='HEAD')){const state=await readContent(env);return new Response(request.method==='HEAD'?null:calendarFile(state.content.events),{headers:{...headers,'Content-Type':'text/calendar; charset=utf-8','Content-Disposition':'attachment; filename="SAI-events.ics"'}})}
  if(path.startsWith('/media/')&&(request.method==='GET'||request.method==='HEAD')){const id=path.slice(7);if(!env.DB||!/^[-a-f0-9]{36}\.(jpg|png|webp|pdf)$/.test(id))return fail('Not found.',404);const r=await env.DB.prepare('SELECT filename,mime,bytes FROM sai_media WHERE id=?').bind(id).first();if(!r||!ext[r.mime])return fail('Not found.',404);return new Response(request.method==='HEAD'?null:new Uint8Array(r.bytes),{headers:{'Content-Type':r.mime,'Content-Disposition':(r.mime==='application/pdf'?'attachment':'inline')+'; filename="'+r.filename.replace(/["\r\n]/g,'')+'"','Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"}})}
  if(path==='/api/issue-report'||path==='/api/issue-report/config')return await issueReport(request,env,boundedBytes);
  if(path.startsWith('/api/'))return fail('Not found.',404);
  return env.ASSETS.fetch(request);
 }catch(e){console.error('SAI request failed',path,String(e));return fail('Service temporarily unavailable. Please try again.',503)}
}};
