import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord, RunModel} from './types.ts';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Projection,coordinateLabel} from './Projection.tsx';
import {derivedTitle,type DerivedSettings} from './classicMaps.ts';
import {shapeFields} from './geometry-outputs.ts';
import {createShapefile} from './shapefile.ts';

type Centers={keys:string[];points:number[][];epsg:number};
type GeometryResult = Centers & {
  columns: string[];
  outlines?: number[][][][];
  rings?: number[][][];
  mapPoints?: number[][];
  mapRings?: number[][][];
  method: string;
  duplicates: (number | null)[];
};

export function geometryCoordinates(data:Centers,i:number){
  const [x,y]=data.points[i];
  return 'X '+coordinateLabel(x,data.epsg)+' · Y '+coordinateLabel(y,data.epsg);
}

export function GeometryMarkers({data,locations,selected,zoom,stroke='white'}:{
  data:Centers;locations:number[][];selected:ReadonlySet<number>;zoom:number;stroke?:string;
}){
  return locations.map(([cx,cy],i)=><circle key={i} data-center-marker="" data-slot={i} data-id={data.keys[i]}
    data-selected={selected.has(i)} cx={cx} cy={cy} r={(selected.has(i)?5:locations.length>500?2.5:4)/zoom}
    fill={selected.has(i)?'#ec661e':'#075d6a'} stroke={stroke} vectorEffect="non-scaling-stroke">
    <title>{data.keys[i]+' · '+geometryCoordinates(data,i)}</title>
  </circle>);
}

export function useDerivedGeometry(settings:DerivedSettings|undefined,keys:string[],epoch:string|number,query:RunModel){
  const {method,epsg}=settings??{};
  const [result,setResult]=useState<{epoch:string|number;data:GeometryResult}>();
  const [error,setError]=useState('');
  const api=useRef(query),queue=useRef(Promise.resolve());
  api.current=query;
  // The desktop geometry channel accepts one request at a time, including
  // requests for attributes and optional shape overlays.
  function run(request:LegacyRecord){
    const task=queue.current.then(()=>api.current(request));
    queue.current=task.then(()=>{},()=>{});
    return task;
  }
  useEffect(()=>{
    if(!method)return;
    let disposed=false;
    setResult(undefined);setError('');
    run({model:'geometry',method,options:{epsg,precise:true,mapOverlay:true}}).then(value=>{
      if(disposed)return;
      const data=value as GeometryResult;
      if(data.epsg!==epsg||data.method!==method||data.keys.length!==keys.length||
         data.keys.some((key,i)=>key!==keys[i])||data.points.length!==keys.length||
         (epsg!==4326&&data.mapPoints?.length!==keys.length)||
         (method==='thiessen'&&(data.rings?.length!==keys.length||epsg!==4326&&data.mapRings?.length!==keys.length)))
        throw Error('Refresh the map before continuing.');
      setResult({epoch,data});
    }).catch(e=>{if(!disposed)setError(errorMessage(e))});
    return ()=>{disposed=true;};
  },[epoch,method,epsg,keys]);
  const data=result&&result.epoch===epoch&&result.data.method===method&&result.data.epsg===epsg?result.data:undefined;
  // Treat each Thiessen cell as its source row's polygon for classification,
  // picking and linked brushing. Keep export coordinates in the working CRS.
  const outlines=useMemo(()=>data&&({
    working:{points:data.points,outlines:data.rings?.map(r=>[r])??data.outlines},
    geographic:{points:data.mapPoints??data.points,outlines:(data.mapRings??data.rings)?.map(r=>[r])}
  }),[data]);
  return {data,error,run,outlines};
}

export function GeometrySettings({settings,configure,preview,name,epoch,select,hasLayers}:{
  settings:DerivedSettings;configure:(value:DerivedSettings)=>void;preview:ReturnType<typeof useDerivedGeometry>;
  name:string;epoch:string|number;select:(slots:number[])=>void;hasLayers:boolean;
}){
  const {method,epsg,action}=settings;
  const {data,run:query}=preview;
  const centers=method!=='thiessen',title=derivedTitle(method);
  const [error,setError]=useState(''),[busy,setBusy]=useState(false);
  const [x,setX]=useState('COORD_X'),[y,setY]=useState('COORD_Y');
  const [dup,setDup]=useState('DUP_IDS');
  const [custom,setCustom]=useState<string | null>(null);
  const [saved,setSaved]=useState('');
  const current=useRef<string|number>(null);
  useEffect(()=>{current.current=epoch;return ()=>{current.current=null;};},[epoch]);
  const layer=custom??name+' '+title;
  const dups=data?.duplicates?.filter((v)=>v!=null).length||0;

  const values=action==='fields'?[x.trim(),y.trim()]:[dup.trim()];
  const problem=action==='layer'?!layer.trim()?'Enter a layer name.':''
    :action==='duplicates'&&!dups?'No duplicate points in this projection.'
    :values.some(v=>!v||v.length>64)||new Set(values.map(v=>v.toLowerCase())).size!==values.length||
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
      if(action==='layer') await query({model:'save_shape',name:layer.trim(),method,epsg});
      else await query({model:'shape_fields',...shapeFields(data,action==='fields'?{xField:x,yField:y}:{duplicateField:dup})});
    }catch(e){setError(errorMessage(e));}
    finally{setBusy(false);}
  }
  return <form className="derived-settings" onSubmit={save} onChange={()=>{setError('');setSaved('');}}>
      <fieldset disabled={busy}>
        <legend>{title}</legend>
        {centers&&<label>Shape Centers<select value={method} id="geometry-method" onChange={e=>configure({...settings,method:e.target.value==='mean'?'mean':'centroid'})}>
          <option value="mean">Mean Centers</option><option value="centroid">Centroids</option></select></label>}
        <Projection value={epsg} select={epsg=>configure({...settings,epsg})}/>
        {hasLayers&&<label><input type="checkbox" data-project-layers="" checked={settings.showLayers}
          onChange={e=>configure({...settings,showLayers:e.target.checked})}/> Show other project layers</label>}
        {epsg===4326&&<small>Planar calculations in degrees. Use a local UTM zone to measure distance in meters.</small>}
        {data&&<div className="shape-summary">{data.points.length} observations
          {centers?method==='mean'?' · Vertex average':' · Area weighted':' · '+dups+' duplicates'}</div>}
        <label>Output<select value={action} id="geometry-action" onChange={e=>configure({...settings,action:e.target.value as DerivedSettings['action']})}>
          <option value="layer">Save {title}</option>
          {centers?<option value="fields">Add {title} to Table</option>:<option value="duplicates">Save Duplicate IDs to Table</option>}
        </select></label>
        {action==='layer'?<><label>New layer<input id="geometry-layer" value={layer} onChange={e=>setCustom(e.target.value)}/></label>
           <button type="button" id="geometry-file" disabled={!data||!!problem} onClick={saveFile}>Save as Shapefile…</button>
           <small>ZIP · EPSG:{epsg} · All {data?.columns?.length||0} fields and row IDs. Save Layer keeps the selection in this project.</small>
           {saved&&<output id="geometry-saved" style={{fontSize:12,overflowWrap:'anywhere'}}>{saved}</output>}</>:
         action==='fields'?<><label>X field<input id="geometry-x" value={x} onChange={e=>setX(e.target.value)}/></label>
           <label>Y field<input id="geometry-y" value={y} onChange={e=>setY(e.target.value)}/></label></>:
           <><label>Duplicate field<input id="geometry-duplicate" value={dup} onChange={e=>setDup(e.target.value)}/></label>
             <small>Each duplicate stores the first matching row number (starting at 1). Original and unique points stay blank.</small>
             <button type="button" id="geometry-duplicates" disabled={!dups}
               onClick={()=>select(data!.duplicates.flatMap((head,i)=>head==null?[]:[i]))}>Select duplicates ({dups})</button></>}
        {(error||data&&problem)&&<div role="alert">{error||problem}</div>}
        <button className="primary" type="submit" disabled={!data||!!problem} id="geometry-save">
          {busy?'Saving…':action==='layer'?'Save Layer':'Add to Table'}</button>
      </fieldset>
    </form>;
}
