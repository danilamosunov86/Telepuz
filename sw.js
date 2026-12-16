const CACHE='telepuz-shell-0.16.2';
const home=new URL('./',self.location.href).href;
const sdk=home+'vendor/supabase-2.49.4.js';
async function download(key){
 const res=await fetch(key,{cache:'no-cache',redirect:'error'});
 if(!res.ok||res.status!==200)throw Error('Unavailable');
 const data=await res.arrayBuffer(),type=res.headers.get('content-type')||'';
 if(!data.byteLength||(key===home?!type.includes('text/html'):!type.includes('javascript')))throw Error('Invalid shell');
 const response=new Response(data,{headers:{'Content-Type':type}});
 try{await (await caches.open(CACHE)).put(key,response.clone())}catch{}
 return response;
}
self.addEventListener('install',event=>event.waitUntil(Promise.all([download(home),download(sdk)])));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('telepuz-shell-')&&key!==CACHE)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('message',e=>{if(e.data==='ACTIVATE_UPDATE')self.skipWaiting()});
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET')return;
 const path=req.url.split('?')[0];
 if(req.url===sdk){
   event.respondWith(caches.match(sdk,{cacheName:CACHE}).then(cached=>cached||download(sdk)));
 }else if(req.mode==='navigate'&&(path===home||path===home+'index.html')){
   const fresh=download(home);
   event.waitUntil(fresh.then(()=>{},()=>{}));
   event.respondWith((async()=>{
     const cached=await caches.match(home,{cacheName:CACHE});
     if(!cached)return fresh;
     return Promise.race([fresh.catch(()=>cached),new Promise(resolve=>setTimeout(()=>resolve(cached),2200))]);
   })());
 }
});
