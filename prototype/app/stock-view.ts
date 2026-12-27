import type {Inventory,Requirement} from '../engine.ts';
export function stockRows(inventory:Inventory,active:readonly {rows:readonly Requirement[]}[],names:ReadonlyMap<number,string>){
 if(inventory.status==='unknown')return null;
 const reservations=new Map<number,number>();let complete=inventory.status==='confirmed';
 for(const p of inventory.status==='confirmed'?active:[])for(const r of p.rows){if(r.available===null){complete=false;continue;}const q=(reservations.get(r.id)??0)+r.available;if(!Number.isSafeInteger(q)||q<0)throw Error('Invalid reserved quantity');reservations.set(r.id,q);}
 return Object.entries(inventory.quantities).flatMap(([key,quantity])=>{const id=Number(key);if(!Number.isSafeInteger(id)||id<1||!Number.isSafeInteger(quantity)||quantity<0)throw Error('Invalid stock');if(!quantity)return [];const reserved=reservations.get(id)??0;if(reserved>quantity)throw Error('Reservations exceed stock');return [{id,name:names.get(id)??null,quantity,reserved:complete?reserved:null,free:complete?quantity-reserved:null}];}).sort((a,b)=>(a.name??String(a.id)).localeCompare(b.name??String(b.id)));
}
