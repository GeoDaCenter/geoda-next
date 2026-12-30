import type {LegacyRecord, SelectSlots, SelectionMode} from './types.ts';
import React,{useMemo,useState} from 'react';
import {usePlotText} from './locale.tsx';
import {rowWeights,secondOrder,longLinks} from './weight-rows.ts';

type WeightsPreviewEntry = LegacyRecord & {
  params: LegacyRecord & {method: string};
  kind: string;
};

type WeightsPreviewMatrix = WeightsPreviewResult['matrix'];

type WeightsPreviewResult = import('./WeightsManager.tsx').WeightsManagerResult;

type WeightsPreviewComparison = LegacyRecord & {
  raw: number[];
  mapped: number[];
  correlation: number;
};

type WeightsPreviewRows = LegacyRecord & {
  key: string;
};


const fmt=(v: number|null)=>v!==null&&Number.isFinite(v)?String(+v.toPrecision(7)):'—';

// The preview is deliberately separate from the saved file. Looking at
// standardized entries must never change the weights used by the project.
export function MatrixRow({entry,slot,matrix,ids,onSelect}: {
  entry: WeightsPreviewEntry;
  slot: number;
  matrix: WeightsPreviewMatrix;
  ids: string[];
  onSelect: SelectSlots;
}){
  const [open,setOpen]=useState(false);
  const [stored,setStored]=useState(entry.kind!=='distance'||entry.params.method==='average');
  const weighted=stored&&!!matrix.values;
  const info=useMemo(()=>open?rowWeights(matrix,slot,weighted):null,[open,slot,weighted,matrix]);
  const paths=useMemo(()=>open?secondOrder(matrix,slot):null,[open,slot,matrix]);
  const first=info?.links.findIndex((i: number)=>i!==slot)??-1;
  let reciprocal=null;
  if(info&&first>=0){
    const back=rowWeights(matrix,info.links[first],weighted);
    const index=back.links.indexOf(slot);
    reciprocal=index<0?0:back.standardized[index];
  }
  return <details style={{padding:'8px 0'}} data-matrix35="" onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary style={{cursor:'pointer'}}>Row-standardized weights and second-order neighbors</summary>
    {info&&paths&&<div style={{padding:'10px',borderRadius:6,background:'#f4f8fa'}}>
      <div className="wm-row">
        {!!matrix.values&&<label><input id="matrix35-stored" type="checkbox" checked={stored}
          onChange={e=>setStored(e.target.checked)}/>Use stored values</label>}
        <b>{ids[slot]} · {weighted?'Stored':'Binary'} row sum {fmt(info.sum)}</b>
        <small>{info.sum?'Divide each weight by the row sum.':'A zero row sum cannot be standardized.'}</small>
      </div>
      {first>=0&&<p data-matrix35-pair={JSON.stringify([info.standardized[first],reciprocal])}>
        {ids[slot]} → {ids[info.links[first]]} · {fmt(info.standardized[first])}
        {'　'}{ids[info.links[first]]} → {ids[slot]} · {fmt(reciprocal)}
      </p>}
      <div style={{display:'flex',gap:5,overflowX:'auto',paddingBottom:6}}>
        {info.links.slice(0,200).map((j: number,p: number)=><button key={j} data-matrix35-target={ids[j]}
          data-value={info.standardized[p]} onClick={()=>onSelect([j],'replace')}>
          {ids[j]} · {fmt(info.standardized[p])}
        </button>)}
      </div>
      <div className="wm-row">
        <button id="matrix35-second" disabled={!paths.second.length} onClick={()=>onSelect(paths.second,'replace')}>
          Order 2 ({paths.second.length})</button>
        <button id="matrix35-both" disabled={!paths.direct.length}
          onClick={()=>onSelect([...paths.direct,...paths.second],'replace')}>
          Include lower orders ({paths.direct.length+paths.second.length})</button>
      </div>
      <small data-matrix35-excluded={JSON.stringify([paths.loops,paths.shortcuts,paths.repeated])}>
        Two-step paths exclude {paths.loops} returns to origin, {paths.shortcuts} direct links
        and {paths.repeated} duplicates. Preview only.
      </small>
    </div>}
  </details>;
}

export function LinkRange({result,minimum,setMinimum,onSelect}: {
  result: WeightsPreviewResult;
  minimum: string;
  setMinimum: (name: string) => void;
  onSelect: SelectSlots;
}){
  const {matrix,ids,entry}=result;
  const {params}=entry;
  const units=params.metric==='km'?'km':params.metric==='mi'?'mi':'distance units';
  const threshold=minimum===''?Infinity:+minimum;
  const {max,from,to,n,slots}=useMemo(()=>longLinks(matrix,threshold),[matrix,threshold]);
  if(from===undefined||to===undefined)return null;
  return <div className="wm-tools" aria-label="Long links">
    <button id="links35-max" data-length={max} onClick={()=>onSelect([from,to],'replace')}
      title="Select both ends of the longest link">
      Longest · {ids[from]} → {ids[to]} · {fmt(max)} {units}
    </button>
    <label>Highlight ≥
      <input type="number" id="links35-min" min={0} step="any" value={minimum} placeholder="Distance"
        style={{width:90}} onChange={e=>setMinimum(e.target.value)}/>
    </label>
    {minimum!==''&&<button id="links35-ends" disabled={!n} data-size={slots.length} data-links={n}
      onClick={()=>onSelect(slots,'replace')}>{n} directed links · Select {slots.length} endpoints</button>}
    <small>K nearest neighbors can span long distances or cross a barrier.</small>
  </div>;
}

export function RateExtrema({comparison,rows,onSelect,mode,risk}: {
  comparison: WeightsPreviewComparison;
  rows: WeightsPreviewRows[];
  onSelect: SelectSlots;
  mode: SelectionMode;
  risk: boolean;
}){
  const t=usePlotText();
  if(!comparison)return null;
  const {raw,mapped,correlation}=comparison;
  function endpoints(label: string,slots: number[],key: string){
    return <tr><th scope="row">{t(label)}</th>
      {slots.map((i,j)=><td key={j}><button type="button" data-extreme35={key+'-'+j}
        title={t('Select')+' '+rows[i].key} onClick={e=>onSelect([i],mode(e))}>
        {fmt(rows[i][key] as number)}</button></td>)}</tr>;
  }
  return <div data-compare35={JSON.stringify(comparison)} style={{paddingBlock:6}}>
    <table style={{width:'100%',textAlign:'right'}}>
      <thead><tr><th>{t('All observations')}</th><th>{t('Minimum')}</th><th>{t('Maximum')}</th></tr></thead>
      <tbody>{endpoints('Raw rate',raw,'raw')}{endpoints(risk?'Excess risk':'Mapped',mapped,'value')}</tbody>
    </table>
    <small>{t('Correlation')} · {fmt(correlation)}　{t('Select a value to locate its observation.')}</small>
  </div>;
}
