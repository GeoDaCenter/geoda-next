import type {LegacyRecord} from './types.ts';
import React from 'react';
import {groupOf} from './periods.ts';

type MapPeriodsTime = LegacyRecord & {
  labels: string[];
  index: number;
};

type MapPeriodsOptions = LegacyRecord & {
  secondary: string;
  style: string;
  reference?: string;
  secondReference?: string;
};

type MapPeriodsPeriod = LegacyRecord & {
  group?: LegacyRecord & {fields: string[]; name: string};
  method: string;
  field: string;
  synced: boolean;
  syncKey: string;
  referenceKey: string;
  reference?: string;
};


// A window can pin either side to one period while its partner follows the
// player. A reference column fixes the cut points, independent of that choice.
export function mapPeriods(fields: string[],time: MapPeriodsTime|undefined,options: MapPeriodsOptions,profiles:{title:string}[]=[]){
  return fields.map((source,i)=>{
    const syncKey=i?'syncSecond':'sync',referenceKey=i?'secondReference':'reference';
    const group=groupOf(time,source);
    const synced=Boolean(group&&options[syncKey]);
    const field=synced&&group?group.fields[time!.index]:source;
    const method=i&&options.secondary||options.style;
    const profile=profiles.find(p=>'custom:'+p.title===method);
    const reference=method!=='unique'&&!method?.startsWith('custom:')&&group?.fields.includes(options[referenceKey]??'')?
      options[referenceKey]:undefined;
    const label=group?group.name+' ('+time!.labels[group.fields.indexOf(field)]+')':field;
    return {source,group,syncKey,referenceKey,synced,field,method,reference,profile,label};
  });
}

export function MapPeriod({period,time,index,select,change}: {
  period: MapPeriodsPeriod;
  time?:MapPeriodsTime;
  index: number;
  select: (name: string) => void;
  change: (key: string, value: string | boolean | undefined) => void;
}){
  const {group,field,synced,syncKey,referenceKey,method,reference}=period;
  if(!group)return null;
  const years=group.fields.map((f: string,i: number)=><option key={f} value={f}>{time!.labels[i]}</option>);
  return <div className="map-period" data-period-control={index}>
    <label>{group.name}
      <select aria-label={'Map period '+(index+1)} value={field} onChange={e=>select(e.target.value)}>{years}</select>
    </label>
    <label><input type="checkbox" checked={synced} onChange={e=>{
      if(!e.target.checked)select(field);
      change(syncKey,e.target.checked);
    }}/> Sync with Time Player</label>
    {method==='unique'?<small>Categories from this period</small>:method.startsWith('custom:')?<small>Fixed custom breaks</small>:
      <label>Classification breaks
        <select aria-label={'Breaks for map '+(index+1)} value={reference||''} onChange={e=>change(referenceKey,e.target.value)}>
          <option value="">Recalculate each period</option>
          {group.fields.map((f: string,i: number)=><option key={f} value={f}>Fixed at {time!.labels[i]}</option>)}
        </select>
      </label>}
  </div>;
}
