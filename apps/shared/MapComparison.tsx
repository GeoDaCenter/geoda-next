import type {SelectSlots} from './types.ts';
import React from 'react';

type MapComparisonResult = {
  left: {legend: MapComparisonLegendItem[]};
  right: {legend: {label: string; color: string; count: number}[]};
  cells: number[][][];
};

type MapComparisonLegendItem = {
  count: number;
  color: string;
  label: string;
};


// Vol I §6.2.1. Keep each marginal legend in its own units. Each cell owns
// the exact intersection of the two classes supplied by the shared core.
export const classificationTypes={
  unique:'Unique Values Map',
  box15:'Box Map · 1.5',box30:'Box Map · 3.0',quartiles:'Quantile Map · 4',
  geoquantile:'Quantile Map · 5',sextiles:'Quantile Map · 6',octiles:'Quantile Map · 8',
  geoequal:'Equal Intervals · 5',geojenks:'Natural Breaks · 5',stddev:'Standard Deviation Map',percentile:'Percentile Map'
};
export function Choices({profiles=[],single=false}: {profiles?: {title:string}[];single?:boolean}){
  return <>
    {single&&<option value="themeless">Themeless Map</option>}
    {Object.entries(classificationTypes).map(([v,t])=><option key={v} value={v}>{single?t.replace(/ · 5$/,''):t}</option>)}
    {profiles.length>0&&<optgroup label="Custom Breaks">
      {profiles.map(p=><option key={p.title} value={'custom:'+p.title}>{p.title}</option>)}
    </optgroup>}
  </>;
}

export function MapComparison({x,profiles,result,selected,onSelect,style,shade,secondary,setSecond,bars,showBars}: {
  x:string[];
  profiles: {title: string}[];
  result: MapComparisonResult;
  selected: Set<number>;
  onSelect: SelectSlots;
  style: string;
  shade: (name: string) => void;
  secondary: string;
  setSecond: (name: string) => void;
  bars: boolean;
  showBars: (enabled: boolean) => void;
}){
  const labels=(c: number,method: string)=>method.startsWith('box')?['Low outlier','First quartile','Second quartile',
    'Third quartile','Fourth quartile','High outlier','No data'][c]:'Class '+(c+1);
  const {left,right,cells}=result||{};
  const other=secondary||style;
  const outlier=style.startsWith('box')&&other.startsWith('box')&&result;
  const title=(r: number,c: number)=>x[0]+' · '+labels(r,style)+' ('+left.legend[r].label+') / '+
    x[1]+' · '+labels(c,other)+' ('+right.legend[c].label+')';
  return <>
    <style>{`
      .stat-view .compare-box {overflow:auto}
      .stat-view .compare-grid {display:grid;gap:2px;margin:8px 0;align-items:center}
      .stat-view .compare-grid button {font:550 11px system-ui;font-variant-numeric:tabular-nums;
        border-radius:4px;padding:0;min-height:24px;width:100%;min-width:0;border:1px solid #c4d4df;
        display:grid;align-content:center;background:white}
      .stat-view .compare-grid button:disabled {border-color:transparent;background:#e5edf1}
      .stat-view .compare-grid button:enabled:hover {border-color:#148d89;background:#def2f0}
      .stat-view .compare-grid button[data-hit=true] {background:#ffdec6;border-color:#ec9049;color:#743400}
      .stat-view .compare-grid i{display:block;border:1px solid #53699a22;box-sizing:border-box;height:15px;border-radius:4px}
      .stat-view .compare-box small {overflow-wrap:anywhere}
    `}</style>
    <label>Map Type<select value={style} id="compare-style" onChange={e=>shade(e.target.value)}>
      <Choices profiles={profiles}/>
    </select></label>
    <label>Second classification<select value={secondary} id="compare-second" onChange={e=>setSecond(e.target.value)}>
      <option value="">Same as first</option>
      <Choices profiles={profiles}/>
    </select></label>
    <label><input type="checkbox" id="compare-bars" checked={bars} onChange={e=>showBars(e.target.checked)}/>
      {other==='geoequal'?' Show histogram':' Show class frequencies'}</label>
    {outlier&&<output id="compare-upper">Upper outliers · {left.legend[5].count} / {right.legend[5].count}</output>}
    {result&&<div className="compare-box">
      <p>Class intersections</p>
      {x[0]===x[1]&&left.legend.length===right.legend.length&&<output data-same73="" style={{display:'block',margin:'5px 0'}}>
        Same class · {cells.reduce((n: number,row: number[][],i: number)=>n+row[i].length,0)}
      </output>}
      {style==='octiles'&&other===style&&<output id="compare-preserved" style={{display:'block',padding:'7px 9px',background:'#e7f3f3',borderRadius:5}}>
        Same class · {cells.reduce((n: number,row: number[][],i: number)=>n+(i<8?row[i].length:0),0)}
        <br/>{left.legend.length===right.legend.length&&left.legend.every((a: MapComparisonLegendItem,i: number)=>a.count===right.legend[i].count)
          ?'Class counts match':'Class counts differ'}
      </output>}
      <small>Rows · {x[0]}<br/>Columns · {x[1]}</small>
      <div id="compare-cells" className="compare-grid"
        style={{gridTemplateColumns:'14px repeat('+right.legend.length+',minmax(20px,1fr))'}}>
        <span/>
        {right.legend.map(({color,label}: { color: string; label: string },j: number)=><i key={j} title={label} style={{background:color}}/>)}
        {cells.map((row: number[][],i: number)=><React.Fragment key={i}>
          <i title={left.legend[i].label} style={{background:left.legend[i].color,height:24}}/>
          {row.map((slots: number[],j)=>{
            const count=slots.reduce((n,k)=>n+Number(selected.has(k)),0);
            const hint=title(i,j)+' · '+count+' of '+slots.length+' selected';
            return <button key={j} title={hint} aria-label={hint} data-cell={i+'-'+j}
              data-hit={count>0} data-count={slots.length} data-selected={count}
              type="button" disabled={!slots.length} onClick={e=>onSelect(slots,e.altKey?'subtract':
                e.shiftKey?'add':e.ctrlKey||e.metaKey?'toggle':'replace')}>
              {slots.length}
            </button>;
          })}
        </React.Fragment>)}
      </div>
      <small>Choose a cell to highlight the same observations in both maps. Shift adds to the selection.</small>
    </div>}
  </>;
}
