// === STAGE 1A START ===
// Isolated preview cache namespace; keep assets optional so failed downloads cannot block installation.
// === STAGE 1A-FIX START ===
// Separate cache version for the hotfix.
// === STAGE 1B START ===
// Preview cache version.
// === STAGE 1C START ===
const CACHE='warehouse-three-stage1c',ASSETS=['./','./index.html','./icon.svg','./icon-192.png','./icon-512.png','./manifest.webmanifest'];self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>(k.startsWith('warehouse-three-')||k.startsWith('science-calc-'))&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==self.location.origin||!u.href.startsWith(self.registration.scope))return;e.respondWith(fetch(e.request).then(r=>{if(r.ok){let copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy))}return r}).catch(async()=>await caches.match(e.request)||(e.request.mode==='navigate'?await caches.match('./index.html'):Response.error())))});

// === STAGE 1C END ===
// === STAGE 1B END ===
// === STAGE 1A-FIX END ===
// === STAGE 1A END ===
