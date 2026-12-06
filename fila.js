// Fila de lançamentos guardada no aparelho (IndexedDB), usada pela página e pelo service worker.
const FILA={
  db(){return new Promise((res,rej)=>{const r=indexedDB.open('mcb_producao',1);r.onupgradeneeded=()=>r.result.createObjectStore('fila',{keyPath:'id'});r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})},
  async tx(modo,fn){const db=await FILA.db();return new Promise((res,rej)=>{const t=db.transaction('fila',modo);const st=t.objectStore('fila');const q=fn(st);t.oncomplete=()=>res(q&&q.result);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)})},
  todos(){return FILA.tx('readonly',s=>s.getAll())},
  por(r){return FILA.tx('readwrite',s=>s.put(r))},
  tirar(id){return FILA.tx('readwrite',s=>s.delete(id))},
  // Envia tudo que está na fila para o Google Formulário. Para no primeiro erro (sem sinal).
  async enviarTudo(){const f=(await FILA.todos()).sort((a,b)=>a.id<b.id?-1:1);const ok=[];
    for(const r of f){const ctl=new AbortController();const tm=setTimeout(()=>ctl.abort(),25000);
      try{await fetch(r.url,{mode:'no-cors',cache:'no-store',signal:ctl.signal})}finally{clearTimeout(tm)}
      await FILA.tirar(r.id);ok.push(r.id)}
    return ok}
};
