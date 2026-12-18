// Guarda o app no aparelho para abrir sem sinal e envia os lançamentos quando volta a internet,
// mesmo com o app fechado (Android/Chrome). Mude a versão a cada atualização.
importScripts('fila.js');
const V='mcb-producao-v12';
const ARQ=['./','index.html','fila.js','manifest.json','icon-192.png','icon-512.png','icon-180.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(ARQ)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin)return; // envio ao formulário passa direto
  e.respondWith(caches.open(V).then(async c=>{
    const cached=await c.match(e.request,{ignoreSearch:true});
    const rede=fetch(e.request).then(r=>{if(r.ok)c.put(e.request,r.clone());return r}).catch(()=>cached);
    return cached||rede;
  }));
});
async function enviarEAvisar(){
  let ok=[],erro=null;
  try{ok=await FILA.enviarTudo()}catch(e){erro=e}
  const cs=await self.clients.matchAll({includeUncontrolled:true});cs.forEach(c=>c.postMessage({enviados:ok}));
  if(erro)throw erro; // o Android tenta de novo sozinho mais tarde
}
self.addEventListener('sync',e=>{if(e.tag==='enviar-producao')e.waitUntil(enviarEAvisar())});
