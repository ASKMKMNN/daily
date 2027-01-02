
'use strict';
const feed=document.querySelector('meta[name=watch-feed]').content;
const $=s=>document.querySelector(s),el=(tag,c,p,t)=>{let n=document.createElement(tag);n.className=c;p.append(n);if(t)n.textContent=t;return n};
function load(k){try{return localStorage.getItem('daily_watch_'+k)}catch{}}
function save(k,v){try{localStorage.setItem('daily_watch_'+k,v)}catch{}}
function theme(light){document.documentElement.className=light?'light':'dark';$('#themeBtn').textContent=light?'深色':'浅色'}
theme(load('theme')==='light');$('#themeBtn').onclick=()=>{const l=!document.documentElement.classList.contains('light');theme(l);save('theme',l?'light':'dark')};
const today=()=>new Date(Date.now()+28800000).toISOString().slice(0,10);
try{localStorage.removeItem('daily_watch_last')}catch{}
let choices=new Map(),rows=[],day='',current;
try{choices=new Map(JSON.parse(load('choices')||'[]'))}catch{}
function sync(){
 $('#sum').textContent=choices.size||'';$('#message').textContent='';
 $('#feed').value=Array.from(choices.values(),v=>(v.flag==='ng'?'不感兴趣，请移出关注':'希望进一步了解')+'：'+v.name).join('\n');
 document.querySelectorAll('[data-flag]').forEach(b=>b.setAttribute('aria-pressed',choices.get(b.dataset.id)?.flag===b.dataset.flag));
 save('choices',JSON.stringify([...choices]))
}
function flag(x,k,b){b.dataset.flag=k;b.dataset.id=x.id;b.onclick=()=>{if(choices.get(x.id)?.flag===k)choices.delete(x.id);else choices.set(x.id,{name:x.baseTitle||x.title,flag:k});sync()}}
$('#feedback').onclick=()=>$('#feedbackBox').showModal();$('#clear').onclick=()=>{choices.clear();sync()};
$('#copy').onclick=async()=>{if(!choices.size)return;$('#feed').select();try{await navigator.clipboard.writeText($('#feed').value);$('#message').textContent='已复制'}catch{$('#message').textContent='请选择并复制文本'}};
function calendar(x){
 current=x;$('#calTitle').textContent=x.title;$('#calInfo').textContent=x.event?'按已知档期预填，可改成自己的提醒时间。':'请选择自己的回看提醒日期。';
 $('#date').value=x.event?.slice(0,10)||today();$('#time').value=x.event?.slice(11,16)||'';$('#cal').showModal()
}
$('#cal form').onsubmit=e=>{
 e.preventDefault();let x=current,d=$('#date').value,t=$('#time').value;
 const fmt=n=>new Date(n).toISOString().replace(/[-:]/g,'').slice(0,15)+'Z',esc=s=>s.replace(/\\/g,'\\\\').replace(/\r?\n|\r/g,'\\n').replace(/[,;]/g,'\\$&');
 const start=t?Date.parse(d+'T'+t+':00+08:00'):Date.parse(d);
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Daily//Watch//ZH','BEGIN:VEVENT','UID:'+x.id+'-'+(x.slot||0)+'-'+start+'@daily.watch','DTSTAMP:'+fmt(Date.now()),t?'DTSTART:'+fmt(start):'DTSTART;VALUE=DATE:'+d.replaceAll('-',''),t?'DTEND:'+fmt(start+3600000):'DTEND;VALUE=DATE:'+fmt(start+86400000).slice(0,8),'SUMMARY:'+esc((x.event?'':'回看 · ')+x.title),'DESCRIPTION:'+esc(x.url),'END:VEVENT','END:VCALENDAR',''];
 const a=el('a','',document.body);a.download='watch-'+d+'.ics';a.href=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/calendar;charset=utf-8'}));a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);$('#cal').close()
}
function link(p,t,u){const a=el('a','',p,t);a.href=u;a.target='_blank';a.rel='noopener noreferrer';return a}
function card(p,x){
 const li=el('li',x.brief?'brief':'',p);
 if(x.brief){
  el('div','when',li,x.event?.slice(11,16)||x.label);
  el('h3','',li,x.title);
  if(x.nodeText)el('p','',li,x.nodeText);
  const bar=el('div','date-row',li);link(bar,x.source,x.url);
  el('button','',bar,'查看主卡').onclick=()=>jump(x.id);
  el('button','',bar,'加日历').onclick=()=>calendar(x);
  return
 }
 li.id='subject-'+x.id;li.tabIndex=-1;
 const fig=el('figure','',li),img=el('img','',fig);
 img.alt=x.title;img.loading='lazy';img.referrerPolicy='no-referrer';img.onerror=()=>fig.remove();img.src=x.image;
 if(!x.quiet)link(el('figcaption','',fig),x.credit,x.imageSource);
 let fresh=hasNews(x,day),dt=x.updated.slice(0,16).replace('T',' ');
 if(!x.quiet){const when=el('div','when',li);el('span',fresh?'fresh':'',when,x.updated===x.baseline?'收录于 '+dt.slice(0,10):(fresh?'今天 '+dt.slice(-5):dt)+' 更新');
 if(x.main&&!fresh&&x.checked?.startsWith(day)&&!x.event?.startsWith(day))el('span','nochange',when,'今日无更新');
 if(x.label&&!['今日更新','已定档'].includes(x.label))el('div','',when,x.label);
 if(x.event&&x.event.length>10)el('div','',when,x.event.slice(11,16)+' 北京时间');
 el('h3','',li,x.title);}
 if(!x.brief){
  el('p','',li,x.summary);
  if(x.comment){const c=el('div','comment',li);el('b','',c,'点评');c.append(x.comment)}
 }
 const f=el('div','date-row',li);link(f,x.source,x.url);
 flag(x,'ng',el('button','',f,'NG'));const b=el('button','',f,'详细');el('button','',f,'加日历').onclick=()=>calendar(x);
 const more=el('div','detail',li);more.hidden=true;b.setAttribute('aria-expanded','false');b.onclick=()=>{more.hidden=!more.hidden;b.textContent=more.hidden?'详细':'收起';b.setAttribute('aria-expanded',!more.hidden)};
 if(x.nodeText&&x.summary!==x.nodeText)el('p','',more,x.nodeText);
 el('p','',more,x.detail||'详见原始报道。');link(more,'原文 ↗',x.url);if(x.quiet)link(more,'图片 · '+x.credit+' ↗',x.imageSource);
 for(const ref of (Array.isArray(x.references)?x.references:[])){
  try{const u=new URL(ref.url);if(u.protocol==='https:'&&!u.username&&!u.password&&typeof ref.name==='string')link(more,ref.name+' ↗',u.href)}catch{}
 }
 flag(x,'more',el('button','',more,'继续深挖'))
}
let sections=[];
function follow(){let n=0;sections.forEach(([s],j)=>{if(s.getBoundingClientRect().top<60)n=j});if(scrollY>0&&scrollY+innerHeight>=document.documentElement.scrollHeight-3)n=sections.length-1;sections.forEach(([,b],i)=>{b.classList.toggle('hot',i===n);if(i===n)b.setAttribute('aria-current','date');else b.removeAttribute('aria-current')})}
// 新稿直接使用四个栏目名。兼容旧版混合栏目及本地缓存。
const watchOrder=['游戏数码','热点追踪','演出活动','价格观察'];
const legacyGames=new Set(['game_gadget_pulse','warhammer_dark_heresy_delay','endfield_20_launch','rain_city_version_approval']);
const watchAliases=new Map([['游戏数码动态','游戏数码'],['演出动态','演出活动'],['社会热点','热点追踪'],['互联网热点','热点追踪']]);
function watchCategory(x){
 const name=x.category.trim();
 if(name==='演出与热点'){
  if(legacyGames.has(x.id))return '游戏数码';
  if(x.id==='lawrence_ku_live')return '演出活动';
  return '热点追踪';
 }
 return watchAliases.get(name)||name;
}
function watchRank(name){
 const i=watchOrder.indexOf(name);
 if(name==='价格观察')return watchOrder.length;
 return i<0?watchOrder.length-1:i;
}
// One full card per subject. Other dates carry only their own action and source.
function hasNews(x,day){return x.updated!==x.baseline&&x.updated.startsWith(day)}
function agenda(ordered,day){
 const groups=new Map([[day,[]]]);
 function add(d,x){if(!groups.has(d))groups.set(d,[]);groups.get(d).push(x)}
 for(const x of ordered){
  const price=priceOnly(x),fresh=hasNews(x,day);
  const dates=price?[]:(x.milestones??(x.event?[{date:x.event,title:''}]:[]));
  const nodes=dates.filter(m=>!price||m.date.slice(0,10)>=day).slice().sort((a,b)=>a.date.localeCompare(b.date));
  const pending=!price&&x.pending;
  const history=price?[]:(x.history||[]);
  const due=nodes.find(m=>m.date.startsWith(day));
  const next=nodes.find(m=>m.date.slice(0,10)>day);
  const ongoing=price||(!pending&&!nodes.length&&!history.length);
  const anchor=due||(!ongoing&&(next||(!pending&&!fresh&&(nodes.at(-1)||history.slice().sort((a,b)=>a.date.localeCompare(b.date)).at(-1)))));
  const base={...x,event:null,main:true};
  if(!anchor&&!pending)add(day,{...base,quiet:ongoing||!fresh,label:price?'持续盯价':fresh?'今日更新':'持续关注'});
  if(pending)add('pending',{...base,main:!anchor,brief:!!anchor,label:pending});
  const seen=new Set();
  nodes.concat(history).forEach((m,i)=>{
   const d=m.date.slice(0,10),key=m.date+'|'+m.title.trim();
   if(seen.has(key))return;
   seen.add(key);
   const past=d<day||i>=nodes.length,main=m===anchor;
   const title=m.title&&!x.title.endsWith(m.title)?x.title+' · '+m.title:x.title;
   const update=main;
   add(d,{...x,title,baseTitle:x.title,summary:update?x.summary:(m.summary||x.summary),
    comment:update?x.comment:(m.comment||x.comment),detail:m.detail||x.detail,
    nodeText:m.summary&&m.summary!==x.summary?m.summary:'',
    source:m.source||(m.url?'节点出处':x.source),url:m.url||x.url,slot:i+1,event:past?null:m.date,
    main,brief:!main,label:i>=nodes.length?'历史更新':d===day?'今天发生':past?'历史事件':price?'关键日程':'已定档'});
  });
 }
 return groups
}
function jump(id){
 const target=document.getElementById('subject-'+id);
 if(!target)return;
 const details=target.closest('details');if(details)details.open=true;
 target.scrollIntoView({block:'center',inline:'nearest'});
 target.focus({preventScroll:true});
}
function quickLinks(s,items){
 if(!items.length)return;
 const box=el('details','changes',s);box.open=true;
 el('summary','',box,'今日变化 · '+items.length+' 项');
 for(const x of items){
  const b=el('button','',box);
  el('strong','',b,x.title);el('span','',b,x.change||x.summary.split(/[。；]/)[0]);el('i','',b,'↘');
  b.onclick=()=>jump(x.id);
 }
}
function render(){
 day=today();const rail=$('#rail'),news=$('#news');rail.replaceChildren();news.replaceChildren();sections=[];
 const ordered=rows.map(x=>({...x,category:watchCategory(x)})).sort((a,b)=>
  watchRank(a.category)-watchRank(b.category)||a.category.localeCompare(b.category,'zh-CN')||Date.parse(b.updated)-Date.parse(a.updated));
 const fresh=ordered.filter(x=>hasNews(x,day));
 $('#heading').textContent=day.slice(5).replace('-',' / ')+'　'+document.title.split(' · 每日关注')[0];
 const groups=agenda(ordered,day),now=groups.get(day);
 const otherUpdates=fresh;
 
 const patrolled=ordered.filter(x=>x.checked&&x.checked.startsWith(day)).length;
 const future=[...groups].filter(([k])=>k!=='pending'&&k>day).flatMap(([,v])=>v);
 const line=$('#line');line.replaceChildren();
 for(const [label,value] of [['今日更新',fresh.length],['今日事件',now.filter(x=>x.event).length],['已查',patrolled+'/'+ordered.length],['持续盯价',ordered.filter(priceOnly).length],['未来档期',future.length],['待定',groups.get('pending')?.length||0]]){
  const stat=el('span','',line,label);el('b','',stat,String(value));
 }
 const keys=[...groups.keys()].filter(d=>d!=='pending');
 const dates=[day,...keys.filter(d=>d>day).sort(),...(groups.has('pending')?['pending']:[]),...keys.filter(d=>d<day).sort().reverse()];
 for(const d of dates){
 const s=el('section','day',news),b=el('button','',rail,d===day?'今天':d==='pending'?'待定':d.slice(5).replace('-','.'));b.title=d==='pending'?'待定':d;sections.push([s,b]);b.onclick=()=>d===day?window.scrollTo(0,0):s.scrollIntoView();
 const all=groups.get(d),quiet=all.filter(x=>x.quiet),items=all.filter(x=>!x.quiet);
 if(d===day&&rows.length>1)quickLinks(s,otherUpdates);
 if(d===day&&quiet.length){
  const box=el('div','ongoing',s);
  el('h3','',box,'持续关注');quiet.sort((a,b)=>Number(priceOnly(b))-Number(priceOnly(a))||b.updated.localeCompare(a.updated));
  for(const x of quiet){
   const row=el('details','',box),head=el('summary','',row);row.open=true;
   el('strong','',head,x.title);
   const checked=x.checked?.startsWith(day),fresh=hasNews(x,day);
   el('span',fresh?'fresh':checked?'nochange':'',head,fresh?'今天 '+x.updated.slice(11,16)+' 更新':checked?'今日无更新':'');
   if(!fresh)el('time','',head,(x.updated===x.baseline?'收录于 ':'上次更新 ')+x.updated.slice(0,10));
   const list=el('ul','tl single',el('div','band',row));list.style.setProperty('--cols',1);card(list,x);
  }
 }
 if(!items.length&&(quiet.length||d===day&&otherUpdates.length))continue;
 if(!items.length&&d===day&&rows.length){el('div','',s,'今天没有独立档期，以下按日期排列。');continue}
 if(!items.length){const empty=el('div','',s,rows.length?'今天暂无新稿':'等待首批每日关注');empty.id='empty';el('small','',empty,rows.length?'往下查看其他日期的安排和历史。':'有新进展时，图片、出处和点评会出现在这里。');continue}
 if(d!==day){
 const caption=el('h3','dateTitle',s);
 if(d==='pending')caption.textContent='待定';
 else{
 const then=new Date(d+'T00:00:00Z'),delta=Math.round((then-Date.parse(day))/86400000);
 const dateLabel=(d.slice(0,4)!==day.slice(0,4)?d.slice(0,4)+' 年 ':'')+(then.getUTCMonth()+1)+' 月 '+then.getUTCDate()+' 日';
 el('strong','',caption,dateLabel);el('span','',caption,'周'+'日一二三四五六'[then.getUTCDay()]);
 el('small','',caption,delta===1?'明天':delta>0?delta+' 天后':'历史');
 }
}
 if(d!==day&&d!=='pending'&&items.length===1)s.classList.add('oneDate');
 for(const g of new Set(items.map(x=>x.category))){
 const sub=items.filter(x=>x.category===g),band=el('div','band',s),title=el('div','category',band,g);el('small','',title,sub.length+' 项');
 const list=el('ul','tl'+(sub.length===1?' single':''),band);list.style.setProperty('--cols',Math.min(3,sub.length));sub.forEach(x=>card(list,x))
 }
 if(d===day&&quiet.length)s.append(s.querySelector(".ongoing"));
 }
 sync();follow()
}
let busy=false,signature='';
async function refresh(){
 if(busy)return;busy=true;
 try{
 const r=await fetch('data.json',{cache:'no-store'});if(!r.ok)throw Error(r.status);
 const d=validate(await r.json());let sig=JSON.stringify(d);
 if(signature!==sig||day!==today()){rows=d.items.filter(x=>feed==="games"?x.category==="游戏数码":x.id===feed);signature=sig;render();save('public5',sig)}
 $('#err').textContent=''
 }catch(e){
 console.error(e);if(!signature){try{const d=validate(JSON.parse(load('public5')));rows=d.items.filter(x=>feed==="games"?x.category==="游戏数码":x.id===feed);signature=JSON.stringify(d);render()}catch{$('#line').textContent='数据暂时不可用'}}else if(day!==today())render();
 $('#err').textContent=signature?'刷新失败，显示上一次内容。':'请稍后刷新。'
 }finally{busy=false}
}
window.addEventListener('scroll',follow,{passive:true});$('#reload').onclick=refresh;
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});setInterval(()=>{if(!document.hidden&&day!==today())refresh()},30000);
setInterval(()=>{if(!document.hidden)refresh()},300000);refresh()
