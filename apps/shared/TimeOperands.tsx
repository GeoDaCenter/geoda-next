import type {LegacyRecord} from './types.ts';
import React from 'react';
import {groupOf} from './periods.ts';
import {operands,allTimes} from './series-preview.ts';

import {usePlotText} from './locale.tsx';

type TimeOperandsTime = LegacyRecord & {
  groups: {name: string}[];
  labels: string[];
};

type TimeOperandsSettings = LegacyRecord & {
  mode: string;
};

export function TimeOperands32({time,settings,change,resultGroup}: {
  time: TimeOperandsTime;
  settings: TimeOperandsSettings;
  change: (value: LegacyRecord) => void;
  resultGroup?: LegacyRecord;
}){
  const t=usePlotText();
  if(!time?.groups?.length)return null;
  const labels=settings.mode==='rates'?['Event','Base']:['Left','Right'];
  const keys=operands(settings);
  return <>
    {keys.map((key,i)=>{
      const group=groupOf(time,settings[key]);
      if(!group)return null;
      return <label key={key}>{t(keys.length===1?'Time':labels[i]+' Time')} · {group.name}
        <select id={'calc-time-'+key} value={settings[key+'All']?'all':settings[key] as string} onChange={e=>{
          const all=e.target.value==='all';
          change({[key+'All']:all,[key]:all?settings[key]:e.target.value});
        }}>
          {group.fields.map((field: string,j: number)=><option key={j} value={field} disabled={!field}>{time.labels[j]}</option>)}
          <option value="all">{t('All Times')}</option>
        </select>
      </label>;
    })}
    {allTimes(settings)&&<small className="tool-wide" data-calc-times="">
      {t('Result · All Times')} ({time.labels.join(', ')}) · {t(resultGroup?'Existing columns are matched by period. Fixed inputs stay the same.':'Each period becomes a field in one new time group. Fixed inputs stay the same for every period.')}
    </small>}
  </>;
}
