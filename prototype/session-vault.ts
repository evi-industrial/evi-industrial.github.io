import type {Session} from './sso.ts';
export type Vault={read:()=>Promise<Session[]>;write:(sessions:Session[])=>Promise<void>};
export const vaultName='eim-account-vault-v1';
const enc=new TextEncoder(),dec=new TextDecoder();
export function validateSessions(raw:unknown):Session[]{
 if(!Array.isArray(raw)||raw.length>200)throw Error('Invalid session vault');
 const seen=new Set<string>();
 return raw.map(s=>{if(!s||typeof s!=='object'||typeof s.id!=='string'||!/^[1-9]\d*$/.test(s.id)||!Number.isSafeInteger(Number(s.id))||seen.has(s.id)||typeof s.name!=='string'||!Array.isArray(s.scopes)||s.scopes.some((x:unknown)=>typeof x!=='string')||!Number.isFinite(s.expires)||typeof s.access!=='string'||!s.access||typeof s.refresh!=='string'||!s.refresh)throw Error('Invalid session vault');seen.add(s.id);return {id:s.id,name:s.name,scopes:[...s.scopes],expires:s.expires,access:s.access,refresh:s.refresh};});
}
// Isolated from the production legacy database. No implicit token migration or plain-text fallback.
// Calls must be serialized through the account manager's browser-wide lock.
export class EncryptedVault implements Vault{
 private dbPromise:Promise<IDBDatabase>|undefined;
 private db(){return this.dbPromise??=new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open(vaultName,1);r.onupgradeneeded=()=>r.result.createObjectStore('private');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(Error('Vault unavailable'));r.onblocked=()=>reject(Error('Vault blocked'));});}
 private async get(key:string){const db=await this.db();return new Promise<unknown>((resolve,reject)=>{const tx=db.transaction('private','readonly'),r=tx.objectStore('private').get(key);tx.oncomplete=()=>resolve(r.result);tx.onabort=tx.onerror=()=>reject(Error('Vault read failed'));});}
 async read(){const key=await this.get('key'),blob=await this.get('accounts') as {iv:Uint8Array<ArrayBuffer>;data:ArrayBuffer}|undefined;
  if(key===undefined&&blob===undefined)return [];
  if(!(key instanceof CryptoKey)||!blob)throw Error('Incomplete vault; preserved');
  return validateSessions(JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:blob.iv},key,blob.data))));
 }
 async write(sessions:Session[]){const existing=await this.get('key');if(existing!==undefined&&!(existing instanceof CryptoKey))throw Error('Invalid vault key');const key=existing??await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  const iv=crypto.getRandomValues(new Uint8Array(12)),data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key as CryptoKey,enc.encode(JSON.stringify(validateSessions(sessions))));
  const db=await this.db();await new Promise<void>((resolve,reject)=>{const tx=db.transaction('private','readwrite'),s=tx.objectStore('private');s.put(key,'key');s.put({iv,data},'accounts');tx.oncomplete=()=>resolve();tx.onabort=tx.onerror=()=>reject(Error('Vault write failed'));});
 }
}
