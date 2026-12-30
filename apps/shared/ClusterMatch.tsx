import type {ClusterId} from './partition-matching.ts';
import type {StudyGeometry} from './types.ts';
import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord, StudyData, SelectSlots, RunModel, RecordView} from './types.ts';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {usePlotText} from './locale.tsx';
import {AnalysisFrame} from './WindowFrame.tsx';
import {RegionFields,regionStyle,weightsChoices,cearaFields,cearaExample} from './SpatialClustering.tsx';
import {clusterPages} from './ClusterPages.tsx';
import {Regions} from './Advanced.tsx';
import {clusterSwatch} from './clusterViews.ts';
import {expandedColumns,periodLabel} from './periods.ts';
import {indicatorIds,column,indicators,indicatorSpec} from './indicatorViews.ts';
import {autoRestore} from './view-state.ts';
import {matchPartitions} from './partition-matching.ts';
import {SavePartitionMatch} from './PartitionComparison.tsx';

type ClusterMatchData = StudyData & {
  geometry: StudyGeometry[];
};

type ClusterMatchView = {
  options: {
    originIds: (string | number)[];
    originIndicator: string;
    targetIndicator: string;
    k: number;
    background?: string;
    shape?: string;
    weights: string;
  };
  fields: string[];
  kind: string;
};

type ClusterMatchResult = {
  origin: {ids: ClusterId[]; sizes: number[]; values: number[]};
  target: {ids: ClusterId[]; values: number[]};
  comparison: {ari: number; nid: number; counts: number[][]};
};


const kind='match22';
const mode=(e: Pick<MouseEvent, 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>)=>e.shiftKey?'add':e.metaKey||e.ctrlKey?'toggle':'replace';
const color=(i: number)=>i===0?'#ffffff':clusterSwatch(i-1);
const css=regionStyle+`
.region21 .match-grid{display:grid;grid-template-columns:minmax(110px,22%) minmax(0,1fr);gap:12px;align-items:start}
.region21 .match-grid svg{max-height:calc(100vh - 200px);margin:0}
.region21 .match-legend{display:grid;gap:2px;max-height:60vh;overflow:auto}
.region21 .match-legend button{display:flex;align-items:center;text-align:left;gap:5px;padding:4px}
.region21 .match-legend i{width:12px;height:12px;border:1px solid #8596a9}
.region21 .match-choices{max-height:180px;overflow:auto;padding:0 6px}
.region21 .match-choices label{margin:3px 0}`;

export function ClusterMatch({time,data,view,initialFit,record,epoch,onClose,run,selected,onSelect,onPreview,onCancel}: {
  time: LegacyRecord;
  data: ClusterMatchData;
  view: ClusterMatchView;
  initialFit?: LegacyRecord;
  record: RecordView;
  epoch: number|string;
  onClose: () => void;
  run: RunModel;
  selected: number[];
  onSelect: SelectSlots;
  onPreview: SelectSlots;
  onCancel: () => void;
}){
  const t=usePlotText(),report=useRef<HTMLElement>(null),demo=cearaExample(data);
  const labelFor=(f: string)=>periodLabel(time,f);
  const cols=expandedColumns(Object.keys(data.columns),time),saved=view?.kind===kind?view:null;
  const table=useMemo(()=>Object.fromEntries(cols.flatMap((name: string)=>{
    const ids=indicatorIds(data.columns[name]);
    return ids?[[name,ids]]:[];
  })),[data.columns,time]);
  const [o,set]=useState<ClusterMatchView["options"]>(()=>saved?.options??{originIndicator:demo?'skater':'',targetIndicator:demo?'kmeans':'',
    k:demo?12:Math.min(3,data.keys.length),weights:'queen',originIds:demo?[2]:[]});
  const [fields,choose]=useState(()=>saved?.fields??(demo?cearaFields:[]));
  const [r,show]=useState<ClusterMatchResult | null>(null),[busy,wait]=useState(false),[error,fail]=useState('');
  const {originIndicator:a,targetIndicator:b,originIds}=o;
  const pair=column(a)&&column(b),inputs=pair?[]:fields;
  const ids=r?.origin.ids??(column(a)?table[column(a)]??[]:a?Array.from({length:Math.min(64,o.k)},(_,i)=>i+1):[]);
  const checked=ids.flatMap((id: ClusterId,i: number)=>originIds.includes(id)?[i]:[]);
  const title=(v: string)=>column(v)?labelFor(column(v)):t(indicators[v as keyof typeof indicators]);
  const match=r&&checked.length?matchPartitions(r,checked):null;
  const update=(p: LegacyRecord)=>set((prev)=>({...prev,...p}));
  const clear=()=>{if(r)record(null,null);show(null);fail('')};
  function change(p: LegacyRecord){clear();update(p)}
  async function compute(e?: React.FormEvent){
    e?.preventDefault();
    if(busy)return;
    clear();wait(true);
    try{show(await run(indicatorSpec({kind,fields:inputs,options:o})) as ClusterMatchResult)}
    catch(err){fail(errorMessage(err))}finally{wait(false)}
  }
  useEffect(()=>{
    if(!saved)return;
    if(initialFit)show(initialFit as ClusterMatchResult);
    else if(autoRestore(saved,data))compute();
    else fail(t('Review settings and run again.'));
  },[]);
  useEffect(()=>{
    if(!r)return;
    if(!match){record(null,null);return}
    const {sizes,masked,unmatched,values}=match;
    record(inputs,o,{...(time?{indicatorLabels:[a,b].map(title),inputLabels:inputs.map(labelFor)}:{}),
      counts:sizes,targetIds:r.target.ids,originIds:r.origin.ids,unmatched,matched:data.keys.length-unmatched,
      ari:r.comparison.ari,nid:r.comparison.nid,overlap:r.comparison.counts,
      ...(data.keys.length<=1000?{members:{keys:data.keys,labels:masked,targetIds:values}}:{})});
  },[r,o,time]);
  const chooseIndicator=(origin: boolean)=>{
    const key=origin?'originIndicator':'targetIndicator';
    return <label>{t(origin?'Select Origin Cluster Indicator':'Select Target Cluster Indicator')}
      <select data-regional-setting={origin?'origin':'target'} value={o[key]} onChange={e=>{
        const value=e.target.value;
        change(origin?{[key]:value,originIds:[],targetIndicator:value===b?'':b}:{[key]:value});
      }}>
        <option value="">{t('Choose an indicator')}</option>
        {Object.keys(table).map(name=><option key={name} value={'field:'+name} disabled={!origin&&a==='field:'+name}>{labelFor(name)}</option>)}
        <optgroup label={t('Compute from variables')}>{Object.entries<string>(indicators).map(([v,name])=>
          <option key={v} value={v} disabled={!origin&&a===v}>{t(name)}</option>)}</optgroup>
      </select>
    </label>;
  };
  const legend=r&&match?[...r.target.ids.map((id: ClusterId,i: number)=>({label:String(id),count:match.sizes[i],color:color(i+1)})),
    ...(match.unmatched?[{label:t('Unmatched'),count:match.unmatched,color:color(0)}]:[])]:[];
  const pages=match&&data.geometry?.some(Boolean)?clusterPages({t,report,style:{background:o.background,shape:o.shape},update,epoch,fail,
    title:title(a)+' – '+title(b),fit:{sizes:match.sizes},legend}):{};
  return <AnalysisFrame heading={t('Cluster Match Map')+(match?' · '+title(a)+' – '+title(b):'')}
    className="region21" {...{selected,busy,error,onClose,onSelect,pages}} pageLabel={t}
    rows={data.keys.length} result={match} keepSettings>
    <style>{css}</style>
    <form onSubmit={compute}>
      <h2>{t('Cluster Match Map Settings')}</h2>
      <fieldset disabled={busy}>
        {chooseIndicator(true)}{chooseIndicator(false)}
        <button type="button" disabled={!a||!b} onClick={()=>change({originIndicator:b,targetIndicator:a,originIds:[]})}>{t('Swap indicators')}</button>
        {!pair&&(a&&!column(a)||b&&!column(b))&&<>
          <label>{t('Number of Clusters')}<input type="number" value={o.k} data-regional-setting="k" required min={2}
            max={Math.min(64,data.keys.length)} onChange={e=>change({k:+e.target.value,...(column(a)?{}:{originIds:[]})})}/></label>
          <label>{t('Spatial weights')}<select data-regional-setting="weights" value={o.weights} onChange={e=>change({weights:e.target.value})}>
            {Object.entries(weightsChoices(data)).map(([k,v])=><option key={k} value={k}>{t(v)}</option>)}</select></label>
          <RegionFields labelFor={labelFor} max={30} fields={fields} columns={cols} change={v=>{clear();choose(v)}}/>
        </>}
        {a&&<><h3>{t('Select Clusters to Compare')} · {title(a)}</h3>
          <div className="match-choices">{ids.map((id: ClusterId,i: number)=><label key={id}>
            <input type="checkbox" data-origin-check={i} value={id} checked={originIds.includes(id)}
              onChange={e=>update({originIds:e.target.checked?[...originIds,id]:originIds.filter((x: string | number)=>x!==id)})}/> {id}
            {r?' ('+r.origin.sizes[i]+')':''}
          </label>)}</div></>}
        <button type="submit" disabled={!a||!b||!checked.length||!pair&&!fields.length}>{t('OK')}</button>
        <button type="button" onClick={onClose}>{t('Close')}</button>
      </fieldset>
      {error&&<p role="alert">{error}</p>}
    </form>
    <article ref={report}>
      {r&&match?<><p data-unmatched={match.unmatched}>{data.keys.length-match.unmatched} {t('matched')} · {match.unmatched} {t('unmatched')}</p>
        <div className="match-grid">
          <div className="match-legend">{legend.map(({label,count,color},i)=>{
            const code=i===r.target.ids.length?0:i+1;
            return <button key={i} data-cluster={'1-'+i} disabled={!count}
              onClick={e=>onSelect(match.masked.flatMap((v: number,j: number)=>v===code?[j]:[]),mode(e))}>
              <i style={{background:color}}/>{label} ({count})</button>;
          })}</div>
          <Regions mapStyle={{...o,categoryLabels:[t('Unmatched'),...r.target.ids.map(String)]}} {...{data,onSelect,onPreview,onCancel,mode}} selected={new Set(selected)} fit
            values={match.masked} pointColors={match.masked.map(color)}/>
        </div>
        <SavePartitionMatch {...{data,run}} values={match.values} matchIds={r.target.ids}/>
        <details><summary>{t('Overlap table')}</summary>
          <p>ARI <b data-ari={r.comparison.ari}>{r.comparison.ari.toFixed(4)}</b> · NID {r.comparison.nid.toFixed(4)}</p>
          <div style={{overflow:'auto'}}><table><thead><tr><th>{title(a)} ↓</th>{r.target.ids.map((id: ClusterId)=><th key={id}>{id}</th>)}</tr></thead>
            <tbody>{r.comparison.counts.map((row: number[],i: number)=><tr key={i}><th>{ids[i]}</th>{row.map((n: number,j)=><td key={j}>
              <button disabled={!n} data-overlap={i+'-'+j} onClick={e=>onSelect(r.origin.values.flatMap((v: number,k: number)=>v===i+1&&r.target.values[k]===j+1?[k]:[]),mode(e))}>{n}</button>
            </td>)}</tr>)}</tbody></table></div>
        </details></>:<p>{t('Choose two indicators and at least one origin cluster.')}</p>}
    </article>
  </AnalysisFrame>;
}
