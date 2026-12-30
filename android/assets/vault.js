'use strict';
// Asset IDs are local to a project. One transaction retains exactly the
// blobs used by the current and previous revisions, including shared ones.
const Vault=(()=>{
  let database;
  const keys=new WeakMap();
  const request=req=>new Promise((resolve,reject)=>{
    req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
  async function open() {
    const req=indexedDB.open('PixelComposer',2);
    req.onupgradeneeded=()=>{
      for(const name of ['projects','meta','index','assets'])
        if(!req.result.objectStoreNames.contains(name))req.result.createObjectStore(name);
    };
    database=await request(req);
    database.onversionchange=()=>database.close();
    return request(database.transaction('meta').objectStore('meta').get('current'));
  }
  const read=id=>request(database.transaction('projects').objectStore('projects').get(id));
  const list=async()=> (await request(database.transaction('index').objectStore('index').getAll()))
    .sort((a,b)=>b.modified-a.modified);
  function pack(doc){
    const images=new Map();
    const lightweight=Engine.split(doc,value=>{
      const raw=Engine.bytes(value);
      if(!keys.has(raw))keys.set(raw,crypto.randomUUID());
      const key=keys.get(raw);
      images.set(key,raw);
      return key;
    });
    return {data:JSON.stringify(lightweight),images};
  }
  async function unpack(id,row,previous=false){
    const doc=JSON.parse(previous?row.previous:row.data);
    const refs=previous?row.previousRefs:row.refs;
    if(!refs?.length)return binary(doc);
    const store=database.transaction('assets').objectStore('assets');
    const images=new Map(await Promise.all(refs.map(async key=>{
      const raw=await request(store.get([id,key]));
      if(!(raw instanceof Uint8ClampedArray))throw Error('Missing image asset');
      keys.set(raw,key);return [key,raw];
    })));
    return Engine.validate(Engine.split(doc,key=>images.get(key)));
  }
  function binary(doc){return Engine.split(Engine.validate(doc),Engine.bytes);}
  function save(id,document,info) {
    const {data,images}=typeof document==='string'?{data:document,images:new Map()}:pack(document);
    return new Promise((resolve,reject)=>{
      const tx=database.transaction(['projects','meta','index','assets'],'readwrite');
      tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error('Save cancelled'));
      const store=tx.objectStore('projects'),assets=tx.objectStore('assets');
      store.get(id).onsuccess=e=>{
        const last=e.target.result;
        if(last?.data!==data) {
          let previous=last?.data,previousRefs=last?.refs||[];
          if(previous&&!previousRefs.length){
            try{
              const old=JSON.parse(previous),migrated=Engine.validate(old);
              // A format migration must not displace the recovery revision.
              if((old!==migrated||migrated.nodes.some(n=>n.type==='image'))&&
                 JSON.stringify(migrated)===JSON.stringify(Engine.split(JSON.parse(data),key=>Pipeline.base64(images.get(key))))) {
                previous=last.previous;previousRefs=last.previousRefs||[];
              }
            }catch{previous=last.previous;previousRefs=last.previousRefs||[];}
          }
          const refs=[...images.keys()];
          const existing=new Set([...(last?.refs||[]),...(last?.previousRefs||[])]);
          for(const [key,raw] of images)if(!existing.has(key))assets.put(raw,[id,key]);
          for(const key of existing)if(!images.has(key)&&!previousRefs.includes(key))assets.delete([id,key]);
          store.put({data,previous,refs,previousRefs},id);
          const index=tx.objectStore('index');
          const update=thumb=>index.put({...info,thumb,id,modified:Date.now()},id);
          if(info.thumb)update(info.thumb);
          else index.get(id).onsuccess=e=>update(e.target.result?.thumb||null);
        }
        tx.objectStore('meta').put(id,info.kind?'currentStage':'current');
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
      const tx=database.transaction(['projects','index','assets','meta'],'readwrite');
      tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
      tx.objectStore('assets').delete(IDBKeyRange.bound([id],[id,[]]));
      tx.objectStore('meta').delete(['chats',id]);
      tx.objectStore('meta').delete(['editAccess',id]);
      tx.objectStore('meta').delete(['chatSettings',id]);
      tx.objectStore('projects').delete(id);
      tx.objectStore('index').delete(id);
    });
  }
  async function editAccess(id,enabled){
    const key=['editAccess',id];
    if(enabled===undefined)return (await request(database.transaction('meta').objectStore('meta').get(key)))===true;
    return new Promise((resolve,reject)=>{
      const tx=database.transaction('meta','readwrite');
      tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
      tx.objectStore('meta').put(enabled===true,key);
    });
  }
  async function chatSettings(id,settings){
    const key=['chatSettings',id];
    const tx=database.transaction('meta',settings?'readwrite':'readonly');
    if(!settings)return await request(tx.objectStore('meta').get(key))||{};
    return new Promise((resolve,reject)=>{
      tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
      tx.objectStore('meta').put(settings,key);
    });
  }
  async function chats(id,session){
    if(!session)return (await request(database.transaction('meta').objectStore('meta').get(['chats',id])))||[];
    return new Promise((resolve,reject)=>{
      const tx=database.transaction('meta','readwrite');
      tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
      tx.objectStore('meta').put(session,['chats',id]);
    });
  }
  async function currentStage(value){
    if(value===undefined)return request(database.transaction('meta').objectStore('meta').get('currentStage'));
    const meta=database.transaction('meta','readwrite').objectStore('meta');
    return request(value===null?meta.delete('currentStage'):meta.put(value,'currentStage'));
  }
  return {currentStage,open,read,list,save,thumbnail,remove,unpack,binary,chats,editAccess,chatSettings};
})();
