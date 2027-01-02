'use strict';
const $=s=>document.querySelector(s), root=$('main');
const names=['游戏数码动态','Claude 退订潮','顾忠山演出','PICO Space Pro','Mac 入门款','影之刃零 PS5 实体版'].map(n=>n+'.html');
const read=k=>{try{return localStorage.getItem('daily_watch_'+k)}catch{}};
const save=(k,v)=>{try{localStorage.setItem('daily_watch_'+k,v)}catch{}};
const theme=l=>{document.documentElement.classList.toggle('light',l);$('#theme').setAttribute('aria-pressed',l)};
theme(read('theme')==='light');
$('#theme').onclick=()=>{let l=!document.documentElement.classList.contains('light');theme(l);save('theme',l?'light':'dark')};
function node(tag,parent,cls,t){const n=document.createElement(tag);if(cls)n.className=cls;if(t)n.textContent=t;parent.append(n);return n}
const now=()=>new Date(Date.now()+28800000).toISOString().slice(0,16);
const safeName=s=>typeof s==='string'&&/^[^/\\?#\x00-\x1f]+\.html$/i.test(s);
async function get(url,json=false){
 const r=await fetch(url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(9000)});
 if(!r.ok)throw Error(r.status);
 return json?r.json():r.text()
}
let mode=0,cards=[],day='',busy=false;
function normalizeDate(s){
 const t=(s||'').trim().replace(' ','T');
 return /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(t)&&Number.isFinite(Date.parse(t+':00+08:00'))&&t<=now()?t:''
}
function coverURL(s,base){
 if(!s)return '';
 try{let u=new URL(s,base);if(!u.username&&!u.password&&(u.origin===location.origin||u.protocol==='https:'))return u.href}catch{}
 return ''
}
function external(file,text,href){
 const block=text.match(/<!--\s*WATCH\s*\n([\s\S]*?)-->/i)?.[1]||'';
 const rows=block.split('\n').map(s=>s.trim()).filter(Boolean);
 const field=k=>rows.find(s=>s.startsWith(k+' ')||s.startsWith(k+'：'))?.slice(k.length+1).trim();
 let updated=normalizeDate(field('更新')),checked=normalizeDate(field('核查'));
 let lines=[...new Set(rows.filter(s=>! /^(更新|核查|封面)[ ：]/.test(s)))];
 const cover=coverURL(field('封面'),href);
 if(!updated||!checked)checked='';
 const history=updated&&lines.length?[{stamp:updated,lines}]:[];
 for(const m of text.matchAll(/<!--\s*WATCH-HISTORY\s*\n([\s\S]*?)-->/ig)){
  let parts=m[1].trim().split('\n').map(s=>s.trim()).filter(Boolean),stamp=normalizeDate(parts.shift());
  if(stamp&&parts.length&&!history.some(h=>h.stamp===stamp))history.push({stamp,lines:parts})
 }
 return {updated,checked,cover,history,lines,multi:lines.length>2||lines.some(l=>/^(\d\d\.\d\d|待定)\s/.test(l)),incomplete:!block||!updated||!cover}
}
function builtin(feed,items){
 let games=feed==='games',rows=items.filter(x=>games?x.category==='游戏数码':x.id===feed);
 if(!rows.length)return null;
 const checked=rows.map(r=>r.checked||'').sort()[0].slice(0,16);
 const ordered=rows.slice().sort((a,b)=>b.updated.localeCompare(a.updated));
 const updated=ordered[0].updated.slice(0,16),dates=new Map();
 for(const x of ordered){
  if(x.updated===x.baseline)continue;
  const stamp=x.updated.slice(0,16),date=stamp.slice(0,10);
  if(!dates.has(date))dates.set(date,{stamp,lines:[]});
  const entry=dates.get(date),m=x.milestones?.[0];
  if(games){
   const when=m?m.date.slice(5,10).replace('-','.'):x.pending?'待定':'';
   const title=x.title.split('（')[0];
   let change=x.change||m?.title||x.summary;
   if(!change.includes(title)&&!change.startsWith(title.split('：')[0]+' · '))change=title+' · '+change;
   entry.lines.push((when+' '+change).trim())
  }else entry.lines.push(...(x.cardLines||[x.change||x.summary]))
 }
 const history=[...dates.values()];
 for(const x of rows)for(const rec of x.cardHistory||[]){
  if(!rec.date||!rec.text)continue;
  let h=history.find(h=>h.stamp.startsWith(rec.date.slice(0,10)));
  if(!h){h={stamp:rec.date.slice(0,16),lines:[]};history.push(h)}
  if(!h.lines.includes(rec.text))h.lines.push(rec.text)
 }
 for(const h of history)if(games)h.lines.sort((a,b)=>a.localeCompare(b,'zh-CN',{numeric:true}));
 const cover=coverURL(games?(ordered.find(r=>r.id==='vindictus_defying_fate_obt')||ordered[0]).image:ordered[0].image,location.href);
 return {updated,checked,cover,history,lines:history.find(h=>h.stamp.startsWith(day))?.lines||[],multi:games}
}
function content(c,el){
 const list=node('div',el,'lines');
 const limit=c.multi?5:2;
 for(let line of c.lines.slice(0,limit)){
  const m=line.match(/^(\d{2}\.\d{2}|待定)\s+(.+)/);
  if(!m){node('p',list,'',line);continue}
  const row=node('div',list);node('time',row,'',m[1]);
  const [title,...rest]=m[2].split(' · '),copy=node('div',row,'',title);
  if(rest.length)node('em',copy,'',rest.join(' · '));
 }
 if(c.lines.length>limit)node('small',list,'extra','另有 '+(c.lines.length-limit)+' 条更新')
}
function render(){
 const fresh=cards.filter(c=>c.fresh);
 const checked=cards.filter(c=>c.checked.startsWith(day)).length;
 const info=$('#info');info.replaceChildren('已核查 '+checked+'/'+cards.length+' 项　·　');node('strong',info,'stat','今日更新 '+fresh.length+' 项');
 root.replaceChildren();
 if(mode===2){
  const history=cards.flatMap(c=>c.history.map(h=>({...h,card:c}))).sort((a,b)=>b.stamp.localeCompare(a.stamp));
  for(let h of history){let a=node('a',root,'log');a.href=h.card.href;node('small',a,'',h.stamp.replace('T',' '));node('h2',a,'',h.card.title);for(let l of h.lines)node('p',a,'',l)}
  if(!history.length)node('p',root,'','暂无可显示的履历');
  return
 }
 for(const c of mode===1?fresh:cards){
  const a=node('a',root,'card'+(c.fresh?' fresh':''));a.href=c.href;
  if(c.cover){let img=node('img',a,'cover');img.alt='';img.referrerPolicy='no-referrer';img.onerror=()=>img.remove();img.src=c.cover}
  node('div',a,'shade');node('h2',a,'',c.title);
  if(c.fresh)content(c,a);
  const bottom=node('div',a,'bottom');
  node('span',bottom,'state',c.fresh?'今日更新 '+c.updated.slice(11,16):c.checked.startsWith(day)?'今日无更新':c.updated?'上次更新 '+c.updated.slice(0,10):'尚未核查');
  const go=node('span',bottom,'go','查看详情');
  go.insertAdjacentHTML('beforeend','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h17m-6-6 6 6-6 6"/></svg>')
 }
 if(!root.children.length)node('p',root,'',cards.length?'今天暂时没有新变化。':'暂无可显示的关注项目。')
}
async function refresh(){
 if(busy)return;busy=true;
 try{
 day=now().slice(0,10);
 $('#date').textContent=day.replace(/(\d+)-(\d+)-(\d+)/,'$1 年 $2 月 $3 日')+'　星期'+'日一二三四五六'[new Date(day).getUTCDay()];
 let known=[];try{known=JSON.parse(read('files2')||'[]').filter(safeName)}catch{}
 const catalog='https://api.github.com/repos/ASKMKMNN/daily/contents/watch/projects?ref=main';
 const files=new Map();
 function fetchFile(file){
  const href=new URL('projects/'+encodeURIComponent(file),location.href).href;
  if(!files.has(file))files.set(file,get(href).then(text=>({file,href,text})).catch(()=>null))
 }
 names.forEach(fetchFile);
 const data=get('data.json',true).then(d=>validate(d)).catch(()=>null);
 const index=get(catalog,true).then(result=>result.filter(x=>x.type==='file'&&safeName(x.name)).map(x=>x.name)).catch(()=>null);
 const snapshot=await data, items=snapshot?.items;
 const fallback=Array.isArray(snapshot?.projectFiles)?snapshot.projectFiles.filter(safeName):names;
 fallback.forEach(fetchFile);
 let missed=false;
 let list=await Promise.race([index,new Promise(resolve=>setTimeout(()=>resolve(null),1600))]);
 if(list)save('files2',JSON.stringify(list));
 else{missed=true;list=[...new Set([...fallback,...known])]}
 async function display(list,missed){
 list.forEach(fetchFile);
 let errors=0,partial=0;
 const result=await Promise.all(list.map(async f=>{
  let src=await files.get(f);
  if(!src){if(!missed||fallback.includes(f))errors++;return null}
  const {file,href,text}=src;
  const feed=text.match(/<meta name="watch-feed" content="([a-z0-9_]+)">/)?.[1];
  let obj=feed?(items&&builtin(feed,items)):external(file,text,href);
  if(!obj){if(!items)errors++;return null}
  if(obj.incomplete)partial++;
  return {...obj,title:file.replace(/\.html$/i,''),href,fresh:obj.updated.startsWith(day)&&(!feed||obj.lines.length>0)}
 }));
 cards=result.filter(Boolean).sort((a,b)=>Number(b.fresh)-Number(a.fresh)||b.updated.localeCompare(a.updated)||a.title.localeCompare(b.title,'zh-CN'));
 $('#notice').textContent=[missed?'使用备用清单，新项目可能稍后显示。':'',errors?errors+' 个项目读取失败，请刷新重试。':'',partial?partial+' 个文件缺少卡片信息。':''].filter(Boolean).join(' ');
 render()
 }
 await display(list,missed);
 if(missed){
  const late=await index;
  if(late&&late.length===list.length&&late.every(f=>list.includes(f))){
   $('#notice').textContent=$('#notice').textContent.replace('使用备用清单，新项目可能稍后显示。','');
   save('files2',JSON.stringify(late));
  }else if(late){save("files2",JSON.stringify(late));await display(late,false)}
 }
 }catch(e){$('#notice').textContent='读取失败，请稍后刷新。';console.error(e)}finally{busy=false}
}
$('nav').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{mode=i;document.querySelectorAll('nav button').forEach((t,j)=>t.setAttribute('aria-pressed',i===j));render()});
$('#refresh').onclick=refresh;
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
setInterval(()=>{if(!document.hidden&&day!==now().slice(0,10))refresh()},30000);
refresh();
