import React from 'react';
import {groupOf} from './time20.mjs';
import {operands,allTimes} from './table32.mjs';

export function TimeOperands32({time,settings,change}){
  if(!time?.groups?.length)return null;
  const labels=settings.mode==='rates'?['Event','Base']:['Left','Right'];
  const keys=operands(settings);
  return <>
    {keys.map((key,i)=>{
      const group=groupOf(time,settings[key]);
      if(!group)return null;
      return <label key={key}>{keys.length===1?'Time':labels[i]+' Time'} · {group.name}
        <select id={'calc-time-'+key} value={settings[key+'All']?'all':settings[key]} onChange={e=>{
          const all=e.target.value==='all';
          change({[key+'All']:all,[key]:all?settings[key]:e.target.value});
        }}>
          {group.fields.map((field,j)=><option key={field} value={field}>{time.labels[j]}</option>)}
          <option value="all">All Times</option>
        </select>
      </label>;
    })}
    {allTimes(settings)&&<small className="tool-wide" data-calc-times="">
      Result · All Times ({time.labels.join(', ')}). Each period becomes a field in one new time group.
      Fixed inputs stay the same for every period.
    </small>}
  </>;
}
