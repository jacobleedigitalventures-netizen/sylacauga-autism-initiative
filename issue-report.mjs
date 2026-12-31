
const HOST='autismsylacauga.org';
const FROM='info@autismsylacauga.org';
const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const emailOK=s=>typeof s==='string'&&s.length<=254&&/^[A-Za-z0-9.!#$%&'*+/=?^_\x60{|}~-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(s);
const configured=env=>!!(env.ISSUE_EMAIL?.send&&emailOK(env.ISSUE_REPORT_TO)&&typeof env.ISSUE_TURNSTILE_SITEKEY==='string'&&env.ISSUE_TURNSTILE_SITEKEY.length>10&&typeof env.ISSUE_TURNSTILE_SECRET==='string'&&env.ISSUE_TURNSTILE_SECRET.length>10);
export async function issueReport(request,env,boundedBytes){
 const url=new URL(request.url);
 if(url.hostname!==HOST)return reply({error:'Use the main website to submit reports.'},403);
 if(url.pathname==='/api/issue-report/config'&&request.method==='GET')return reply(configured(env)?{enabled:true,sitekey:env.ISSUE_TURNSTILE_SITEKEY}:{enabled:false});
 if(url.pathname!=='/api/issue-report'||request.method!=='POST')return reply({error:'Not found.'},404);
 if(!configured(env))return reply({error:'Website reporting is not available yet.'},503);
 if(request.headers.get('Origin')!=='https://'+HOST)return reply({error:'Open the report form on the main website.'},403);
 const type=request.headers.get('Content-Type')||'';if(!/^multipart\/form-data;\s*boundary=/i.test(type))return reply({error:'Invalid report format.'},400);
 let data;try{const bytes=await boundedBytes(request,5300000);data=await new Response(bytes,{headers:{'Content-Type':type}}).formData()}catch{return reply({error:'Unable to read the report. Screenshots must be smaller than 5 MB.'},400)}
 const value=k=>typeof data.get(k)==='string'?data.get(k).trim():'';
 const description=value('description'),page=value('page'),email=value('email'),token=value('token');
 if(!description||description.length>3000||page.length>240||(email&&!emailOK(email))||!token||token.length>2048)return reply({error:'Check the description, email and security check.'},400);
 let attachments=[];const screenshot=data.get('screenshot');
 if(screenshot&&typeof screenshot!=='string'&&screenshot.size){
  if(screenshot.size>5000000)return reply({error:'Screenshot must be under 5 MB.'},400);
  const bytes=new Uint8Array(await screenshot.arrayBuffer());const str=(a,b)=>String.fromCharCode(...bytes.slice(a,b));let mime,ext;
  if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255){mime='image/jpeg';ext='jpg'}else if(bytes[0]===137&&str(1,4)==='PNG'&&bytes[4]===13&&bytes[5]===10&&bytes[6]===26&&bytes[7]===10){mime='image/png';ext='png'}else if(str(0,4)==='RIFF'&&str(8,12)==='WEBP'){mime='image/webp';ext='webp'}else return reply({error:'Please attach a JPG, PNG or WebP screenshot.'},400);
  attachments=[{content:bytes,filename:'website-screenshot.'+ext,type:mime,disposition:'attachment'}]
 }else if(typeof screenshot==='string'&&screenshot)return reply({error:'Invalid screenshot.'},400);
 let verified;try{const check=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({secret:env.ISSUE_TURNSTILE_SECRET,response:token})});if(!check.ok)throw Error('verification unavailable');verified=await check.json()}catch{return reply({error:'Security check temporarily unavailable. Please try again.'},503)}
 if(!verified.success||verified.hostname!==HOST||verified.action!=='website_issue')return reply({error:'Security check expired or failed. Please try again.'},400);
 const reportId=crypto.randomUUID();
 const message={from:{email:FROM,name:'SAI Website Reports'},to:env.ISSUE_REPORT_TO,subject:'[SAI website] New issue report',text:['Website issue report','Report ID: '+reportId,'Received: '+new Date().toISOString(),'Page: '+(page||'Not specified'),'Reply email: '+(email||'Not provided'),'Screenshot: '+(attachments.length?'Attached':'None'),'','Description:',description].join('\n'),...(email?{replyTo:email}:{}),attachments};
 try{await env.ISSUE_EMAIL.send(message);return reply({ok:true})}catch(e){console.error('Website issue email failed',String(e?.code||'send-error'));return reply({error:'The report could not be emailed right now. Please try again.'},503)}
}
