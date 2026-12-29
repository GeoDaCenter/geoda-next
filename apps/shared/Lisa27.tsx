import type {LegacyRecord, StudyData} from './types.ts';
import React from 'react';
import {usePlotText} from './locale.tsx';
import {Moran24,initial24,VariableLists} from './Moran24.tsx';
import {groupOf} from './time20.mjs';

const method={diffLocal:'moranDiff',ebLocal:'moranEB'};
export function initial27(data: StudyData,time: LegacyRecord,kind: string){
  return method[kind as keyof typeof method]?initial24(data,time,method[kind as keyof typeof method]):[data.x];
}

export function Lisa27({data,time,kind,fields,onChange}: {
  data: StudyData;
  time: LegacyRecord;
  kind: string;
  fields: string[];
  onChange: (v: string[]) => void;
}){
  const t=usePlotText();
  if(['gearyLocal','getis','getisStar'].includes(kind))return <VariableLists single {...{data,time,fields,onChange}}/>;
  if(method[kind as keyof typeof method])return <Moran24 {...{data,time,fields,onChange}} kind={method[kind as keyof typeof method]}/>;
  const field=fields[0],group=groupOf(time,field);
  const period=group?.fields.indexOf(field)??time?.index;
  const options=(time?.groups||[]).map((g: LegacyRecord)=>[g.fields[0],g.name]);
  for(const f of Object.keys(data.columns))if(!groupOf(time,f))options.push([f,f]);
  return <>
    <label>{t('First Variable (X)')}<select id="lisa27-variable" value={group?.fields[0]||field} onChange={e=>{
      const selected=e.target.value;
      onChange([groupOf(time,selected)?.fields[period]||selected]);
    }}>
      {options.map(([key,label]: [string, string])=><option key={key} value={key}>{label}</option>)}
    </select></label>
    {group&&<label>{t('Time')}<select id="lisa27-period" value={field} onChange={e=>onChange([e.target.value])}>
      {group.fields.map((key: string,i: number)=><option key={key} value={key}>{time.labels[i]}</option>)}
    </select></label>}
  </>;
}
