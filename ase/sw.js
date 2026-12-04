// MEDCALL — keeps the whole app on the device so it opens instantly; updates arrive in the background.
var CACHE='medcall-ase-app-n27';
var SHELL=['./','manifest.webmanifest','../logo.png','../icon-192.png','../icon-512.png','../favicon.png'];
self.addEventListener('install',function(e){ e.waitUntil(caches.open(CACHE).then(function(c){ return c.addAll(SHELL.map(function(u){ return new Request(u,{cache:'reload'}); })); }).then(function(){ return self.skipWaiting(); })); });
self.addEventListener('activate',function(e){ e.waitUntil(caches.keys().then(function(ks){ return Promise.all(ks.filter(function(k){ return k!==CACHE&&k.indexOf('medcall-ase')===0||/shell/.test(k)&&k!==CACHE; }).map(function(k){ return caches.delete(k); })); }).then(function(){ return self.clients.claim(); })); });
self.addEventListener('fetch',function(e){
  var u=new URL(e.request.url); if(e.request.method!=='GET'||u.origin!==location.origin) return;
  var rest=e.request.url.slice(self.registration.scope.length).split(/[?#]/)[0]; if(e.request.url.indexOf(self.registration.scope)!==0||rest.indexOf('/')>=0) return;
  var key=(e.request.mode==='navigate')?'./':e.request;
  var fr=(e.request.mode==='navigate')?new Request(u.href,{cache:'no-cache',credentials:'same-origin'}):new Request(e.request,{cache:'no-cache'});
  var net=fetch(fr).then(function(r){ if(r&&r.ok){ var cp=r.clone(); caches.open(CACHE).then(function(c){ c.put(key,cp); }); } return r; });
  e.respondWith(caches.open(CACHE).then(function(c){ return c.match(key,{ignoreSearch:true}); }).then(function(m){ if(m){ e.waitUntil(net.catch(function(){})); return m; } return net.catch(function(){ return caches.match('./'); }); }));
});
