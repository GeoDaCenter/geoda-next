import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord, StudyData, SelectSlots} from './types.ts';
import React,{useState,useEffect,useMemo} from 'react';
import {plotNumber} from './plot-number.mjs';
import {usePlotText} from './locale.tsx';
import {Plot,timeBoxInset} from './Explore.tsx';

export function useBoxSeries(group: LegacyRecord,queue: LegacyRecord,submit: LegacyRecord){
  // Reuse one set of Rust summaries when advancing time or changing hinges.
  const [response,save]=useState<{key:string; series?:LegacyRecord[]; error?:string}>();
  const key=JSON.stringify(group?.fields);
  useEffect(()=>{
    if(!group)return;
    let obsolete=false;
    queue.current=queue.current.then(async()=>{
      const series=[];
      try{
        for(const field of group.fields){
          if(obsolete)return;
          series.push(field?await submit.current({model:'distribution',options:{method:'box',field}}):null);
        }
        if(!obsolete)save({key,series});
      }catch(e){if(!obsolete)save({key,error:errorMessage(e)});}
    });
    return ()=>{obsolete=true;};
  },[key]);
  return response?.key===key?response:null;
}

export function TimeBox20({group,time,settings,response,exportPlot,data,selected,onSelect,onPreview,onCancel,onStatistics}: {
  group: LegacyRecord;
  time: LegacyRecord;
  settings: LegacyRecord;
  response: LegacyRecord | null;
  exportPlot: LegacyRecord;
  data: StudyData;
  selected: number[];
  onSelect: SelectSlots;
  onPreview: SelectSlots;
  onCancel: () => void;
  onStatistics?: (statistics: LegacyRecord | null) => void;
}){
  const t=usePlotText();
  const {background,hinge,digits,axisDigits,axisFixed,displayFixed,showStats,axes,markColor,fixed,periods}=settings;
  const series=response?.series;
  const labels=JSON.stringify(time.labels),displayed=periods.join();
  const options=useMemo(()=>{
    if(!series)return null;
    const boxes=series.map((r: LegacyRecord)=>r&&({...r.summary,...(hinge===1.5?r.box15:r.box30)}));
    return {kind:'timebox',boxAxis:settings.boxAxis,t,fixed,showStats,paper:background,axisFixed,contextMenu:true,columns:data.columns,names:periods.map((i: number)=>group.fields[i]),
      boxes:periods.map((i: number)=>boxes[i]),labels:periods.map((i: number)=>time.labels[i]),axisDigits,axes,markColor,
      limits:(fixed?boxes.filter(Boolean):periods.map((i: number)=>boxes[i])).flatMap((b: LegacyRecord)=>[b.min,b.lower,b.max,b.upper])};
  },[settings.boxAxis,displayed,labels,series,data.columns,hinge,fixed,background,axisDigits,axisFixed,t,axes,markColor,showStats]);
  useEffect(()=>{
    if(options)onStatistics?.({kind:'timebox',names:options.names,labels:options.labels,hinge,
      values:options.boxes.map((b: LegacyRecord)=>[b.median,b.iqr,b.lowerSlots.length,b.upperSlots.length])});
  },[options,onStatistics,hinge]);
  if(!options)return <div className="xp-empty" role={response?.error?'alert':'status'}>
    {response?.error||t('Loading time periods…')}
  </div>;
  const values=(title: string,field: string)=> <tr data-time-stat={field}><th>{t(title)}</th>{options.boxes.map((b: LegacyRecord,i: number)=>
    <td key={i}>{plotNumber(b[field],digits,displayFixed)}</td>)}</tr>;
  return <>
    <Plot {...{options,data,selected,onSelect,onPreview,onCancel,exportPlot}} probe={!!onStatistics}/>
    {showStats&&<div className="d19-data d19-time">
      <table aria-label={t('Box plots over time')}>
        <colgroup><col style={{width:timeBoxInset}}/>{options.labels.map((label: string)=><col key={label}/>)}</colgroup>
        <tbody>
          {values('Min','min')}{values('Max','max')}{values('Q1','q1')}{values('Median','median')}
          {values('Q3','q3')}{values('IQR','iqr')}{values('Mean','mean')}{values('SD','sd')}
          {['lower','upper'].map(side=><tr key={side}>
            <th>{t(side==='lower'?'Lower outliers':'Upper outliers')}</th>
            {options.boxes.map((b: LegacyRecord,i: number)=>{
              const slots=b[side+'Slots'];
              return <td key={i}><button type="button" data-period={periods[i]} data-outliers={side}
                disabled={!slots.length} onClick={e=>onSelect(slots,e.shiftKey?'add':'replace')}>{slots.length}</button></td>;
            })}
          </tr>)}
        </tbody>
      </table>
    </div>}
    <div className="xp-foot"><span>{t('Linked selection')}</span>
      {group.name} · {options.labels.join(' / ')}
      <button disabled={!selected.length} onClick={()=>onSelect([],'replace')}>{t('Clear')}</button>
    </div>
  </>;
}