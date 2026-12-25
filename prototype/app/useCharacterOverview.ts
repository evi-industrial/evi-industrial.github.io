import {useEffect,useState} from 'react';
import {characterData} from './useEsi.ts';
import {locationScope,shipScope,walletScope,implantScope} from '../esi-character.ts';
import type {CharacterOverview} from '../esi-character.ts';
import type {CharacterClaims} from '../sso.ts';
type Result={data:CharacterOverview;errors:string[];observedAt:number};
export function useCharacterOverview(characters:readonly CharacterClaims[],enabled:boolean,names:ReadonlyMap<number,string>){
 const key=characters.map(c=>c.id+':'+c.scopes.join(',')).sort().join('|');
 const [state,setState]=useState<{key:string;results:Record<string,Result>}>({key:'',results:{}});
 const [version,refresh]=useState(0);
 useEffect(()=>{if(!enabled)return;const ctrl=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined;
 const load=async()=>{let cursor=0;const worker=async()=>{while(!ctrl.signal.aborted&&cursor<characters.length){const c=characters[cursor++],data:CharacterOverview={},errors:string[]=[];const read=async<K extends keyof CharacterOverview>(kind:K,fn:()=>Promise<NonNullable<CharacterOverview[K]>>)=>{if(ctrl.signal.aborted)return;try{data[kind]=await fn();}catch{errors.push(kind);}};await read('identity',()=>characterData.identity(c.id,ctrl.signal));if(c.scopes.includes(locationScope))await read('location',()=>characterData.location(c.id,ctrl.signal));if(c.scopes.includes(shipScope)){await read('ship',()=>characterData.ship(c.id,ctrl.signal));if(data.ship!==undefined&&!names.has(data.ship)&&!ctrl.signal.aborted){const name=await characterData.typeName(data.ship,ctrl.signal);if(name)data.shipName=name;}}if(c.scopes.includes(walletScope))await read('wallet',()=>characterData.wallet(c.id,ctrl.signal));if(c.scopes.includes(implantScope))await read('implants',()=>characterData.implants(c.id,ctrl.signal));if(!ctrl.signal.aborted)setState(old=>({key,results:{...(old.key===key?old.results:{}),[c.id]:{data:{...data},errors:[...errors],observedAt:Date.now()}}}));}};await Promise.all(Array.from({length:Math.min(3,characters.length)},worker));if(!ctrl.signal.aborted)timer=setTimeout(load,300000);};
 setState(old=>old.key===key?old:{key,results:{}});void load();return()=>{ctrl.abort();if(timer!==undefined)clearTimeout(timer);};
 },[enabled,key,version,names]);
 return {results:state.key===key?state.results:{},refresh:()=>refresh(x=>x+1)};
}
