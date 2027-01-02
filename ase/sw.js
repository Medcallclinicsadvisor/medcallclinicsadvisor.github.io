// MEDCALL — keeps the whole app on the device so it opens instantly; updates arrive in the background.
var CACHE='medcall-ase-app-n103';
var SHELL=['./','manifest.webmanifest','../logo.png','../icon-192.png','../icon-512.png','../favicon.png'];
// n95: one download per version. The new version is downloaded once and waits; the page asks for it when nobody is looking (message «go»),
// and an app that is closed and opened again gets the newest complete copy at once. Nothing is written again when nothing changed.
var PRE=CACHE.replace(/n\d+$/,''), VER=CACHE.slice(PRE.length);
function num(k){ return k.indexOf(PRE)===0?Number((/^n(\d+)$/.exec(k.slice(PRE.length))||[])[1])||0:0; }
self.addEventListener('install',function(e){ e.waitUntil(caches.open(CACHE).then(function(c){ return c.addAll(SHELL.map(function(u){ return new Request(u,{cache:'no-cache'}); })); }).then(function(){ return caches.keys(); }).then(function(ks){
  // a device that still runs a page from before n95 only knows the old way: it takes this version at once, that one last time
  if(!self.registration.active||ks.some(function(k){ var n=num(k); return n>0&&n<95; })) return self.skipWaiting(); })); });
self.addEventListener('message',function(e){ var d=e.data||{}; if(d.mc==='go') self.skipWaiting(); else if(d.mc==='ver'&&e.ports&&e.ports[0]) e.ports[0].postMessage(VER); });
self.addEventListener('activate',function(e){ e.waitUntil(caches.keys().then(function(ks){ return Promise.all(ks.filter(function(k){ return (num(k)&&num(k)<num(CACHE))||/shell/.test(k); }).map(function(k){ return caches.delete(k); })); }).then(function(){ return self.clients.claim(); })); });
// the page of the newest version that is complete on this device
function best(){ return caches.keys().then(function(ks){ ks=ks.filter(num).sort(function(a,b){ return num(b)-num(a); });
  var go=function(i){ return i>=ks.length?null:caches.open(ks[i]).then(function(c){ return c.match('./',{ignoreSearch:true}); }).then(function(m){ return m||go(i+1); }); }; return go(0); }); }
// a page that was changed on the site without a new version number: found with one small question (no download), then taken for the next opening
var HT=0;
function tag(r){ return String((r&&r.headers.get('etag'))||'').replace(/^W\//,'').replace(/-gzip/,''); }
function heal(m){ var t=tag(m); if(!t||Date.now()-HT<600000) return Promise.resolve(); HT=Date.now();
  return fetch('./',{method:'HEAD',cache:'no-store'}).then(function(r){ if(!r.ok||!tag(r)||tag(r)===t) return null;
    return self.registration.update().then(function(){ var g=self.registration; if(g.installing||g.waiting) return null;
      return fetch(new Request('./',{cache:'no-cache'})).then(function(x){ if(x.ok) return caches.open(CACHE).then(function(c){ return c.put('./',x); }); }); }); }); }
self.addEventListener('fetch',function(e){
  var u=new URL(e.request.url); if(e.request.method!=='GET'||u.origin!==location.origin) return;
  // photos and solid shapes of the learning page: after the first time they come from the device (the name of a file changes when the file changes)
  if(/^\/learn\/[^\/]+$/.test(u.pathname)){ e.respondWith(caches.open('mc-learn').then(function(c){ return c.match(u.pathname).then(function(m){ return m||fetch(e.request).then(function(r){ if(r&&r.status===200) c.put(u.pathname,r.clone()).catch(function(){}); return r; }); }); })); return; }
  var rest=e.request.url.slice(self.registration.scope.length).split(/[?#]/)[0]; if(e.request.url.indexOf(self.registration.scope)!==0||rest.indexOf('/')>=0) return;
  if(e.request.mode==='navigate'){
    e.respondWith(best().catch(function(){ return null; }).then(function(m){ if(m){ try{ e.waitUntil(heal(m).catch(function(){})); }catch(x){} return m; }
      return fetch(new Request(u.href,{cache:'no-cache',credentials:'same-origin'})).then(function(r){ if(r&&r.ok){ var cp=r.clone(); caches.open(CACHE).then(function(c){ c.put('./',cp); }); } return r; }); })); return; }
  e.respondWith(caches.open(CACHE).then(function(c){ return c.match(e.request,{ignoreSearch:true}).then(function(m){ return m||fetch(e.request).then(function(r){ if(r&&r.ok) c.put(e.request,r.clone()); return r; }); }); }));
});
// Notifications: the push carries nothing; what to show is read from the server with this device's secret.
function pxGet(k){ return new Promise(function(res){ try{ var rq=indexedDB.open('medcall_push',1); rq.onupgradeneeded=function(){ rq.result.createObjectStore('kv'); }; rq.onsuccess=function(){ try{ var g=rq.result.transaction('kv').objectStore('kv').get(k); g.onsuccess=function(){ res(g.result||null); }; g.onerror=function(){ res(null); }; }catch(e){ res(null); } }; rq.onerror=function(){ res(null); }; }catch(e){ res(null); } }); }
// B37 r2: two alerts of two clinics in the same minute: the alert's time in ms (ms) decides which is newer and names the tag (with
// its clinic), so the second never replaces the first on screen. An answer without ms (an older server) falls back to the minute.
function pxNewer(a,b){ var x=Number(a.ms)||0, y=Number(b.ms)||0; if(x&&y) return x>y; if(x||y){ var sa=String(a.at||''), sb=String(b.at||''); if(sa!==sb) return sa>sb; return x>y; } return String(a.at||'')>String(b.at||''); }
self.addEventListener('push',function(e){
  // B37: one device can be on for several clinics (one secret per clinic): every one is read and the newest alert is shown
  e.waitUntil(pxGet('cfg@'+self.registration.scope).then(function(c){ if(!c) return null;
    var L=(c.list&&c.list.length)?c.list:[{cid:c.cid,secret:c.secret}];
    return Promise.all(L.map(function(x){ return fetch(c.api,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({f:'api_pushPeek',a:[x.secret,x.cid]}),redirect:'follow'}).then(function(r){ return r.json(); }).then(function(j){ var m=j&&j.r?JSON.parse(j.r):null; if(m&&!m.cid) m.cid=x.cid; return m; }).catch(function(){ return null; }); }))
      .then(function(R){ var b=null; R.forEach(function(m){ if(m&&m.title&&(!b||pxNewer(m,b))) b=m; }); return b; });
  }).catch(function(){ return null; }).then(function(m){ m=m||{};
    return self.registration.showNotification(m.title||'MEDCALL',{body:m.body||'عندك تنبيه جديد',icon:'../icon-192.png',badge:'../favicon.png',tag:'medcall-'+(m.cid||'')+'-'+(m.ms||m.at||Date.now()),dir:'auto',data:{tab:m.tab||'comms:tk',cid:m.cid||''}});
  }));
});
self.addEventListener('notificationclick',function(e){
  e.notification.close(); var tab=(e.notification.data&&e.notification.data.tab)||'comms:tk', cid=(e.notification.data&&e.notification.data.cid)||'';
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(function(L){
    for(var i=0;i<L.length;i++){ if(L[i].url.indexOf(self.registration.scope)===0){ L[i].postMessage({open:tab,cid:cid}); return L[i].focus(); } }
    return self.clients.openWindow(self.registration.scope+'#open='+tab+(cid?'&cl='+cid:''));
  }));
});
