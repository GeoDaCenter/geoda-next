import type {MultivariateMoranData} from './MultivariateMoran.tsx';
import type {StudyData} from './types.ts';
import React from 'react';
import {usePlotText} from './locale.tsx';
import {MultivariateMoran,initialMoranFields,VariableLists} from './MultivariateMoran.tsx';
import {groupOf} from './periods.ts';

type LocalSpatialStatisticsData = MultivariateMoranData &
  StudyData & {
    x: string;
  };

export type LocalSpatialStatisticsTime = {
  groups: TimeGroup[];
  labels: string[];
  index: number;
};

type TimeGroup = {
  fields: string[];
  name: string;
};


const method={diffLocal:'moranDiff',ebLocal:'moranEB'};
export function initialLocalFields(data: LocalSpatialStatisticsData,time: LocalSpatialStatisticsTime,kind: string){
  return method[kind as keyof typeof method]?initialMoranFields(data,time,method[kind as keyof typeof method]):[data.x];
}

export function LocalSpatialStatistics({data,time,kind,fields,onChange}: {
  data: LocalSpatialStatisticsData;
  time: LocalSpatialStatisticsTime;
  kind: string;
  fields: string[];
  onChange: (v: string[]) => void;
}){
  const t=usePlotText();
  if(['gearyLocal','getis','getisStar'].includes(kind))return <VariableLists single {...{data,time,fields,onChange}}/>;
  if(method[kind as keyof typeof method])return <MultivariateMoran {...{data,time,fields,onChange}} kind={method[kind as keyof typeof method]}/>;
  const field=fields[0],group=groupOf(time,field);
  const period=group?.fields.indexOf(field)??time?.index;
  const options=(time?.groups||[]).map((g: TimeGroup)=>[g.fields[0],g.name]);
  for(const f of Object.keys(data.columns))if(!groupOf(time,f))options.push([f,f]);
  return <>
    <label>{t('First Variable (X)')}<select id="lisa27-variable" value={group?.fields[0]||field} onChange={e=>{
      const selected=e.target.value;
      onChange([groupOf(time,selected)?.fields[period]||selected]);
    }}>
      {options.map(([key,label])=><option key={key} value={key}>{label}</option>)}
    </select></label>
    {group&&<label>{t('Time')}<select id="lisa27-period" value={field} onChange={e=>onChange([e.target.value])}>
      {group.fields.map((key: string,i: number)=><option key={key} value={key}>{time.labels[i]}</option>)}
    </select></label>}
  </>;
}
