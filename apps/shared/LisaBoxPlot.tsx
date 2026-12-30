import type {LegacyRecord} from './types.ts';
import {LinkedLisa} from './MapWindow.tsx';
import React,{useMemo,useState} from 'react';

type LisaBoxPlotBox = {
  theme: {breaks: number[]; legend: {label: string; color: string; count: number}[]; method: string};
  counts: number[][];
  classes: number[];
  lag: number[];
  mean: number;
  pool: number;
};


const fmt=(x: number)=>Number.isFinite(x)?String(+x.toFixed(5)):'—';
const short=(s: string)=>s.replace(/-?\d+\.\d+(?:e[+-]?\d+)?/gi,(v: string)=>String(+Number(v).toPrecision(5)));
const style=`
.lisa-root .work86{min-height:296px}
.lisa-root .work86 .lisa-legend{padding:3px 9px;min-height:78px;align-content:center}
.lisa-root .work86 .lisa-legend button{font-size:12px;min-height:22px}
.lisa-root .work86 .lisa-panel{min-height:max-content}
.lisa-root .work86 .lisa-panel svg{min-height:150px;height:0}
.lisa-root .box86 .xp-row{padding:4px 10px;font-size:12px}
.box86{background:#f5f9fb;border-top:1px solid #c3d6e0;color:#27465a;font-variant-numeric:tabular-nums}
.box86 .xp-row{padding:5px 10px;gap:10px;flex-wrap:wrap}
.box86 .xp-row b{color:#00746d}
.box86 table{border-spacing:0;width:100%;text-align:right;font-size:12px;background:white}
.box86 td,.box86 th{padding:3px 9px;border-bottom:1px solid #e2ebef}
.box86 th{background:#e6f0f4;position:sticky;top:0;z-index:1}
.box86 td:first-child,.box86 th:first-child{text-align:left}
.box86 [aria-selected=true]{background:#ffefde}
.box86 .row86{background:transparent;padding:1px 4px;color:#085f7f;border:0;text-decoration:underline}
.box86 .bar86{display:flex;overflow:hidden;border-radius:3px;height:13px;min-width:96px;border:1px solid #cad9df}
`;

// I Figures 16.6 and 16.8. The color of a polygon uses a quartile,
// whereas a quadrant uses the sign of the standardized value and lag.
export function LisaBoxPlot({Panel,box,raw,request,execute,busy,change,close,...props}: {
  Panel: typeof import('./LisaMaps.tsx').Panel;
  box: LisaBoxPlotBox;
  raw: number[];
  request: (name: string, options: LegacyRecord) => Promise<LegacyRecord>;
  execute: (callback: () => void) => void;
  busy: boolean;
  change: (method: string) => void;
  close: () => void;
} & Pick<React.ComponentProps<typeof import('./LisaMaps.tsx').Panel>,'geo'|'keys'|'selected'|'onSelect'|'result'|'view'>){
  const {result,view,keys,onSelect,selected}=props;
  const [group,filter]=useState(1);
  const [gap,between]=useState(false);
  const [page,skip]=useState(0);
  const {theme,classes,counts,lag,mean,pool}=box;
  const median=theme.breaks[2];
  const legend=theme.legend.map(({label,color,count}: { label: string; color: string; count: number },i: number)=>({label:short(label),exact:label,color,n:count,i}));
  const comparison={...view,box:classes,legends:{...view.legends,box:legend}};
  const rows=useMemo(()=>view.cores!.filter((i: number)=>(!group||view.cluster![i]===group)&&
    (!gap||(raw[i]>mean)!==(raw[i]>=median))),[group,gap,view,raw,mean,median]);
  const active=new Set(selected);
  const start=Math.min(page,Math.max(0,Math.floor((rows.length-1)/40)*40));
  const slots=rows.slice(start,start+40);
  const quadrants=result.quadrant.reduce((n: number,q: number)=>n+Number(group?q===group:q>0),0);
  const focus=(i: number)=>execute(async()=>{
    const {neighbors}=await request('lisaSelect',{cores:[i]}) as {neighbors:number[]};
    onSelect(neighbors.filter((j: number)=>Number.isFinite(raw[j])),'replace');
  });
  return <>
    <style>{style}</style>
    <div className="lisa-work work86">
      <LinkedLisa role="box" type="box" {...props} view={comparison} boxValues={raw}
        caption={'Box Map · '+result.fields[0]+' · '+(theme.method==='box15'?'1.5':'3.0')}/>
      <Panel type="cluster" {...props}/>
    </div>
    <div className="box86" data-mean86={mean} data-median86={median} data-pool86={pool}>
      <fieldset disabled={busy} className="xp-row">
        <label>Hinge<select id="hinge86" value={theme.method} onChange={e=>change(e.target.value)}>
          <option value="box15">1.5</option><option value="box30">3.0</option>
        </select></label>
        <span>Mean ({pool}) <b>{fmt(mean)}</b></span><span>Median <b>{fmt(median)}</b></span>
        <label>Quadrant<select id="quadrant86" value={group} onChange={e=>{filter(+e.target.value);skip(0)}}>
          <option value={0}>All</option>
          {result.labels.slice(1).map((v: string,i: number)=><option key={i} value={i+1}>{v}</option>)}
        </select></label>
        <label><input id="gap86" type="checkbox" checked={gap} onChange={e=>{between(e.target.checked);skip(0)}}/>
          Opposite sides of mean and median</label>
        <button id="pick86" disabled={!rows.length} data-size={rows.length} data-quadrant={quadrants}
          onClick={()=>onSelect(rows,'replace')}>Select {rows.length} significant</button>
        <button id="close86" onClick={close}>Close comparison</button>
      </fieldset>
      <div className="xp-row">
        <span>{quadrants} in quadrant · High and low use the mean. The Box Map uses the median. Lag is the mean of valid neighbors.</span>
        {rows.length>40&&<>
          <button disabled={start===0} onClick={()=>skip(start-40)}>Previous</button>
          {start+1}–{start+slots.length} / {rows.length}
          <button disabled={start+40>=rows.length} onClick={()=>skip(start+40)}>Next</button>
        </>}
      </div>
      <div style={{maxHeight:136,overflow:'auto'}} key={group+'-'+gap+'-'+start}>
        <table><thead><tr><th>Location</th><th>Value</th><th>Lag</th><th>Local I</th><th>p</th>
          <th>Box Map</th><th>Neighbor classes</th><th>Select neighbors</th></tr></thead>
        <tbody>{slots.map((i: number)=>{
          const n=counts[i].reduce((s: number,v: number)=>s+v,0);
          const cat=legend[classes[i]];
          return <tr key={i} data-site86={keys[i]} aria-selected={active.has(i)} data-bin={classes[i]}
            data-raw={raw[i]} data-lag={lag[i]} data-local={result.local[i]} data-p={result.p[i]}
            data-counts={counts[i].join(',')}>
            <td><button className="row86" onClick={()=>onSelect([i],'replace')}>{keys[i]}</button></td>
            <td>{fmt(raw[i])}</td><td>{fmt(lag[i])}</td><td>{fmt(result.local[i])}</td><td>{fmt(result.p[i])}</td>
            <td title={cat.exact}><span style={{color:cat.color,marginRight:4}}>■</span>{cat.label}</td>
            <td><div className="bar86" title={counts[i].map((v: number,j: number)=>legend[j].label+' · '+v).join('\n')}>
              {counts[i].map((v: number,j: number)=>v>0&&<span key={j} style={{background:legend[j].color,flex:v}}/>)}
            </div></td>
            <td><button className="row86" data-neighbors86={keys[i]} disabled={busy||!n} onClick={()=>focus(i)}>
              {n} neighbors</button></td>
          </tr>;
        })}</tbody></table>
        {!rows.length&&<p>No significant locations match these conditions.</p>}
      </div>
    </div>
  </>;
}
