// MEDCALL — NEPT: keeps the app shell available so it opens like an installed app.
var CACHE='medcall-ase-shell-v2';
var SHELL=['./','index.html','manifest.webmanifest','../logo.png','../icon-192.png','../icon-512.png','../favicon.png'];
self.addEventListener('install',function(e){ e.waitUntil(caches.open(CACHE).then(function(c){ return c.addAll(SHELL); }).then(function(){ return self.skipWaiting(); })); });
self.addEventListener('activate',function(e){ e.waitUntil(caches.keys().then(function(ks){ return Promise.all(ks.filter(function(k){ return k!==CACHE; }).map(function(k){ return caches.delete(k); })); }).then(function(){ return self.clients.claim(); })); });
self.addEventListener('fetch',function(e){
  var u=new URL(e.request.url); if(e.request.method!=='GET'||u.origin!==location.origin) return;
  var net=fetch(e.request).then(function(r){ if(r&&r.ok){ var cp=r.clone(); caches.open(CACHE).then(function(c){ c.put(e.request,cp); }); } return r; });
  e.respondWith(caches.match(e.request).then(function(m){ if(m){ e.waitUntil(net.catch(function(){})); return m; } return net.catch(function(){ return caches.match('index.html'); }); }));
});
