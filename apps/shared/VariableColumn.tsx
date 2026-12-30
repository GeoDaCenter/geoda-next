import React,{useState} from 'react';
import {usePlotText} from './locale.tsx';
import {groupOf,availablePeriods} from './periods.ts';

export type VariableColumnTime = {
  groups: VariableColumnGroupItem[];
  labels: string[];
  index: number;
};

type VariableColumnGroupItem = {
  fields: string[];
  name: string;
};


// Each list has its own clock. Keep it even when a static field is selected.
export function VariableColumn({roleIndex,index,label,fields,columns,time,onChange,single,variableId,periodId}: {
  roleIndex?: number;
  index: number;
  label: string;
  fields: string[];
  columns: string[];
  time?: VariableColumnTime;
  onChange?: (value: string[]) => void;
  single?: boolean;
  variableId?: string;
  periodId?: string;
}){
  const t=usePlotText();
  const field=fields[index],group=groupOf(time,field);
  const [clock,setClock]=useState(time?.index??0);
  const at=group?group.fields.indexOf(field):clock;
  const set=(next: string)=>onChange?.(fields.map((f: string,i: number)=>i===index?next:f));
  const list=React.useRef<HTMLSelectElement>(null);
  React.useLayoutEffect(()=>{
    const node=list.current,option=node?.selectedOptions[0];
    if(!option)return;
    if(option.offsetTop<node.scrollTop||option.offsetTop+option.offsetHeight>node.scrollTop+node.clientHeight)
      node.scrollTop=option.offsetTop-node.clientHeight/2;
  },[field]);
  return <div className="rate-choice">
    <label>{t(label)}
      <select data-variable={roleIndex} ref={list} size={12} id={variableId??(single?'lisa27-variable':'moran24-variable-'+index)} value={group?.fields.find(Boolean)??field}
        onChange={e=>{
          const key=e.target.value;
          setClock(at);set(groupOf(time,key)?.fields[at]||key);
        }}>
        {columns.map((key: string)=><option key={key}>{key}</option>)}
        {time?.groups?.map((g: VariableColumnGroupItem)=>{
          const first=availablePeriods(g)[0];
          return first!=null&&<option key={g.name} value={g.fields[first]}>{g.name} ({time.labels[g.fields[at]?at:first]})</option>;
        })}
      </select>
    </label>
    {!!time?.groups?.length&&<label>{t('Time')}
      <select id={periodId??(single?'lisa27-period':'moran24-period-'+index)} aria-label={t(label)+' · '+t('Time')} value={at}
        onChange={e=>{
          const period=Number(e.target.value);
          if(group&&!group.fields[period])return;
          setClock(period);if(group)set(group.fields[period]);
        }}>
        {time.labels.map((name: string,j: number)=><option key={j} value={j} disabled={!!group&&!group.fields[j]}>
          {group&&!group.fields[j]?name+' · '+t('<placeholder>'):name}
        </option>)}
      </select>
    </label>}
  </div>;
}
