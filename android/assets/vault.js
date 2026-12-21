'use strict';
// Autosave data, thumbnail and previous valid revision share one transaction.
const Vault=(()=>{
  let database;
  const request=req=>new Promise((resolve,reject)=>{
    req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
  async function open() {
    const req=indexedDB.open('PixelComposer',1);
    req.onupgradeneeded=()=>{
      for(const name of ['projects','meta','index'])req.result.createObjectStore(name);
    };
    database=await request(req);
    database.onversionchange=()=>database.close();
    return request(database.transaction('meta').objectStore('meta').get('current'));
  }
  const read=id=>request(database.transaction('projects').objectStore('projects').get(id));
  const list=async()=> (await request(database.transaction('index').objectStore('index').getAll()))
    .sort((a,b)=>b.modified-a.modified);
  function save(id,data,info) {
    return new Promise((resolve,reject)=>{
      const tx=database.transaction(['projects','meta','index'],'readwrite');
      tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error('Save cancelled'));
      const store=tx.objectStore('projects'), req=store.get(id);
      req.onsuccess=()=>{
        const last=req.result;
        if(last?.data!==data) {
          let previous=last?.data;
          if(previous) {
            try {
              const old=JSON.parse(previous);
              const migrated=Engine.validate(old);
              // A schema-only upgrade is not an edit. Keep the recovery slot.
              if(old!==migrated&&JSON.stringify(migrated)===data)previous=last.previous;
            }
            catch {previous=last.previous;}
          }
          store.put({data,previous},id);
          const index=tx.objectStore('index');
          const update=thumb=>index.put({...info,thumb,id,modified:Date.now()},id);
          if(info.thumb)update(info.thumb);
          else index.get(id).onsuccess=e=>update(e.target.result?.thumb||null);
        }
        tx.objectStore('meta').put(id,'current');
      };
    });
  }
  function thumbnail(id,thumb){
    return new Promise((resolve,reject)=>{
      const tx=database.transaction('index','readwrite'),index=tx.objectStore('index');
      tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error('Thumbnail cancelled'));
      index.get(id).onsuccess=e=>{
        const item=e.target.result;
        if(item)index.put({...item,thumb},id);
      };
    });
  }
  function remove(id) {
    return new Promise((resolve,reject)=>{
      const tx=database.transaction(['projects','index'],'readwrite');
      tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
      tx.objectStore('projects').delete(id);tx.objectStore('index').delete(id);
    });
  }
  return {open,read,list,save,thumbnail,remove};
})();
