import type {MoranScatterPlotFit} from './MoranScatterPlot.tsx';
import type {StatisticalMapLayout, StatisticalMapStyle} from './StatisticalMap.tsx';
import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord, SelectSlots, RunModel} from './types.ts';
import {LinkedStat} from './MapWindow.tsx';
import React,{useEffect,useMemo,useState} from 'react';
import {Panel as MapPanel,css as mapStyle} from './StatisticalMap.tsx';
import {mapLayout} from './geometry-layout.ts';

type PeriodComparisonMaps = {
  entries: PeriodComparisonEntryItem[];
  layout: StatisticalMapLayout;
};

type PeriodComparisonEntryItem = StatisticalMapStyle & {
  values: number[];
  mean: number;
  n: number;
};

type PeriodComparisonRandom = {
  z: number;
  p: number;
};


// Differential Moran uses Time 1 minus Time 2. Display the baseline on
// the left so a positive change reads left to right (vol. I, Fig. 14.1).
export function PeriodComparison({data,fields,name,run,settings,Panel,selected,onSelect,onPreview,onCancel,seed,permutations}: {
  data: React.ComponentProps<typeof import('./MoranScatterPlot.tsx').Panel>['data'];
  fields: string[];
  name: string;
  run: RunModel;
  settings:React.ComponentProps<typeof import('./MoranScatterPlot.tsx').Panel>['settings'];
  Panel: typeof import('./MoranScatterPlot.tsx').Panel;
  selected: number[];
  onSelect: SelectSlots;
  onPreview: SelectSlots;
  onCancel: () => void;
  seed: number;
  permutations: number;
}){
  const [maps,load]=useState<PeriodComparisonMaps | null>(null),[plots,display]=useState<{full:MoranScatterPlotFit;random:PeriodComparisonRandom}[]|null>(null);
  const [busy,setBusy]=useState(false),[error,warn]=useState('');
  const [view,setView]=useState('map');
  const names=useMemo(()=>fields.slice().reverse(),[fields]);
  const axes=useMemo(()=>names.map(f=>[f,'Lagged '+f]),[names]);
  const links={onSelect,onPreview,onCancel};
  useEffect(()=>{
    let stale=false;
    async function draw(){
      const outline=await run({model:'statmap',method:'outlines'});
      if(stale)return;
      const {left,right}=await run({model:'statmap',method:'compare',x:names,options:{style:'box15'}}) as {left:PeriodComparisonEntryItem;right:PeriodComparisonEntryItem};
      if(stale)return;
      load({layout:mapLayout(outline as Parameters<typeof mapLayout>[0]),entries:[left,right].map(v=>{
        const values=v.values.filter(Number.isFinite);
        return {...v,mean:values.reduce((a: number,b: number)=>a+b,0)/values.length,n:values.length};
      })});
    }
    draw().catch(e=>{if(!stale)warn(e.message)});
    return ()=>{stale=true};
  },[run,names]);
  async function compare(){
    if(plots){setView('scatter');return}
    setBusy(true);warn('');
    try{
      const next=[];
      for(const f of names){
        const {full,random}=await run({model:'weights22',options:{action:'moran',name,
          params:{kind:'moran',fields:[f],seed,permutations}}});
        next.push({full:full as MoranScatterPlotFit,random:random as PeriodComparisonRandom});
      }
      display(next);setView('scatter');
    }catch(e){warn(errorMessage(e))}finally{setBusy(false)}
  }
  return <>
    <style>{mapStyle+css}</style>
    <div className="xp-row">
      <button id="maps76" aria-pressed={view==='map'} onClick={()=>setView('map')}>Box Maps · 1.5</button>
      <button id="scatter76" aria-pressed={view==='scatter'} disabled={busy||!maps} onClick={compare}>
        {busy?'Computing…':'Moran Scatter Plots'}
      </button>
      <small>{name==='@rook'?'Rook':name||'Queen'} · {permutations} permutations · seed {seed}</small>
    </div>
    {error&&<p role="alert">{error}</p>}
    {!maps&&!error&&<p role="status">Mapping both periods…</p>}
    {maps&&<>
      <div className="mor-summary">{maps.entries.map(({mean,n}: { mean: number; n: number },i: number)=>
        <span key={i} data-mean76={mean}>{names[i]} · Mean <b>{mean.toFixed(2)}</b> · n = {n}</span>)}
      </div>
      {view==='map'?<>
        <p>Each period uses its own quartiles. Select a class to locate the same records in both periods.</p>
        <div className="periods76" style={{gridTemplateColumns:'1fr'}}>
          {maps.entries.map((entry: PeriodComparisonEntryItem,i: number)=>i?<LinkedStat key={i} role="period" title={names[i]} keys={data.keys}
            layout={maps.layout} style={entry}/>:<MapPanel key={i} title={names[i]} keys={data.keys}
            layout={maps.layout} selected={new Set(selected)} links={links} compare
            style={entry} values={entry.values}/>)}
        </div>
      </>:<div className="periods76">
        {plots!.map(({full,random}: { full: LegacyRecord; random: PeriodComparisonRandom },i: number)=><section key={i} data-period76={names[i]}>
          <b>{names[i]}</b>
          <Panel panel="full" fit={full as MoranScatterPlotFit} axis={axes[i]} {...{settings,data,selected,...links}}/>
          <div className="mor-summary" data-p76={random.p} data-z76={random.z}>
            <span>Pseudo p-value <b>{random.p}</b></span>
            <span>z = {Number.isFinite(random.z)?random.z.toFixed(3):'—'}</span>
          </div>
        </section>)}
      </div>}
    </>}
  </>
}
const css=`
.mor-root .mor-popup[aria-label="Compare Periods"]{width:min(900px,96%);box-sizing:border-box}
.mor-root .periods76{display:grid;grid-template-columns:repeat(2,minmax(232px,1fr));gap:10px;overflow:auto}
.mor-root .periods76 .stat-panel{grid-template-rows:auto minmax(155px,31vh) auto}
.mor-root .periods76 .stat-panel header{padding:6px}
.mor-root .periods76 .stat-legend{grid-template-columns:1fr;max-height:197px}
.mor-root .periods76 .stat-legend button{max-width:none}
.mor-root .periods76 .mor-panel{height:min(410px,46vh)}
.mor-root .periods76 section{background:white;padding-top:10px}
.mor-root .mor-popup button[aria-pressed=true]{background:#006b75;color:white}
`;
