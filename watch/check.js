function priceOnly(x){return x.priceOnly??(x.category.trim()==='价格观察')}
function validWatchDate(s){
 return typeof s==='string'&&/^\d{4}-\d\d-\d\d(T([01]\d|2[0-3]):[0-5]\d:[0-5]\d\+08:00)?$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s.slice(0,10)).toISOString().slice(0,10)===s.slice(0,10)
}
function validate(d,now=Date.now()){
 if(!d||d.version!==1||!Array.isArray(d.items))throw Error("需要 version:1 和 items 数组");
 const ids=new Set(),url=s=>{try{let u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password}catch{return false}};
 const bad=(x,k)=>{throw Error((x?.id||'item')+' / '+k)};
 for(const x of d.items){
 if(!x||typeof x!=='object')bad(x,'item');
 for(let k of ['id','category','title','summary','comment','source','url','image','credit','imageSource','updated'])if(typeof x[k]!=='string'||!x[k].trim())bad(x,k);
 if(!/^[a-z0-9_-]{1,70}$/.test(x.id)||ids.has(x.id))bad(x,'id');ids.add(x.id);
 for(let k of ['url','imageSource'])if(!url(x[k]))bad(x,k);
 if(!url(x.image)&&!/^images\/[a-zA-Z0-9_-]+\.(webp|png|jpe?g)$/.test(x.image))bad(x,'image');
 if(x.detail!=null&&typeof x.detail!=='string')bad(x,'detail');
 for(let k of ['updated','event']){
 let s=x[k];if(k==='event'&&s==null)continue;
 if(!validWatchDate(s))bad(x,k);
 if(k==='updated'&&(s.length===10||Date.parse(s)>now+60000))bad(x,k);
 }
 if('priceOnly' in x&&typeof x.priceOnly!=='boolean')bad(x,'priceOnly');
 if(x.pending!=null&&(typeof x.pending!=='string'||!x.pending.trim()))bad(x,'pending');
 if(x.checked!=null){if(!validWatchDate(x.checked))bad(x,'checked');if(Date.parse(x.checked)>now+60000)bad(x,'checked 晚于当前')}
 if(priceOnly(x)&&(x.pending||x.milestones?.length||x.history?.length||(x.priceOnly===true&&x.event)))bad(x,'仅盯价请清空日程和历史');
 if('watchDates' in x){
  if(!Array.isArray(x.watchDates))bad(x,'watchDates');
  const seenW=new Set();
  for(const m of x.watchDates){
   if(!validWatchDate(m?.date)||typeof m.title!=='string'||!m.title.trim())bad(x,'watchDates date/title');
   if(typeof m.summary!=='string'||!m.summary.trim())bad(x,'watchDates 节点需独立摘要，纯背景日期不入时间轴');
   const key=m.date+'|'+m.title.trim();
   if(seenW.has(key))bad(x,'watchDates 重复节点');seenW.add(key);
   if(m.url!=null&&!url(m.url))bad(x,'watchDates url');
   for(const a of ['source','comment','detail'])if(m[a]!=null&&(typeof m[a]!=='string'||!m[a].trim()))bad(x,'watchDates '+a);
  }
 }
 for(const k of ['milestones','history']){
  if(!(k in x))continue;
  if(!Array.isArray(x[k]))bad(x,k);
  const seen=new Set();
  for(const m of x[k]){
   if(!validWatchDate(m?.date)||typeof m.title!=='string'||!m.title.trim())bad(x,k+' date/title');
   const key=m.date+'|'+m.title.trim();
   if(seen.has(key))bad(x,k+' 重复节点');seen.add(key);
   if(k==='history'&&m.date>x.updated)bad(x,'history 晚于更新');
   if(m.url!=null&&!url(m.url))bad(x,k+' url');
   for(const a of ['source','summary','comment','detail'])if(m[a]!=null&&(typeof m[a]!=='string'||!m[a].trim()))bad(x,k+' '+a);
  }
 }
 }
 return d
}
if(typeof module!=='undefined'&&require.main===module){
 const fs=require('fs'),p=require('path'),file=process.argv[2]||p.join(__dirname,'data.json');
 const d=validate(JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'')));
 for(let x of d.items)if(x.image.startsWith('images/')&&!fs.existsSync(p.join(p.dirname(file),x.image)))throw Error(x.id+' missing image');
 console.log('OK',d.items.length)
}

