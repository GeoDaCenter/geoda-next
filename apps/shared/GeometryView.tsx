import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord, RunModel} from './types.ts';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {useBrush} from './Brush.tsx';
import {inside} from './rectangle.ts';
import menu from './geometry-actions.json';
import {PrimControls,PrimLines,primSteps} from './PrimTree.tsx';
import {gwt,mapLayout} from './geometry-layout.ts';
import {createShapefile} from './shapefile.ts';

type GeometryViewState = LegacyRecord & {
  facet: string;
  name: string;
  selectedSlots: number[];
  rev: number | string;
  epoch: number | string;
  activeEpsg: number;
};


export type GeometryResult = LegacyRecord & {
  columns: string[];
  points: number[][];
  outlines: number[][][][];
  rings: number[][][];
  keys: string[];
  method: string;
  epsg: number;
  duplicates: (number | null)[];
  edges: [number, number, number][];
  identifiers: [string,string[]][];
  band: [number, number, number][];
  areas?: boolean;
  order: number[];
  threshold: number;
};
type ProjectionOption = [number, string, string?];
const projections: ProjectionOption[]=[
  [4326,'WGS 84 · degrees'],[3857,'Web Mercator · meters'],[3435,'NAD83 / Illinois East · US survey feet'],
  ...['North','South'].flatMap((side,k)=>Array.from({length:60},(_,i): ProjectionOption=>
    [32601+100*k+i,'UTM '+(i+1)+side[0]+' · meters','WGS 84 UTM '+side]))
];
function Projection({value,select}: {value: number; select(code: number): void}){
  const [query,search]=useState('');
  const terms=query.trim().toLowerCase().split(/\s+/);
  const matches=projections.filter(([code,label,group])=>{
    const text=('EPSG:'+code+' '+label+' '+(group||'')).toLowerCase();
    return terms.every(term=>text.includes(term));
  });
  function choose(code?: number){
    if(!code)return;
    select(code);
    search('');
  }
  const selected=matches.some(([code])=>code===value);
  return <div className="projection-picker">
    <label htmlFor="geometry-crs">Working projection</label>
    <input type="search" id="geometry-search" aria-label="Search projections" placeholder="Search name or EPSG"
      aria-controls="geometry-crs" value={query} onChange={e=>{e.stopPropagation();search(e.target.value)}}
      onKeyDown={e=>{
        if(e.key==='Enter'){e.preventDefault();if(query.trim())choose(matches[0]?.[0])}
        if(e.key==='Escape'&&query){e.preventDefault();e.stopPropagation();search('')}
      }}/>
    <select id="geometry-crs" value={selected?value:''} disabled={!matches.length} onChange={e=>choose(+e.target.value)}>
      {!selected&&<option disabled value="">{matches.length?'Choose projection':'No matching projections'}</option>}
      {[undefined,'WGS 84 UTM North','WGS 84 UTM South'].map(group=>{
        const options=matches.filter(row=>row[2]===group).map(([code,label])=>
          <option key={code} value={code}>{label}</option>);
        return group?options.length>0&&<optgroup key={group} label={group}>{options}</optgroup>:options;
      })}
    </select>
    {query&&<small role="status">{matches.length} matches · Current EPSG:{value}</small>}
  </div>;
}

function Scene({data,state,send,owner,color,width,highlight,trace}: {
  data: GeometryResult;
  state: GeometryViewState;
  send: (value: LegacyRecord) => void;
  owner: number;
  color: string;
  width: number;
  highlight: (index: number) => void;
  trace: React.ComponentProps<typeof PrimLines>["trace"] | null;
}){
  const {locations,areas,cells}=useMemo(()=>mapLayout(data),[data]);
  const selected=new Set<number>(state.selectedSlots||[]);
  const active=useRef(false);
  const invoke=(phase: string,slots: number[]=[],mode='replace')=>{
    if(slots.length===1)highlight(slots[0]);
    send({owner,phase,base:state.rev,slots,mode});
    active.current=phase==='start'||phase==='preview';
  };
  const {bind,overlay}=useBrush(data,
    (box: number[])=>locations.flatMap((xy: [number,number],i: number)=>inside(box,xy)?[i]:[]),
    {onPreview:(slots,mode)=>invoke(active.current?'preview':'start',slots,mode),
     onSelect:(slots,mode)=>invoke(active.current?'finish':'select',slots,mode),
     onCancel:()=>{if(active.current)invoke('cancel');}},
    (_: unknown,slot?: string)=>slot==null?[]:[Number(slot)]);
  return <svg className="shape-map" viewBox="0 0 620 500" aria-label="Linked geometry map" {...bind}>
    {(areas||cells)?.map((path: string,i: number)=><path key={i} data-slot={i} d={path} fillRule="evenodd"
      fill={selected.has(i)?'#ffe3cb':'#e4eff5'} stroke="#7195ae" strokeWidth=".75"/>)}
    {trace&&<PrimLines {...{data,locations,selected,color,width,trace}}/>}
    {locations.map(([cx,cy]: number[],i: number)=><circle key={i} data-slot={i} data-id={data.keys[i]} cx={cx} cy={cy}
      data-selected={selected.has(i)} onPointerEnter={()=>highlight(i)}
      fill={selected.has(i)?'#ec661e':'#075d6a'} stroke="white" strokeWidth="1"
      r={selected.has(i)?5:locations.length>500?2.5:4}>
      <title>{data.keys[i]+' · '+data.points[i].join(', ')}</title>
    </circle>)}
    {overlay}
  </svg>;
}

export function GeometryView({kind,state,query,send,owner,onClose}: {
  kind: string;
  state: GeometryViewState;
  query: RunModel;
  send: (value: LegacyRecord) => void;
  owner: number;
  onClose: () => void;
}){
  const {facet='',name,rev,epoch}=state;
  const centers=kind==='centers',tree=kind==='tree';
  const [method,setMethod]=useState(centers?(facet.startsWith('centroid')?'centroid':'mean'):kind);
  const [epsg,setEpsg]=useState(()=>state.activeEpsg&&state.activeEpsg!==4326?state.activeEpsg:
    ['ChicagoCCA','ChicagoSDOH','Carjackings'].includes(name)||name.startsWith('ChicagoCCA ')?32616:4326);
  const [result,setResult]=useState<GeometryResult | null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const [color,setColor]=useState('#354c89'),[width,setWidth]=useState(1.8);
  const [index,highlight]=useState(0);
  const [field,setField]=useState(''),[x,setX]=useState('COORD_X'),[y,setY]=useState('COORD_Y');
  const [dup,setDup]=useState('DUP_IDS');
  const [custom,setCustom]=useState<string | null>(null);
  const [saved,setSaved]=useState('');
  const current=useRef<string|number>(null);
  useEffect(()=>{current.current=epoch;return ()=>{current.current=null;};},[epoch]);
  const [action,setAction]=useState(facet==='duplicates'?'duplicates':facet.endsWith('Fields')?'fields':'layer');
  const [root,setRoot]=useState(0),[center,setCenter]=useState('centroid');
  const [progress,step]=useState<number | null>(null),[showBand,band]=useState(false);
  const api=useRef(query);
  api.current=query;
  useEffect(()=>{
    let disposed=false;
    setResult(null);setError('');setSaved('');
    api.current({model:'geometry',method,options:tree?{epsg,root,center,trace:true}:{epsg,precise:true}}).then(data=>{
      if(disposed)return;
      setResult(data as GeometryResult);
      setField((data as GeometryResult).identifiers?.[0]?.[0]||'');
      highlight(0);
    },e=>{if(!disposed)setError(e.message)});
    return ()=>{disposed=true;};
  },[epoch,method,epsg,tree,root,center]);
  const data=result?.epsg===epsg&&result?.method===method?result:null;
  const trace=useMemo(()=>data?.order?{steps:primSteps(data),index:progress,showBand:showBand&&progress!==null}:null,
    [data,progress,showBand]);
  const title=centers?method==='mean'?'Mean Centers':'Centroids':menu[kind as keyof typeof menu].label;
  const layer=custom??name+' '+title;
  const dups=data?.duplicates?.filter((v)=>v!=null).length||0;
  const unit=epsg===4326?'°':epsg===3435?' ftUS':' m';
  const display=(v: number)=>v.toLocaleString('en-US',{maximumFractionDigits:epsg===4326?7:3})+unit;
  const values=action==='fields'?[x.trim(),y.trim()]:[dup.trim()];
  const problem=tree?!field?'The tree needs a unique ID column for GWT export.':''
    :action==='layer'?!layer.trim()?'Enter a layer name.':''
    :action==='duplicates'&&!dups?'No duplicate points in this projection.'
    :values.some(v=>!v)||new Set(values.map(v=>v.toLowerCase())).size!==values.length||
       values.some(v=>data?.columns.some((c: string)=>c.toLowerCase()===v.toLowerCase()))?'Use new, distinct field names.':'';
  async function saveFile(){
    if(!data||busy||problem)return;
    setBusy(true);setError('');setSaved('');
    try{
      const output=await createShapefile(data,query,layer);
      if(current.current!==epoch)return;
      if(window.study?.saveShape)setSaved(await window.study.saveShape({...output,epoch}));
      else{
        const a=document.createElement('a');
        const url=URL.createObjectURL(new Blob([output.bytes],{type:'application/zip'}));
        a.href=url;
        a.download=output.name+'.zip';
        try{a.click();setSaved('Download requested for '+a.download);}
        finally{setTimeout(()=>URL.revokeObjectURL(url),30000);}
      }
    }catch(e){setError(errorMessage(e));}
    finally{setBusy(false);}
  }
  async function save(e: React.SubmitEvent<HTMLFormElement>){
    e.preventDefault();
    if(!data||busy||problem)return;
    setBusy(true);setError('');
    try{
      if(tree){
        const content=gwt(data,name,field);
        const a=document.createElement('a');
        a.download=name+' MST.gwt';
        const url=URL.createObjectURL(new Blob([content],{type:'text/plain'}));
        a.href=url;
        a.click();
        setTimeout(()=>URL.revokeObjectURL(url),2000);
      }else if(action==='layer') await query({model:'save_shape',name:layer.trim(),method,epsg});
      else await query({model:'shape_fields',keys:data.keys,fields:values.map((field,i)=>({
        field,values:action==='fields'?data.points.map((p: number[])=>p[i]):data.duplicates
      }))});
    }catch(e){setError(errorMessage(e));}
    finally{setBusy(false);}
  }
  return <div className="geometry-view" data-study={kind} data-revision={rev} data-count={state.selectedSlots?.length||0}>
    <style>{css}</style>
    <section>
      <header data-window-header=""><strong>{title}</strong><span>{name} · {state.selectedSlots?.length||0} selected</span></header>
      {data?<Scene {...{data,state,send,owner,color,width,highlight,trace}}/>:
        <div role="status">{error?'Choose another layer or projection.':'Calculating geometry…'}</div>}
      <footer>{data&&<><b>ID {data.keys[index]}</b><span>X {display(data.points[index][0])}</span>
        <span>Y {display(data.points[index][1])}</span></>}</footer>
    </section>
    <form onSubmit={save} onChange={()=>{setError('');setSaved('');}}>
      <fieldset disabled={busy}>
        <legend>Map options</legend>
        {centers&&<label>Shape Centers<select value={method} id="geometry-method" onChange={e=>setMethod(e.target.value)}>
          <option value="mean">Mean Centers</option><option value="centroid">Centroids</option></select></label>}
        <Projection value={epsg} select={setEpsg}/>
        {epsg===4326&&<small>Planar calculations in degrees. Use a local UTM zone to measure distance in meters.</small>}
        {data&&<div className="shape-summary">{data.points.length} observations
          {tree?' · '+data.edges.length+' edges · '+display(data.edges.reduce((n: number,e)=>n+e[2],0)):
           centers?method==='mean'?' · Vertex average':' · Area weighted':' · '+dups+' duplicates'}</div>}
        {data&&trace&&<PrimControls {...{data,trace,step,showBand,band,center}} index={progress} selected={state.selectedSlots||[]}
          chooseRoot={i=>{step(0);setRoot(i);}}
          chooseCenter={v=>{if(progress!==null)step(0);setCenter(v);}}
          select={slots=>send({owner,phase:'select',base:rev,slots,mode:'replace'})}/>}
        {tree?<><label>Edge Thickness<select id="geometry-width" value={width} onChange={e=>setWidth(+e.target.value)}>
          <option value={1}>Light</option><option value={1.8}>Normal</option><option value={3.5}>Strong</option>
        </select></label><label>Edge Color<input type="color" value={color} onChange={e=>setColor(e.target.value)}/></label>
        <label>ID variable<select id="geometry-id" value={field} onChange={e=>setField(e.target.value)}>
          {data?.identifiers.map(([f])=><option key={f}>{f}</option>)}</select></label></>:
         <><label>Output<select value={action} id="geometry-action" onChange={e=>setAction(e.target.value)}>
            <option value="layer">Save {title}</option>
            {centers?<option value="fields">Add {title} to Table</option>:<option value="duplicates">Save Duplicate IDs to Table</option>}
          </select></label>
          {action==='layer'?<><label>New layer<input id="geometry-layer" value={layer} onChange={e=>setCustom(e.target.value)}/></label>
             <button type="button" id="geometry-file" disabled={!data||!!problem} onClick={saveFile}>Save as Shapefile…</button>
             <small>ZIP · EPSG:{epsg} · All {data?.columns?.length||0} fields and row IDs. Save Layer keeps the selection in this project.</small>
             {saved&&<output id="geometry-saved" style={{fontSize:12,color:'#066c61',overflowWrap:'anywhere'}}>{saved}</output>}</>:
           action==='fields'?<><label>X field<input id="geometry-x" value={x} onChange={e=>setX(e.target.value)}/></label>
             <label>Y field<input id="geometry-y" value={y} onChange={e=>setY(e.target.value)}/></label></>:
             <><label>Duplicate field<input id="geometry-duplicate" value={dup} onChange={e=>setDup(e.target.value)}/></label>
               <small>Each duplicate stores the first matching row number (starting at 1). Original and unique points stay blank.</small>
               <button type="button" id="geometry-duplicates" disabled={!dups}
                 onClick={()=>send({owner,phase:'select',base:rev,mode:'replace',
                   slots:data!.duplicates.flatMap((head,i: number)=>head==null?[]:[i])})}>Select duplicates ({dups})</button></>}
         </>}
        {(error||data&&problem)&&<div role="alert">{error||problem}</div>}
        <div className="shape-actions"><button type="button" onClick={onClose}>Close</button>
          <button type="submit" disabled={!data||!!problem} id="geometry-save">
          {busy?'Saving…':tree?'Save GWT…':action==='layer'?'Save Layer':'Add to Table'}</button>
        </div>
      </fieldset>
    </form>
  </div>;
}

const css=`
.geometry-view{height:100%;display:grid;grid-template-columns:minmax(250px,1fr) minmax(240px,28%);color:#15395b;background:#f6f9fc;font:13px system-ui;font-variant-numeric:tabular-nums}
.geometry-view section{display:grid;grid-template-rows:auto minmax(0,1fr) auto;min-height:0;background:white;border-right:1px solid #d6e1eb}
.geometry-view header,.geometry-view footer{display:flex;gap:18px;align-items:center;flex-wrap:wrap;padding:12px 16px;color:#47708a}
.geometry-view strong{color:#15395b;font-size:17px}
.geometry-view .shape-map{width:100%;height:100%;cursor:crosshair}
.geometry-view .projection-picker{display:grid;gap:5px;min-width:0}
.geometry-view form{overflow:auto;padding:16px}
.geometry-view fieldset{border:0;padding:0;min-width:0;display:grid;gap:14px}
.geometry-view legend{font-size:16px;font-weight:650;margin-bottom:16px}
.geometry-view label{display:grid;gap:5px;font-size:12px;font-weight:550;min-width:0}
.geometry-view input,.geometry-view select,.geometry-view button{box-sizing:border-box;width:100%;min-width:0;border-radius:6px;background:white;border:1px solid #b8cad8;color:#15395b;height:32px;padding:4px 7px;font:13px system-ui}
@media(max-width:500px){.geometry-view{grid-template-columns:100%;grid-template-rows:minmax(0,38%) minmax(0,1fr)}.geometry-view header,.geometry-view footer{padding:4px 8px;gap:4px}}
.geometry-view .shape-actions{display:flex;gap:8px}
.geometry-view button{cursor:pointer;font-weight:600}
.geometry-view button[type=submit]{background:#056b6c;border-color:#056b6c;color:white}
.geometry-view button:disabled{opacity:.45;cursor:default}
.geometry-view small{font-size:12px;line-height:1.45;color:#527086}
.geometry-view [role=alert]{color:#9c341c}
.geometry-view .shape-summary{background:#e1f2ef;border-radius:7px;padding:10px;color:#046a65;font-weight:600}
`;
