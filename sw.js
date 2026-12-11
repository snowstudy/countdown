const CACHE='snowstudy-countdown-pwa-abd8d3014a1a';
const FILES=["index.html", "words.html", "schedule.html", "study.html", "feedback.html", "admin.html", "account.html", "account.js", "app-core.js", "app-shell.js", "app-shell.css", "offline.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "maskable-512.png", "apple-touch-icon.png", "ui-mode.js", "app-ui.css"];
const root=new URL('./',self.location.href),paths=new Set(FILES.map(f=>new URL(f,root).pathname));
const onlineOnly=new Set(['study.html','account.html','admin.html','feedback.html']);
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(async cache=>{
 for(const file of FILES){const response=await fetch(new URL(file,root),{cache:'reload'});if(!response.ok)throw Error('Install failed: '+file);await cache.put(new URL(file,root),response);}
})));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('snowstudy-countdown-pwa-')&&key!==CACHE)await caches.delete(key);await self.clients.claim()})()));
self.addEventListener('message',event=>{if(event.data?.type==='SKIP_WAITING')self.skipWaiting()});
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 // Never cache Firebase/Auth/API responses, external requests or POST bodies.
 if(request.method!=='GET'||url.origin!==root.origin)return;
 let pathname=url.pathname;if(pathname===root.pathname)pathname+='index.html';
 if(!paths.has(pathname))return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE),canonical=new URL(pathname,root.origin);
  try{const response=await fetch(request);if(response.ok)await cache.put(canonical,response.clone());return response}
  catch(error){
   const name=pathname.split('/').pop();
   if(request.mode==='navigate'&&onlineOnly.has(name))return await cache.match(new URL('offline.html',root))||Response.error();
   return await cache.match(canonical)||Response.error();
  }
 })());
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil((async()=>{const target=new URL(event.notification.data?.url||'index.html',root);if(target.origin!==root.origin||!target.pathname.startsWith(root.pathname))return;for(const client of await self.clients.matchAll({type:'window',includeUncontrolled:true}))if(client.url===target.href){await client.focus();return}await self.clients.openWindow(target.href)})());
});
