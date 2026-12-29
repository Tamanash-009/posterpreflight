const CACHE='posterpreflight-v1.1.1';
const ASSETS=['/','/index.html','/styles.css','/app.mjs','/core.mjs','/manifest.webmanifest','/icons/logo.svg','/icons/icon-192.png','/icons/icon-512.png','/sample.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==self.location.origin)return;if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.open(CACHE).then(c=>c.match('/index.html'))));return}if(!ASSETS.includes(u.pathname))return;e.respondWith(caches.open(CACHE).then(c=>c.match(e.request)).then(r=>r||fetch(e.request)))});
