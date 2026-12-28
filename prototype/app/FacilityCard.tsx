import type {ReactNode,FormEventHandler} from 'react';
export function FacilityCard({title,actions,children,footer,onChangeCapture,compact=false}:{title:string;actions?:ReactNode;children:ReactNode;footer?:ReactNode;onChangeCapture?:FormEventHandler<HTMLDivElement>;compact?:boolean}){
 return <div className={'material-block facility-picker'+(compact?' reprocessing-picker':'')}><div className="material-block-head"><h3>{title}</h3>{actions}</div><div className="facility-fields" onChangeCapture={onChangeCapture}>{children}</div>{footer}</div>;
}
