import type {StudyGeometry} from './types.ts';
import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord, StudyData, SelectSlots, RunModel} from './types.ts';
import React, {useMemo,useState} from 'react';
import {ScoreDialog} from './ScoreDialog.tsx';
import {transformLabels} from './pca-report.ts';
import {usePlotText} from './locale.tsx';
import {InspectFit} from './MdsFit.tsx';
import {neighborsOf} from './mds-neighbors.ts';

type MultidimensionalScalingOptions = {
  compare?: string[] | null;
  algorithm: string;
  power: boolean;
  iterations: number|string;
  epsilon: number|string;
  distance: string;
  transform: string;
  dimensions: number;
  inspectFit?: boolean;
  localFit?: boolean;
  match?: string;
  neighbors: number|string;
  ties: string;
};

export type MultidimensionalScalingResult = {
  mds: React.ComponentProps<typeof InspectFit>['result']['mds'] & {
    third: number[];
    dimensions: number;
    localFit: React.ComponentProps<typeof LocalFit>['rows'];
    diagnostic: boolean;
    converged: boolean;
    intersection: MultidimensionalScalingFit;
  };
  coordinates: number[][];
  intersection: MultidimensionalScalingFit;
  localFit: React.ComponentProps<typeof LocalFit>['rows'];
};

type MultidimensionalScalingData = StudyData & {
  geometry: StudyGeometry[];
};

export type MultidimensionalScalingFrame = {
  points: number[][];
  iteration: number;
};

type MultidimensionalScalingCategory = {
  groups: {label: string; color: string; slots: number[]}[];
  name: string;
};

type MultidimensionalScalingFit = {
  density: number;
  coverage: number;
  card: number[];
  neighbors: number[][];
  cpval: number[];
  k: number;
  links: number;
  attribute: string;
  intersection: string;
};


export {mdsDefaults} from './analysisViews.ts';

export function MdsSettings({labelFor,options,onOptions,fields,columns,categoryName,setCategory,intFields}: {
  labelFor: (field: string) => string;
  options: MultidimensionalScalingOptions;
  onOptions: (value: MultidimensionalScalingOptions) => void;
  fields: string[];
  columns: string[];
  categoryName: string;
  setCategory: (name: string) => void;
  intFields: string[];
}){
  const t=usePlotText();
  const modify=(patch: Partial<MultidimensionalScalingOptions>)=>onOptions({...options,...patch});
  const classic=options.algorithm==='classic';
  return <>
    <label>{t('Method')}
      <select data-mds-method="" value={options.algorithm}
        onChange={e=>modify({algorithm:e.target.value,power:false,distance:'euclidean'})}>
        <option value="classic">{t('classic metric')}</option><option value="smacof">SMACOF</option>
      </select>
    </label>
    <label><input style={{width:15,minHeight:15,verticalAlign:'middle'}} type="checkbox"
      data-mds-power="" checked={options.power} disabled={!classic} onChange={e=>modify({power:e.target.checked})}/> {t('Use Power Iteration')}</label>
    <label>{t('Maximum # of Iterations')}
      <input data-mds-iterations="" type="number" min={1} max={10000} disabled={classic&&!options.power} required
        value={options.iterations} onChange={e=>modify({iterations:e.target.value})}/>
    </label>
    <label>{t('Convergence Criterion')}
      <input data-mds-epsilon="" type="number" step="any" min={Number.MIN_VALUE} disabled={classic} required
        value={options.epsilon} onChange={e=>modify({epsilon:e.target.value})}/>
    </label>
    <label>{t('Distance Function')}
      <select data-mds-distance="" value={options.distance} disabled={classic} onChange={e=>modify({distance:e.target.value})}>
        <option value="euclidean">{t('Euclidean')}</option><option value="manhattan">{t('Manhattan')}</option>
      </select>
    </label>
    <label>{t('Category Variable')}
      <select data-category-input="" value={categoryName} onChange={e=>setCategory(e.target.value)}>
        <option value="">{t('None')}</option>
        {intFields.map(c=><option key={c} value={c}>{labelFor(c)}</option>)}
      </select>
    </label>
    <label>{t('Transformation')}
      <select data-mds-transform="" value={options.transform} onChange={e=>modify({transform:e.target.value})}>
        {Object.entries<string>(transformLabels).map(([key,name])=><option key={key} value={key}>{t(name)}</option>)}
      </select>
    </label>
    <label>{t('# of Dimensions')}
      <select data-mds-dimensions="" value={options.dimensions} onChange={e=>modify({dimensions:+e.target.value})}>
        <option>2</option><option disabled={fields.length<3}>3</option>
      </select>
    </label>
    <details><summary>{t('Diagnostics')}</summary>
      <label><input type="checkbox" style={{width:15,minHeight:15,verticalAlign:'middle'}}
        data-fit66="" checked={!!options.inspectFit} onChange={e=>modify({inspectFit:e.target.checked})}/> {t('Inspect fit and iterations')}</label>
      <NeighborSettings {...{labelFor,columns,options,modify}} label="MDS"/>
    </details>
    {!classic&&<p>{t('SMACOF supports up to 512 rows and 200 million pair updates.')}</p>}
  </>
}

export function NeighborSettings({labelFor=c=>c,columns,options,modify,label}: {
  labelFor?: (field: string) => string;
  columns: string[];
  options: {compare?:string[]|null; localFit?:boolean; match?:string; neighbors:number|string; ties:string};
  modify: (value: LegacyRecord) => void;
  label: string;
}){
  const t=usePlotText();
  return <>
    <label>
      <input style={{width:15,minHeight:15,verticalAlign:'middle'}} data-local-fit="" type="checkbox"
        checked={!!options.localFit} onChange={e=>modify({localFit:e.target.checked})}/>
      {t('Common Coverage Percentage')}
    </label>
    <label>{t('Local Neighbor Match Test')}
      <select data-mds-match="" value={options.match||''} onChange={e=>modify({match:e.target.value||undefined})}>
        <option value="">{t('Off')}</option>
        <option value="dimensions">{label} {t('coordinates')}</option>
        <option value="variables">{t('Input variables')}</option>
      </select>
    </label>
    {options.match && <>
      <label>{t('Number of neighbors')}
        <input data-mds-k="" type="number" min={1} max={32} required value={options.neighbors} onChange={e=>modify({neighbors:e.target.value})}/>
      </label>
      <label>{t('Equal attribute distances')}
        <select data-mds-ties="" value={options.ties} onChange={e=>modify({ties:e.target.value})}>
          <option value="first">{t('Earlier row first')}</option><option value="last">{t('Later row first')}</option>
        </select>
      </label>
      <label>{t('Intersect with')}
        <select value={options.compare?'saved':'geo'} onChange={e=>modify({compare:e.target.value==='geo'?null:columns.slice(0,2)})}>
          <option value="geo">{t('Geographic KNN (arc)')}</option>
          <option value="saved">{t('Saved coordinates')}</option>
        </select>
      </label>
      {options.compare?.map((name: string,i: number)=><label key={i}>{t('Saved')} {i?'Y':'X'}
        <select value={name} onChange={e=>modify({compare:options.compare!.map((v: string,j: number)=>i===j?e.target.value:v)})}>
          {columns.map((c: string)=><option key={c} value={c}>{labelFor(c)}</option>)}
        </select>
      </label>)}
    </>}
    {(options.localFit || options.match) && <p>{t('Up to 5,000 rows. Neighbor comparisons use Euclidean distance.')}</p>}
  </>
}

// Vol. 2 Fig. 4.11 uses densities printed to two decimal places in
// Weights Manager. Keep that display calculation separate from raw counts.
export function printedCoverage(density: number,k: number,n: number){
  return +(Number(density.toFixed(2))*n/k).toFixed(2);
}

export function LocalFit({rows,n}: { rows: {k:number;links:number;density:number;coverage:number}[]; n: number }){
  const t=usePlotText();
  return <section data-coverage="">
    <strong>{t('Local Fit · Common Coverage Percentage')}</strong>
    <p>{t('Shared directed neighbors between the input variables and embedded coordinates. Equal distances favor earlier rows.')}</p>
    <table style={{width:'100%',textAlign:'right',fontVariantNumeric:'tabular-nums'}}>
      <thead><tr><th>k</th><th>{t('Shared links')}</th><th>{t('Non-zero')}</th><th>{t('Coverage')}</th><th>{t('Textbook')}</th></tr></thead>
      <tbody>{rows.map(({k,links,density,coverage}: { k: number; links: number; density: number; coverage: number })=><tr key={k} data-fit-k={k}>
        <th scope="row">{k}</th><td>{links}</td><td>{density.toFixed(2)}%</td><td>{coverage.toFixed(2)}%</td>
        <td>{printedCoverage(density,k,n).toFixed(2)}%</td>
      </tr>)}</tbody>
    </table>
    <p>{t('Coverage uses exact link counts. The textbook column divides the displayed non-zero percentage by k / n. Rounding matters most for small k.')}</p>
  </section>
}

function InspectNeighborhood({result,data,coords,onSelect,selected}: {
  result: MultidimensionalScalingResult;
  data: MultidimensionalScalingData;
  coords: number[][];
  onSelect: SelectSlots;
  selected: Set<number>;
}){
  const t=usePlotText();
  const [name,setName]=useState(String(data.keys[0]));
  const [count,pickCount]=useState(result.mds.third?Math.min(3,data.keys.length-1):1);
  const anchor=data.keys.findIndex(key=>String(key)===name.trim());
  const nearest=useMemo(()=>anchor<0?[]:neighborsOf(result,anchor,count),[result,anchor,count]);
  const slots=[anchor,...nearest.map(({slot})=>slot)];
  const focus=selected.values().next().value;
  const third=!!result.mds.third;
  return <section>
    <p>{t('Find neighbors in V1 × V2.')} {third&&t('Rotate the plot to compare the same rows in the current projection.')}</p>
    <div className="abar">
      <label>ID<input type="text" data-mds-anchor="" style={{width:110}} value={name}
        onChange={e=>setName(e.target.value)}/></label>
      <button type="button" disabled={focus==null} onClick={()=>setName(String(data.keys[focus!]))}>{t('Use selected ID')}</button>
      <label>{t('Neighbors')}<select data-mds-count="" value={count} onChange={e=>pickCount(+e.target.value)}>
        {Array.from({length:Math.min(12,data.keys.length-1)},(_,i)=><option key={i}>{i+1}</option>)}
      </select></label>
      <button type="button" data-mds-near-select="" disabled={anchor<0} onClick={()=>onSelect(slots,'replace')}>{t('Select group')}</button>
    </div>
    {anchor<0?<p>{t('Enter a row ID from the table.')}</p>:<table>
      <thead><tr><th>ID</th><th>V1 × V2</th>{third&&<><th>{t('Current projection')}</th><th>{t('3D distance')}</th></>}</tr></thead>
      <tbody>{nearest.map(({slot,d,full})=>{
        const current=Math.hypot(coords[anchor][0]-coords[slot][0],coords[anchor][1]-coords[slot][1]);
        return <tr data-near-id={data.keys[slot]} data-near-d={d} data-near-current={current} data-near-full={full} key={slot}>
          <td><button type="button" onClick={()=>onSelect([anchor,slot],'replace')}>{data.keys[slot]}</button></td>
          <td>{d.toFixed(4)}</td>{third&&<><td>{current.toFixed(4)}</td><td>{full.toFixed(4)}</td></>}
        </tr>;
      })}</tbody>
    </table>}
  </section>
}

export function MdsResults({owner,labelFor,frame,pause,prompt=false,result,fields,transform,coords,selected,run,data,category,setCategory,axes,chooseAxes,onSelect,showMap,angles,setAngles}: {
  owner: number;
  labelFor: (field: string) => string;
  frame: MultidimensionalScalingFrame;
  pause: () => void;
  prompt?: boolean;
  result: MultidimensionalScalingResult;
  fields: string[];
  transform: string;
  coords: number[][];
  selected: Set<number>;
  run: RunModel;
  data: MultidimensionalScalingData;
  category: MultidimensionalScalingCategory | null;
  setCategory: (name: string) => void;
  axes: number[];
  chooseAxes: (slots: number[]) => void;
  onSelect: SelectSlots;
  showMap: () => void;
  angles: number[];
  setAngles: (slots: number[]) => void;
}) {
  const t=usePlotText();
  const initialNames=()=>Array.from({length:result.mds?.dimensions??2},(_,i)=>'V'+(i+1));
  const [names,setNames]=useState(()=>prompt?initialNames():null);
  const [omit,setOmit]=useState<number[]>([]);
  const chosen=(names??[]).filter((_,i)=>!omit.includes(i)).map(x=>x.trim().toLowerCase());
  const valid=chosen.length>0&&chosen.every(Boolean)&&new Set(chosen).size===chosen.length;
  const close=()=>{setNames(null);fail('')};
  const [busy,wait]=useState(false),[error,fail]=useState('');
  const [inspect,showInspector]=useState(false);
  const [mirror,setMirror]=useState(false);
  const [open3d,show3d]=useState(true);
  const mds=result.mds || {dimensions:2,intersection:result.intersection,localFit:result.localFit};
  const points=result.mds?result.coordinates:frame.points;
  const intFields=Object.keys(data.columns).filter(c=>data.columns[c].every(Number.isInteger));
  async function save(){
    wait(true); fail('');
    try {
      const fields=names!.map((name,i)=>({field:name.trim(),
        values:i<2?points.map((pair: number[])=>i===0&&mirror?-pair[i]:pair[i]):mds.third})).filter((_,i)=>!omit.includes(i));
      const indices=names!.map((_,i)=>i+1).filter(k=>!omit.includes(k-1));
      const resultView={kind:result.mds?'mds':'tsne',iteration:frame?.iteration,owner,indices,
        reverse:mirror&&indices.includes(1)?[1]:[],open3d:open3d&&indices.length===3};
      await run({model:'save_mds',keys:data.keys,fields,resultView});
      setNames(null);
    } catch(e){fail(t(errorMessage(e)))}
    finally{wait(false)}
  }
  return <section className="region-audit">
    {mds.history && <InspectFit {...{data,result,fields,transform,onSelect,selected}}/>}
    {mds.localFit && <LocalFit rows={mds.localFit} n={data.keys.length}/>}
    {result.mds && !mds.diagnostic && <p>{t('Exact fit diagnostics require at most one million pairs.')}</p>}
    {result.mds && !mds.converged && <p>{t('Iteration limit reached. Increase the maximum to check convergence.')}</p>}
    <div className="abar">
      {mds.third && <label>{t('Dimension pair')}
        <select value={axes.join(',')} onChange={e=>{chooseAxes(e.target.value.split(',').map(Number));setAngles([0,0]);}}>
          <option value="0,1">V1 × V2</option><option value="0,2">V1 × V3</option><option value="1,2">V2 × V3</option>
        </select></label>}
      <label>{t('Category Variable')}
        <select data-mds-category="" value={category?.name||''} onChange={e=>setCategory(e.target.value)}>
          <option value="">{t('None')}</option>
          {intFields.map(c=><option key={c} value={c}>{labelFor(c)}</option>)}
        </select>
      </label>
      <button data-mds-save="" disabled={!!names} onClick={()=>{pause?.();setOmit([]);setMirror(false);setNames(initialNames())}}>{t('Save Results')}</button>
    </div>
    {mds.third && <div className="abar">
      {['Rotate horizontally','Rotate vertically'].map((label,i)=><label key={i}>
        {t(label)} · {angles[i]}°
        <input type="range" data-mds-rotation={i} min={-180} max={180} value={angles[i]}
          onChange={e=>{chooseAxes([0,1]);setAngles(angles.map((v,j)=>i===j?+e.target.value:v))}}/>
      </label>)}
      <button onClick={()=>setAngles([0,0])}>{t('Reset Rotation')}</button>
    </div>}
    {result.mds&&coords&&<details data-near-panel="" onToggle={e=>showInspector(e.currentTarget.open)}>
      <summary>{t('Inspect neighbors')}</summary>
      {inspect&&<InspectNeighborhood key={mds.dimensions} {...{result,data,coords,onSelect,selected}}/>}
    </details>}
    {mds.intersection && <NeighborResults fit={mds.intersection} {...{data,run,onSelect,showMap}}/>}
    {category && <div className="abar">
      {category.groups.map(({label,color,slots}: { label: string; color: string; slots: number[] })=><button data-mds-group={label} key={label} onClick={()=>onSelect(slots,'replace')}>
        <i className="akey" style={{'--swatch':color}}/>{label} ({slots.length})
      </button>)}
    </div>}
    {names && <ScoreDialog title={result.mds?'MDS':'t-SNE'} busy={busy} close={close}>
      <strong>{t('Save Results')}: {result.mds?'MDS':'t-SNE · '+t('Iteration')+' '+frame?.iteration}</strong>
      {mds.dimensions===3&&<label>
        <input type="checkbox" style={{width:15,minHeight:15}} data-mds-open3d="" disabled={omit.length>0}
          checked={open3d&&!omit.length} onChange={e=>show3d(e.target.checked)}/>
        {t('Open 3D Scatter Plot after saving all three coordinates')}
      </label>}
      {result.mds&&<label>
        <input type="checkbox" style={{width:15,minHeight:15}} data-mds-mirror=""
          checked={mirror} onChange={e=>setMirror(e.target.checked)}/>
        {t('Reverse V1 sign when saving')}
        <small>{t('Reflect the first axis to compare orientations. Pairwise distances are preserved.')}</small>
      </label>}
      {names.map((v,i)=><div key={i} style={{display:'flex',gap:10,alignItems:'center'}}>
        <label style={{display:'flex',alignItems:'center',margin:0,gap:5}}>
          <input data-mds-include={i} type="checkbox" checked={!omit.includes(i)} style={{width:16}}
            onChange={e=>setOmit(e.target.checked?omit.filter(k=>k!==i):[...omit,i])}/>V{i+1}
        </label>
        <input aria-label={'V'+(i+1)+' '+t('Variable Name')} data-mds-field={i} disabled={omit.includes(i)}
          maxLength={128} value={v} onChange={e=>setNames(names.map((x,j)=>j===i?e.target.value:x))}/>
      </div>)}
      {error && <p role="alert">{error}</p>}
      <div className="abar"><button data-mds-apply="" disabled={!valid} onClick={save}>{t('OK')}</button>
        <button data-mds-close="" onClick={close}>{t('Close')}</button></div>
    </ScoreDialog>}
  </section>
}

export function grouped(data: MultidimensionalScalingData,name: string){
  if (!name||!Object.hasOwn(data.columns,name)) return null;
  const bins=new Map();
  const colors=data.columns[name].map((label,i)=>{
    if (!bins.has(label)) bins.set(label,{label,color:'hsl('+Math.round((bins.size*137.508+182)%360)+' 57% 43%)',slots:[]});
    const g=bins.get(label);
    g.slots.push(i);
    return g.color;
  });
  return {name,groups:[...bins.values()],colors};
}

function saveGal(filename: string,body: string) {
  const el=document.createElement('a');
  el.download=filename;
  el.href=URL.createObjectURL(new Blob([body],{type:'text/plain'}));
  el.click();
  setTimeout(()=>URL.revokeObjectURL(el.href),1000);
}

function NeighborResults({fit,data,run,onSelect,showMap}: {
  fit: MultidimensionalScalingFit;
  data: MultidimensionalScalingData;
  run: RunModel;
  onSelect: SelectSlots;
  showMap: () => void;
}){
  const t=usePlotText();
  const [names,setNames]=useState<string[] | null>(null);
  const [busy,wait]=useState(false);
  const [error,fail]=useState('');
  async function save(){
    wait(true);
    fail('');
    try {
      await run({model:'save_mds',keys:data.keys,fields:names!.map((v,i)=>({field:v.trim(),values:i?fit.cpval:fit.card}))});
      setNames(null);
    }catch(e){fail(errorMessage(e))}
    finally{wait(false)}
  }
  const levels=[...new Set<number>(fit.card)].sort((a,b)=>a-b);
  return <>
    <strong>{t('Local Neighbor Match Test')} · {fit.k} {t('nearest neighbors')}</strong>
    <p>{fit.links} {t('shared directed links')} · {fit.density.toFixed(3)}% {t('non-zero')} · {fit.coverage.toFixed(2)}% {t('overlap')}</p>
    <p>{t('Select a match count to highlight the corresponding observations. Probabilities are for exactly that number of matches.')}</p>
    <div className="abar">
      {levels.map(m=>{
        const slots=fit.card.flatMap((v: number,i: number)=>v===m?[i]:[]);
        const p=fit.cpval[slots[0]];
        return <button data-match-count={m} key={m} onClick={()=>onSelect(slots,'replace')}>
          {m} ({slots.length}) {p!=null && ' · p = '+p.toPrecision(4)}
        </button>
      })}
    </div>
    <div className="abar">
      {data.geometry?.some(Boolean) && <button onClick={showMap}>{t('Connectivity Map')}</button>}
      <button onClick={()=>saveGal('attribute-k'+fit.k+'.gal',fit.attribute)}>{t('Save KNN')}</button>
      <button onClick={()=>saveGal('common-k'+fit.k+'.gal',fit.intersection)}>{t('Save Intersection')}</button>
      <button onClick={()=>setNames(['card','cpval'])}>{t('Save Connectivity to Table')}</button>
    </div>
    {names && <fieldset disabled={busy}>
      <div className="alist">{names.map((name,i)=><label key={i}>{t(i?'Probability':'Cardinality')}
        <input value={name} onChange={e=>setNames(names.map((v,j)=>i===j?e.target.value:v))}/>
      </label>)}</div>
      <div className="abar">
        <button disabled={names.some(n=>!n.trim())} onClick={save}>{t('OK')}</button>
        <button onClick={()=>{setNames(null);fail('')}}>{t('Cancel')}</button>
      </div>
      {error && <p role="alert">{error}</p>}
    </fieldset>}
  </>;
}

export function project3D(result: MultidimensionalScalingResult,angles: number[]) {
  const [yaw,pitch]=angles.map((v: number)=>v*Math.PI/180);
  return result.coordinates.map(([x,y]: number[],i: number)=>{
    const z=result.mds.third[i];
    const u=x*Math.cos(yaw)-z*Math.sin(yaw);
    const w=z*Math.cos(yaw)+x*Math.sin(yaw);
    return [u,y*Math.cos(pitch)-w*Math.sin(pitch)];
  });
}
