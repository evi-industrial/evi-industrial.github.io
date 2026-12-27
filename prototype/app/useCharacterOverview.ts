import {useEffect,useRef,useState} from 'react';
import {characterData,cacheContext,readDisplaySnapshot,writeDisplaySnapshot,retainedCharacterMs} from './useEsi.ts';
import {locationScope,shipScope,walletScope,implantScope} from '../esi-character.ts';
import type {CharacterOverview} from '../esi-character.ts';
import type {CharacterClaims} from '../sso.ts';
type Result={data:CharacterOverview;errors:string[];observedAt:number};
export function useCharacterOverview(characters:readonly CharacterClaims[],enabled:boolean,names:ReadonlyMap<number,string>,globalRefresh=0){
 const key=characters.map(c=>c.id+':'+c.scopes.join(',')).sort().join('|');
 const [state,setState]=useState<{key:string;results:Record<string,Result>}>({key:'',results:{}});
 const [version,refresh]=useState(0);const previous=useRef('0:0');
 useEffect(()=>{if(!enabled)return;const ctrl=new AbortController();
 const load=async()=>{const rev=version+':'+globalRefresh,explicit=rev!==previous.current;previous.current=rev;const epoch=await cacheContext(key);if(ctrl.signal.aborted)return;const cached=await Promise.all(characters.map(async c=>[c.id,await readDisplaySnapshot<Result>(epoch,'overview:'+c.id)] as const));if(ctrl.signal.aborted)return;const available=Object.fromEntries(cached.flatMap(([id,r])=>r&&r.value.observedAt===r.observedAt?[[id,r.value] as const]:[]));setState(old=>({key,results:{...(old.key===key?old.results:{}),...available}}));const requested=characters.filter(c=>explicit||!available[c.id]||Date.now()-available[c.id].observedAt>=retainedCharacterMs);let cursor=0;const worker=async()=>{while(!ctrl.signal.aborted&&cursor<requested.length){const c=requested[cursor++],data:CharacterOverview={},errors:string[]=[];const read=async<K extends keyof CharacterOverview>(kind:K,fn:()=>Promise<NonNullable<CharacterOverview[K]>>)=>{if(ctrl.signal.aborted)return;try{data[kind]=await fn();}catch{errors.push(kind);}};await read('identity',()=>characterData.identity(c.id,ctrl.signal));if(c.scopes.includes(locationScope))await read('location',()=>characterData.location(c.id,ctrl.signal));if(c.scopes.includes(shipScope)){await read('ship',()=>characterData.ship(c.id,ctrl.signal));if(data.ship!==undefined&&!names.has(data.ship)&&!ctrl.signal.aborted){const name=await characterData.typeName(data.ship,ctrl.signal);if(name)data.shipName=name;}}if(c.scopes.includes(walletScope))await read('wallet',()=>characterData.wallet(c.id,ctrl.signal));if(c.scopes.includes(implantScope))await read('implants',()=>characterData.implants(c.id,ctrl.signal));if(!ctrl.signal.aborted){const result={data:{...data},errors:[...errors],observedAt:Date.now()};setState(old=>({key,results:{...(old.key===key?old.results:{}),[c.id]:result}}));if(!errors.length)await writeDisplaySnapshot(epoch,'overview:'+c.id,result,result.observedAt);}}};await Promise.all(Array.from({length:Math.min(3,requested.length)},worker));};
 setState(old=>old.key===key?old:{key,results:{}});void load();return()=>{ctrl.abort();};
 },[enabled,key,version,names,globalRefresh]);
 return {results:state.key===key?state.results:{},refresh:()=>refresh(x=>x+1)};
}
