import type {StudyGeometry} from './types.ts';
import {errorMessage} from './errorMessage.ts';
import type {StudyData, SelectSlots, RunModel} from './types.ts';
import React,{useMemo,useState} from 'react';
import {useSeed128} from './useSeed128.ts';
import {randomSeed128} from './randomization.ts';
import {layout} from './Connectivity22.tsx';
import {useMapBrush} from './Brush.tsx';
import {screen,levels} from './local-inference.ts';

const style=`
.paired70 header{display:flex;align-items:center;gap:8px;margin:0 0 9px;flex-wrap:wrap}
.paired70 header b{color:#006c6c}
.paired70 fieldset{display:flex;gap:7px;align-items:flex-end;flex-wrap:wrap}
.paired70 fieldset label{margin:0;max-width:175px;min-width:86px}
.paired70 fieldset input{width:105px}
.paired70 .linked70{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(310px,100%),1fr));align-items:center;gap:14px;margin-top:6px}
.paired70 .linked70>div{min-width:0}
.paired70 .linked70>div:first-child{order:1}
.paired70 .linked70 svg{max-height:315px}
.paired70 .legend70{display:flex;gap:5px;flex-wrap:wrap;margin-top:10px}
.paired70 .legend70 button{font-size:12px;padding:4px 6px}
.paired70 .legend70 i{box-shadow:inset 0 0 0 1px #0002;display:inline-block;width:11px;height:11px;margin-right:4px;border-radius:2px}
`;
const mode=(e: Pick<MouseEvent, 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>)=>e.shiftKey?'add':e.altKey?'subtract':e.metaKey||e.ctrlKey?'toggle':'replace';

function Map70({data,fit,view,selected,onSelect,onPreview,onCancel}: {
  data: PairedMap70Data;
  fit: PairedMap70Fit;
  view: PairedMap70View;
  selected: Set<number>;
  onSelect: SelectSlots;
  onPreview: SelectSlots;
  onCancel: () => void;
}){
  const geo=useMemo(()=>layout(data.geometry),[data.geometry]);
  const brush=useMapBrush(geo.centers,{onSelect,onPreview,onCancel});
  const palette=new Map<number,{label:string; color:string}>(view.rows.map((r: PairedMap70RowItem)=>[r.i,r]));
  const draw=(i: number)=>{
    const path=geo.paths[i];
    if(!path)return null;
    const category=view.classes[i],item=palette.get(category),mark=selected.has(i);
    return <path key={i} data-slot={i} data-class={category} data-linked={mark} d={path}
      data-center={geo.centers[i]!.join(',')} fillRule="evenodd" fill={item?.color||'#cbd4da'}
      stroke={mark?'#ff6313':'white'} strokeWidth={mark?2:.55} opacity={selected.size&&!mark ? .38 : 1}>
      <title>{data.keys[i]} · {item?.label||'Undefined'} · {data.columns[fit.field][i]}
        {fit.lisa&&' · p = '+(fit.lisa.p[i]??'—')}</title>
    </path>;
  };
  return <div><b>{fit.field}</b> · {fit.lisa?'LISA Cluster Map':'Quantile Map'}
    <svg viewBox="0 0 584 370" data-map70="" aria-label={'Linked map of '+fit.field} {...brush.bind}>
      {geo.paths.map((_: unknown,i)=>selected.has(i)?null:draw(i))}
      {[...selected].map(draw)}
      {brush.overlay}
    </svg>
  </div>;
}

function initial(data: PairedMap70Data){
  const fields=Object.keys(data.columns);
  return fields.find(f=>f==='TE_OUT_13')||data.x||fields[0];
}

import {usePlotText} from './locale.tsx';

type PairedMap70Data = StudyData & {
  geometry: StudyGeometry[];
  x: string;
};

type PairedMap70Fit = {
  lisa?: import('./local-inference.ts').LocalFit & {p: number[]; seed: number; ranges: number; permutations: number};
  quantile?: {theme: {legend: {label: string; color: string}[]}; classes: number[]};
  field: string;
};

type PairedMap70View = {
  rows: PairedMap70RowItem[];
  classes: number[];
};

type PairedMap70RowItem = {
  i: number;
  label: string;
  color: string;
};

export function PairedMap({data,enabled,activeWeights,weightNames=[],run,selected,onSelect,onPreview,onCancel,children}: {
  data: PairedMap70Data;
  enabled: boolean;
  activeWeights: string;
  weightNames?: string[];
  run: RunModel;
  selected: Set<number>;
  onSelect: SelectSlots;
  onPreview: SelectSlots;
  onCancel: () => void;
  children: React.ReactNode;
}){
  const t=usePlotText();
  const [open,show]=useState(false),[field,choose]=useState(()=>initial(data));
  const [name,pick]=useState(activeWeights||''),[method,change]=useState('map');
  const {fixed,seed,setSeed,ranges}=useSeed128();
  const [count,setCount]=useState(999),[alpha,setAlpha]=useState(.01);
  const [fit,setFit]=useState<PairedMap70Fit | null>(null),[busy,wait]=useState(false),[error,warn]=useState('');
  const view=useMemo(()=>{
    if(!fit)return null;
    if(fit.lisa){
      const v=screen(fit.lisa,alpha);
      return {classes:v.cluster,rows:v.legends.cluster};
    }
    const rows=fit.quantile!.theme.legend.map(({label,color}: { label: string; color: string },i: number)=>({i,color,label}));
    if(fit.quantile!.classes.some((v: number)=>v==null))rows.push({label:'Undefined',color:'#ccc',i:-1});
    return {classes:fit.quantile!.classes.map((v: number)=>v??-1),rows};
  },[fit,alpha]);
  if(!enabled)return children;
  const local=method==='lisa';
  const reset=<T,>(fn: (value: T) => void,v: T)=>{setFit(null);warn('');fn(v)};
  async function calculate(){
    if(busy)return;
    wait(true);warn('');setFit(null);
    try{
      if(local){
        if(!seed.trim()||!Number.isSafeInteger(+seed)||+seed<0)throw Error('Enter a nonnegative integer seed.');
        const params={kind:'lisa26',fields:[field],permutations:count,seed:fixed?+seed:randomSeed128(),ranges:+ranges,standard:true,medianAxes:'legacy'};
        const lisa=await run({model:'weights22',options:{name,action:'lisa',params}});
        setFit({field,lisa:lisa as PairedMap70Fit["lisa"]});
      }else{
        const quantile=await run({model:'category_preview',options:{field,k:6,method:'geoquantile'}});
        setFit({field,quantile:quantile as PairedMap70Fit["quantile"]});
      }
    }catch(e){warn(errorMessage(e))}finally{wait(false)}
  }
  return <section className="paired70"><style>{style}</style>
    <header><button data-compare70="" type="button" aria-expanded={open}
      onClick={()=>show(!open)}>{t(open?'Hide Linked Map':'Compare with Map')}</button>
      {open&&<b>{selected.size} of {data.keys.length} selected</b>}</header>
    {open&&<>
      <fieldset disabled={busy}>
        <label>Variable<select data-field70="" value={field} onChange={e=>reset(choose,e.target.value)}>
          {Object.keys(data.columns).map(f=><option key={f}>{f}</option>)}
        </select></label>
        <label>Map<select data-method70="" value={method} onChange={e=>reset(change,e.target.value)}>
          <option value="map">Quantile · 6</option><option value="lisa">Local Moran</option>
        </select></label>
        {local&&<>
          <label>Weights<select data-weights70="" value={name} onChange={e=>reset(pick,e.target.value)}>
            <option value="">Queen · first order</option><option value="@rook">Rook · first order</option>
            {weightNames.map(v=><option key={v}>{v}</option>)}
          </select></label>
          <label>Permutations<select data-perm70="" value={count} onChange={e=>reset(setCount,+e.target.value)}>
            {[99,999,9999,99999].map(n=><option key={n}>{n}</option>)}
          </select></label>
          <label>Seed<input data-seed70="" disabled={!fixed} value={seed} onChange={e=>reset(setSeed,e.target.value)}/></label>
          <label>p ≤<select data-alpha70="" value={alpha} onChange={e=>setAlpha(+e.target.value)}>
            {levels.map(a=><option key={a}>{a}</option>)}
          </select></label>
        </>}
        <button type="button" data-run70="" onClick={calculate}>{busy?'Running…':'Show Map'}</button>
      </fieldset>
      {error&&<p role="alert">{error}</p>}
      {fit?.lisa&&<p>Seed {fit.lisa.seed} · {fit.lisa.ranges} CPU ranges · {fit.lisa.permutations} permutations
        {alpha<1/(count+1)&&' · Increase the permutation count to reach this cutoff.'}</p>}
    </>}
    <div className={open&&view?'linked70':undefined}>
      <div>{children}</div>
      {open&&view&&fit&&<Map70 {...{data,fit,view,selected,onSelect,onPreview,onCancel}}/>}
    </div>
    {open&&view&&<div className="legend70">{view.rows.map(({label,color,i}: { label: string; color: string; i: number })=>{
      const slots=view.classes.flatMap((v: number,j: number)=>v===i?[j]:[]);
      const hits=slots.reduce((s: number,j: number)=>s+Number(selected.has(j)),0);
      return <button key={i} data-key70={i} data-count={slots.length} data-hits={hits} disabled={!slots.length}
        type="button" aria-pressed={hits>0&&hits===slots.length} onClick={e=>onSelect(slots,mode(e))}>
        <i style={{background:color}}/>{label} ({hits>0?hits+' / ':''}{slots.length})
      </button>
    })}</div>}
  </section>;
}
