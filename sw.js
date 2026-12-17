const C='mp-v14',F=['./','index.html','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
/* songs saved in the app are served from IndexedDB at ./stream/<id>, like a normal web file (with Range support) */
let last=null;
function getRec(id){if(last&&last.id===id)return Promise.resolve(last.rec);return new Promise((res,rej)=>{const q=indexedDB.open('myplaylist');q.onerror=()=>rej(q.error);q.onsuccess=()=>{const db=q.result;try{const g=db.transaction('blobs','readonly').objectStore('blobs').get(id);g.onsuccess=()=>{const rec=g.result;db.close();if(rec)last={id,rec};res(rec)};g.onerror=()=>{db.close();rej(g.error)}}catch(e){db.close();rej(e)}}})}
async function stream(req,id){const rec=await getRec(id);if(!rec)return new Response('not found',{status:404});
  const buf=rec.buf instanceof ArrayBuffer?rec.buf:await new Response(rec.buf).arrayBuffer(),size=buf.byteLength,type=rec.type||'audio/mpeg';
  const range=req.headers.get('range');const m=range&&/bytes=(\d*)-(\d*)/.exec(range);
  if(m){let s=m[1]===''?Math.max(0,size-(+m[2])):+m[1],e=m[1]!==''&&m[2]!==''?Math.min(+m[2],size-1):size-1;if(s>=size)return new Response(null,{status:416,headers:{'Content-Range':`bytes */${size}`}});
    return new Response(buf.slice(s,e+1),{status:206,headers:{'Content-Type':type,'Content-Length':String(e-s+1),'Content-Range':`bytes ${s}-${e}/${size}`,'Accept-Ranges':'bytes','Cache-Control':'no-store'}})}
  return new Response(buf,{status:200,headers:{'Content-Type':type,'Content-Length':String(size),'Accept-Ranges':'bytes','Cache-Control':'no-store'}})}
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(u.origin!==location.origin)return;
 const sm=/\/stream\/([^/?#]+)/.exec(u.pathname);if(sm){e.respondWith(stream(r,decodeURIComponent(sm[1])).catch(()=>new Response('error',{status:500})));return}
 if(r.method!=='GET')return;
 e.respondWith(fetch(r,{cache:'no-cache'}).then(res=>{const cp=res.clone();caches.open(C).then(c=>c.put(r,cp));return res}).catch(()=>caches.match(r).then(m=>m||caches.match('index.html'))))});
