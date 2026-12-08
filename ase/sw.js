// MEDCALL — keeps the whole app on the device so it opens instantly; updates arrive in the background.
var CACHE='medcall-ase-app-n46';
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
// Notifications: the push carries nothing; what to show is read from the server with this device's secret.
function pxGet(k){ return new Promise(function(res){ try{ var rq=indexedDB.open('medcall_push',1); rq.onupgradeneeded=function(){ rq.result.createObjectStore('kv'); }; rq.onsuccess=function(){ try{ var g=rq.result.transaction('kv').objectStore('kv').get(k); g.onsuccess=function(){ res(g.result||null); }; g.onerror=function(){ res(null); }; }catch(e){ res(null); } }; rq.onerror=function(){ res(null); }; }catch(e){ res(null); } }); }
self.addEventListener('push',function(e){
  e.waitUntil(pxGet('cfg@'+self.registration.scope).then(function(c){ if(!c) return null;
    return fetch(c.api,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({f:'api_pushPeek',a:[c.secret,c.cid]}),redirect:'follow'}).then(function(r){ return r.json(); }).then(function(j){ return j&&j.r?JSON.parse(j.r):null; });
  }).catch(function(){ return null; }).then(function(m){ m=m||{};
    return self.registration.showNotification(m.title||'MEDCALL',{body:m.body||'عندك تنبيه جديد',icon:'../icon-192.png',badge:'../favicon.png',tag:'medcall-'+(m.at||Date.now()),dir:'auto',data:{tab:m.tab||'comms:tk'}});
  }));
});
self.addEventListener('notificationclick',function(e){
  e.notification.close(); var tab=(e.notification.data&&e.notification.data.tab)||'comms:tk';
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(function(L){
    for(var i=0;i<L.length;i++){ if(L[i].url.indexOf(self.registration.scope)===0){ L[i].postMessage({open:tab}); return L[i].focus(); } }
    return self.clients.openWindow(self.registration.scope+'#open='+tab);
  }));
});
