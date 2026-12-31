export function mergeContent(base,local,remote,preferLocal=false){
 const clone=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x)),equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b),conflicts=[];
 const choose=(before,mine,theirs,label)=>{if(equal(mine,before))return clone(theirs);if(equal(theirs,before)||equal(mine,theirs))return clone(mine);conflicts.push(label);return clone(preferLocal?mine:theirs)};
 const out=clone(remote);
 for(const group of ['events','gallery','resources','leadership','announcements']){
  const before=base[group]??[],mine=local[group]??[],theirs=remote[group]??[],bm=new Map(before.map(x=>[x.id,x])),lm=new Map(mine.map(x=>[x.id,x])),rm=new Map(theirs.map(x=>[x.id,x])),result=new Map(theirs.map(x=>[x.id,clone(x)]));
  for(const id of new Set([...bm.keys(),...lm.keys()])){const a=bm.get(id),l=lm.get(id),r=rm.get(id),label=group+': '+((l||a||r)?.title||(l||a||r)?.name||id);if(equal(a,l))continue;if(a&&l&&r){const item=clone(r);for(const key of new Set([...Object.keys(a),...Object.keys(l)])){if(key==='id')continue;const v=choose(a[key],l[key],r[key],label+' ('+key+')');if(v===undefined)delete item[key];else item[key]=v}result.set(id,item)}else{const v=choose(a,l,r,label);if(v===undefined)result.delete(id);else result.set(id,v)}}
  const common=before.map(x=>x.id).filter(id=>lm.has(id)&&rm.has(id)&&result.has(id)),commonSet=new Set(common),localOrder=mine.map(x=>x.id).filter(id=>commonSet.has(id)),remoteOrder=theirs.map(x=>x.id).filter(id=>commonSet.has(id));
  let order=theirs.map(x=>x.id).filter(id=>result.has(id));for(const x of mine)if(result.has(x.id)&&!order.includes(x.id))order.push(x.id);
  if(!equal(localOrder,common)){const desired=choose(common,localOrder,remoteOrder,group+' display order');let i=0;order=order.map(id=>commonSet.has(id)?desired[i++]:id)}
  if(group==='resources'){const added=new Set(mine.filter(x=>!bm.has(x.id)).map(x=>x.id)),normalize=url=>String(url||'').replace(/\/$/,'');order=order.filter(id=>{const x=result.get(id);return !(added.has(id)&&x?.url&&theirs.some(r=>r.id!==id&&!bm.has(r.id)&&normalize(r.url)===normalize(x.url)&&r.kind===x.kind&&r.status===x.status))})}
  out[group]=order.map(id=>result.get(id))
 }
 out.settings=clone(remote.settings??{});for(const key of new Set([...Object.keys(base.settings??{}),...Object.keys(local.settings??{})])){const v=choose(base.settings?.[key],local.settings?.[key],remote.settings?.[key],'website text: '+key);if(v===undefined)delete out.settings[key];else out.settings[key]=v}
 return {content:out,conflicts}
}
