function priceOnly(x){return x.priceOnly??(x.category.trim()==='价格观察')}
function validWatchDate(s){
 return typeof s==='string'&&/^\d{4}-\d\d-\d\d(T([01]\d|2[0-3]):[0-5]\d:[0-5]\d\+08:00)?$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s.slice(0,10)).toISOString().slice(0,10)===s.slice(0,10)
}
function validate(d,now=Date.now()){
 if(!d||d.version!==1||!Array.isArray(d.items))throw Error("需要 version:1 和 items 数组");
 const summaries=new Set(),titles=new Set(),ids=new Set(),url=s=>{try{let u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password}catch{return false}};
 const bad=(x,k)=>{throw Error((x?.id||'item')+' / '+k)};
 for(const x of d.items){
 if(!x||typeof x!=='object')bad(x,'item');
 for(let k of ['id','category','title','summary','comment','source','url','image','credit','imageSource','updated'])if(typeof x[k]!=='string'||!x[k].trim())bad(x,k);
 if(!/^[a-z0-9_-]{1,70}$/.test(x.id)||ids.has(x.id))bad(x,'id');ids.add(x.id);
 if(x.baseline!=null&&(!validWatchDate(x.baseline)||x.baseline.length===10||x.baseline>x.updated))bad(x,'baseline');
 if(x.change!=null&&(typeof x.change!=='string'||x.change===x.summary||x.change.length>58))bad(x,'change');
 const fingerprint=x.summary.replace(/[\s，。、！]/g,'');
 if(fingerprint.length>14&&summaries.has(fingerprint))bad(x,'重复摘要');
 summaries.add(fingerprint);
 const canonical=x.title.split(/\s*·\s*(?:公测|全球公测|开服|预下载|发售|开售|预热|技术测试|正式发售)/)[0].normalize('NFKC').toLowerCase().replace(/[\s·:：]/g,'');
 if(titles.has(canonical))bad(x,'标题重复，请合并事件');titles.add(canonical);
 if(/机票|航班|航线|出行日期|(?:个人|私人|我的|你的|用户)(?:行程|偏好|行程单|预算|计划|地址|手机号|提醒|出行|目标|住址)|私人日历|订票人|出发日期|回程日期|我的|你的|内部提醒|内部阈值|个人目标|购入条件|提醒价|个人价格|静默盯|随时提醒|\b1[3-9]\d{9}\b|去程|返程|flight[s_]|目标价|个人预算|提醒线|静默盯价|内部口径|破线|心理价|出手时点|你的预算|你在哪个|[?&](?:access_token|token|signature|auth|session|x-amz-signature)=/i.test(JSON.stringify(x)))bad(x,'请移除私人条件或敏感链接');
 if(x.event&&Array.isArray(x.milestones)&&!x.milestones.some(m=>m?.date===x.event))bad(x,'旧档期冲突');
 if(x.watchDates?.length&&!priceOnly(x))bad(x,'普通项目请用 milestones');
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
 if(x.watchDates!=null&&(!Array.isArray(x.watchDates)||x.watchDates.length))bad(x,'盯价项目不排期');
 if(x.milestones?.length>1&&x.milestones.some(m=>!m?.independent||!m?.summary||m.summary===x.summary))bad(x,'关联日期并入详细，独立事件须说明各自内容');
 if(x.milestones?.some(m=>/预下载|预载|返场|预热|测试结束|促销结束/.test(m?.title)&&m.independent!==true))bad(x,'附属时间请放详细');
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
