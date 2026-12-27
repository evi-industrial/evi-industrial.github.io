import type {Session} from './sso.ts';
export type Vault={read:()=>Promise<Session[]>;write:(sessions:Session[],invalidateCache?:boolean)=>Promise<void>};
export const vaultName='eim-account-vault-v1';
const enc=new TextEncoder(),dec=new TextDecoder();
const cachePrefix='esi-cache-v1:',epochKey='esi-cache-epoch-v1';
export type CachedObservation<T>={value:T;observedAt:number;expiresAt:number};
type EncryptedObservation={iv:Uint8Array<ArrayBuffer>;data:ArrayBuffer;expiresAt:number;observedAt:number};
export function validateSessions(raw:unknown):Session[]{
 if(!Array.isArray(raw)||raw.length>200)throw Error('Invalid session vault');
 const seen=new Set<string>();
 return raw.map(s=>{if(!s||typeof s!=='object'||typeof s.id!=='string'||!/^[1-9]\d*$/.test(s.id)||!Number.isSafeInteger(Number(s.id))||seen.has(s.id)||typeof s.name!=='string'||!Array.isArray(s.scopes)||s.scopes.some((x:unknown)=>typeof x!=='string')||!Number.isFinite(s.expires)||typeof s.access!=='string'||!s.access||typeof s.refresh!=='string'||!s.refresh)throw Error('Invalid session vault');seen.add(s.id);return {id:s.id,name:s.name,scopes:[...s.scopes],expires:s.expires,access:s.access,refresh:s.refresh};});
}
// Isolated from the production legacy database. No implicit token migration or plain-text fallback.
// Calls must be serialized through the account manager's browser-wide lock.
export class EncryptedVault implements Vault{
 private dbPromise:Promise<IDBDatabase>|undefined;private lastPrune=0;
 private db(){return this.dbPromise??=new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open(vaultName,1);r.onupgradeneeded=()=>r.result.createObjectStore('private');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(Error('Vault unavailable'));r.onblocked=()=>reject(Error('Vault blocked'));});}
 private async get(key:string){const db=await this.db();return new Promise<unknown>((resolve,reject)=>{const tx=db.transaction('private','readonly'),r=tx.objectStore('private').get(key);tx.oncomplete=()=>resolve(r.result);tx.onabort=tx.onerror=()=>reject(Error('Vault read failed'));});}
 async read(){const key=await this.get('key'),blob=await this.get('accounts') as {iv:Uint8Array<ArrayBuffer>;data:ArrayBuffer}|undefined;
  if(key===undefined&&blob===undefined)return [];
  if(!(key instanceof CryptoKey)||!blob)throw Error('Incomplete vault; preserved');
  return validateSessions(JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:blob.iv},key,blob.data))));
 }
 async write(sessions:Session[],invalidateCache=false){const existing=await this.get('key');if(existing!==undefined&&!(existing instanceof CryptoKey))throw Error('Invalid vault key');const key=existing??await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  const iv=crypto.getRandomValues(new Uint8Array(12)),data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key as CryptoKey,enc.encode(JSON.stringify(validateSessions(sessions))));
  const db=await this.db();await new Promise<void>((resolve,reject)=>{const tx=db.transaction('private','readwrite'),s=tx.objectStore('private');s.put(key,'key');s.put({iv,data},'accounts');if(invalidateCache){s.put(crypto.randomUUID(),epochKey);s.delete(IDBKeyRange.bound(cachePrefix,cachePrefix+'\uffff'));}tx.oncomplete=()=>resolve();tx.onabort=tx.onerror=()=>reject(Error('Vault write failed'));});
 }
 // Account changes rotate the epoch and erase old observations in the same transaction.
 // Existing account vaults acquire an epoch without rewriting accounts or rotating their key.
 async cacheEpoch():Promise<string|null>{
  const db=await this.db();return new Promise((resolve,reject)=>{let epoch:string|null=null;const tx=db.transaction('private','readwrite'),s=tx.objectStore('private'),key=s.get('key'),existing=s.get(epochKey);
   existing.onsuccess=()=>{if(!(key.result instanceof CryptoKey))return;epoch=typeof existing.result==='string'?existing.result:crypto.randomUUID();if(existing.result!==epoch)s.put(epoch,epochKey);};
   tx.oncomplete=()=>resolve(epoch);tx.onabort=tx.onerror=()=>reject(Error('Cache epoch unavailable'));
  });
 }
 private async cacheKey(epoch:string,id:string){const bytes=await crypto.subtle.digest('SHA-256',enc.encode(epoch+'\n'+id));return cachePrefix+Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');}
 async readCache<T>(epoch:string,id:string):Promise<CachedObservation<T>|null>{
  try{
   const name=await this.cacheKey(epoch,id),db=await this.db();
   const entry=await new Promise<{key:CryptoKey;blob:EncryptedObservation}|null>((resolve,reject)=>{const tx=db.transaction('private','readonly'),s=tx.objectStore('private'),e=s.get(epochKey),k=s.get('key'),r=s.get(name);tx.oncomplete=()=>resolve(e.result===epoch&&k.result instanceof CryptoKey&&r.result?{key:k.result,blob:r.result}:null);tx.onabort=tx.onerror=()=>reject(Error('Cache read failed'));});
   if(!entry||!Number.isFinite(entry.blob.expiresAt)||entry.blob.expiresAt<=Date.now())return null;
   const value=JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:entry.blob.iv,additionalData:enc.encode(name)},entry.key,entry.blob.data))) as CachedObservation<T>;
   return value&&Number.isFinite(value.observedAt)&&value.observedAt<=Date.now()&&value.expiresAt===entry.blob.expiresAt&&value.observedAt===entry.blob.observedAt&&value.expiresAt>Date.now()&&value.expiresAt>value.observedAt&&await this.get(epochKey)===epoch?value:null;
  }catch{return null;}
 }
 async writeCache<T>(epoch:string,id:string,value:CachedObservation<T>):Promise<void>{
  try{
   if(!Number.isFinite(value.expiresAt)||!Number.isFinite(value.observedAt)||value.observedAt>Date.now()||value.expiresAt<=Date.now()||value.expiresAt<=value.observedAt)return;
   const bytes=enc.encode(JSON.stringify(value));if(bytes.byteLength>8*1024*1024)return;
   const key=await this.get('key');if(!(key instanceof CryptoKey))return;
   const name=await this.cacheKey(epoch,id),iv=crypto.getRandomValues(new Uint8Array(12)),data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(name)},key,bytes);
   const db=await this.db();await new Promise<void>((resolve,reject)=>{const tx=db.transaction('private','readwrite'),s=tx.objectStore('private'),e=s.get(epochKey),old=s.get(name);
    old.onsuccess=()=>{if(e.result!==epoch||value.expiresAt<=Date.now())return;const previous=old.result as EncryptedObservation|undefined;if(!previous||previous.observedAt<=value.observedAt)s.put({iv,data,expiresAt:value.expiresAt,observedAt:value.observedAt},name);};
    // Avoid scanning the entire encrypted store for every colony/module write.
    if(Date.now()-this.lastPrune>=60000){this.lastPrune=Date.now();const cursor=s.openCursor(IDBKeyRange.bound(cachePrefix,cachePrefix+'\uffff'));cursor.onsuccess=()=>{const c=cursor.result;if(c){if(c.value.expiresAt<=Date.now())c.delete();c.continue();}};}
    tx.oncomplete=()=>resolve();tx.onabort=tx.onerror=()=>reject(Error('Cache write failed'));
   });
  }catch{/* Optional cache failure cannot affect verified sessions or live data. */}
 }
}
