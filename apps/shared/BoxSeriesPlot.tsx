import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord, StudyData, SelectSlots, RunModel} from './types.ts';
import React,{useState,useEffect,useMemo} from 'react';
import {plotNumber} from './plot-number.ts';
import {usePlotText} from './locale.tsx';
import {Plot,timeBoxInset} from './Explore.tsx';

export type PeriodGroup = {fields: string[]; name: string};
export type BoxSummary = {
  min: number;
  max: number;
  mean: number;
  median: number;
  sd: number;
  q1: number;
  q3: number;
  iqr: number;
  n: number;
  missing: number;
};
type Outliers = {lower: number; upper: number; lowerSlots: number[]; upperSlots: number[]};
export type BoxDistribution = {summary: BoxSummary; box15: Outliers; box30: Outliers};
type BoxSeriesSettings = {
  indices: number[];
  background: string;
  hinge: number;
  digits: number;
  axisDigits: number;
  axisFixed: boolean;
  displayFixed: boolean;
  showStats: boolean;
  axes: boolean;
  markColor: string;
  fixed: boolean;
  boxAxis?: ReturnType<typeof import('./plot-number.ts').plotScale>;
};
type BoxSeries = {key: string; series?: (BoxDistribution | null)[]; error?: string};

export function useBoxSeries(fields: string[] | null, queue: React.RefObject<Promise<void>>, submit: React.RefObject<RunModel>){
  // Advancing time or changing hinges can reuse both fences from each Rust result.
  const [response,save]=useState<BoxSeries>();
  const key=JSON.stringify(fields);
  useEffect(()=>{
    if(!fields)return;
    let obsolete=false;
    queue.current=queue.current.then(async()=>{
      const series=[];
      for(const field of fields){
        if(obsolete)return;
        try{
          series.push(field?await submit.current({model:'distribution',options:{method:'box',field}}) as BoxDistribution:null);
        }catch(e){
          if(!obsolete)save({key,error:field+' · '+errorMessage(e)});
          return;
        }
      }
      if(!obsolete)save({key,series});
    });
    return ()=>{obsolete=true;};
  },[key]);
  return response?.key===key?response:null;
}

export function BoxSeriesPlot({fields,labels,groupName,settings,response,exportPlot,data,selected,onSelect,onPreview,onCancel,onStatistics}: {
  fields: string[];
  labels: string[];
  groupName?: string;
  settings: BoxSeriesSettings;
  response: BoxSeries | null;
  exportPlot: React.ComponentProps<typeof Plot>['exportPlot'];
  data: StudyData;
  selected: number[];
  onSelect: SelectSlots;
  onPreview: SelectSlots;
  onCancel: () => void;
  onStatistics?: (statistics: LegacyRecord | null) => void;
}){
  const t=usePlotText();
  const {background,hinge,digits,axisDigits,axisFixed,displayFixed,showStats,axes,markColor,fixed,indices}=settings;
  const series=response?.series;
  const comparison=groupName===undefined;
  const displayed=JSON.stringify([indices,labels]);
  const options=useMemo(()=>{
    if(!series)return null;
    const boxes=series.map((r)=>r&&({...r.summary,...(hinge===1.5?r.box15:r.box30)}));
    const visible=indices.map(i=>boxes[i]!);
    const axisLabels=indices.map(i=>labels[i]);
    return {kind:comparison?'multibox':'timebox',boxAxis:settings.boxAxis,t,fixed,showStats,paper:background,axisFixed,contextMenu:true,columns:data.columns,names:indices.map(i=>fields[i]),
      boxes:visible,labels:axisLabels,axisLabels,axisDigits,axes,markColor,
      limits:(fixed?boxes.filter(b=>b!==null):visible).flatMap((b)=>[b.min,b.lower,b.max,b.upper])};
  },[settings.boxAxis,displayed,comparison,series,data.columns,hinge,fixed,background,axisDigits,axisFixed,t,axes,markColor,showStats]);
  useEffect(()=>{
    if(options)onStatistics?.({kind:options.kind,names:options.names,labels:options.labels,hinge,
      values:options.boxes.map((b)=>[b.median,b.iqr,b.lowerSlots.length,b.upperSlots.length])});
  },[options,onStatistics,hinge]);
  if(!options)return <div className="xp-empty" role={response?.error?'alert':'status'}>
    {response?.error||t(comparison?'Calculating…':'Loading time periods…')}
  </div>;
  const values=(title: string,field: keyof BoxSummary)=> <tr data-time-stat={field}><th>{t(title)}</th>{options.boxes.map((b,i: number)=>
    <td key={i}>{field==='n'||field==='missing'?b[field]:plotNumber(b[field],digits,displayFixed)}</td>)}</tr>;
  const content=<>
    <Plot {...{options,data,selected,onSelect,onPreview,onCancel,exportPlot}} probe={!!onStatistics}/>
    {showStats&&<div className="d19-data d19-time">
      <table aria-label={t(comparison?'Box Plot':'Box plots over time')}>
        <colgroup><col style={{width:timeBoxInset}}/>{options.names.map(name=><col key={name}/>)}</colgroup>
        <tbody>
          {comparison&&<tr><th>{t('Variable')}</th>{options.labels.map((label,i)=><th key={i} scope="col" title={label}>{label}</th>)}</tr>}
          {values('Min','min')}{values('Max','max')}{values('Q1','q1')}{values('Median','median')}
          {values('Q3','q3')}{values('IQR','iqr')}{values('Mean','mean')}{values('SD','sd')}
          {comparison&&<>{values('# Obs.','n')}{values('missing','missing')}</>}
          {['lower','upper'].map(side=><tr key={side}>
            <th>{t(side==='lower'?'Lower outliers':'Upper outliers')}</th>
            {options.boxes.map((b,i: number)=>{
              const slots=b[side==='lower'?'lowerSlots':'upperSlots'];
              return <td key={i}><button type="button" data-period={comparison?undefined:indices[i]} data-field-name={options.names[i]} data-outliers={side}
                aria-label={options.labels[i]+' · '+t(side==='lower'?'Lower outliers':'Upper outliers')+' · '+slots.length}
                disabled={!slots.length} onClick={e=>onSelect(slots,e.shiftKey?'add':'replace')}>{slots.length}</button></td>;
            })}
          </tr>)}
        </tbody>
      </table>
    </div>}
  </>;
  return <>
    {comparison?<div className="box-scroll"><div style={{minWidth:timeBoxInset+31+indices.length*108}}>
      {content}
    </div></div>:content}
    <div className="xp-foot"><span>{t('Linked selection')}</span>
      {comparison?options.names.length+' '+t('Variables'):groupName+' · '+options.labels.join(' / ')}
      <button disabled={!selected.length} onClick={()=>onSelect([],'replace')}>{t('Clear')}</button>
    </div>
  </>;
}