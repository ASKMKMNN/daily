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
 if(typeof s!=='string'||!/^\d{4}-\d\d-\d\d(T([01]\d|2[0-3]):[0-5]\d:[0-5]\d\+08:00)?$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s.slice(0,10)).toISOString().slice(0,10)!==s.slice(0,10))bad(x,k);
 if(k==='updated'&&(s.length===10||Date.parse(s)>now+60000))bad(x,k);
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
