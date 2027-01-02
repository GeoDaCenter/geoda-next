import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord, RunModel} from './types.ts';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import type {PrimSettings,PrimTreeData} from './PrimTree.tsx';
import {gwt,layoutPoint} from './geometry-layout.ts';
import {shapeFields} from './geometry-outputs.ts';
import menu from './geometry-actions.json';
import {usePlotText} from './locale.tsx';

type ShapeLayersResult = {
  points: number[][];
  edges: number[][];
  rings: number[][][];
  method: string;
};

type ShapeLayersOptions = {
  projection?: {mercator: boolean; middleX: number; middleY: number; z: number};
  extent?: number[];
};

type ShapeLayersTree = {
  columns: string[];
  keys: string[];
  identifiers: [string,string[]][];
  points: number[][];
  edges: number[][];
};

type ShapeLayersGeo = {
  extent?: number[];
  projection?: {mercator: boolean; middleX: number; middleY: number; z: number};
};

type ShapeLayersDisplay = {
  meanCenters: boolean;
  meanBorder: string;
  treeWidth: string;
  treeColor: string;
  centroids: boolean;
  spanningTree: boolean;
  thiessen: boolean;
};

const layers={mean:'meanCenters',centroid:'centroids',tree:'spanningTree',thiessen:'thiessen'} as const;
const widths={light:.5,normal:1,strong:2};

// Output from the Rust geometry model is in degrees. Use the exact Mercator
// transform of the owning map. Refitting an overlay would shift its features.
function artwork(result: ShapeLayersResult,{projection,extent}: ShapeLayersOptions,zoom: number){
  const [left,top,w,h]=extent??[],rad=Math.PI/180;
  const project=projection?(point: number[])=>layoutPoint(projection,point):([x,y]: number[])=>[(x*rad-left)*584/w,(-Math.asinh(Math.tan(Math.max(-85.05112878,Math.min(85.05112878,y))*rad))-top)*370/h];
  const points=result.points.map(project);
  if(result.method==='tree')return <path data-tree-edges={result.edges.length} vectorEffect="non-scaling-stroke"
    d={result.edges.map(([a,b]: number[])=>'M'+points[a]+'L'+points[b]).join('')}/>;
  if(result.method==='thiessen')return <path data-cells={result.rings.length} vectorEffect="non-scaling-stroke"
    d={result.rings.map((r: number[][])=>r.length?'M'+r.map(project).join('L')+'Z':'').join('')}/>;
  return points.map(([cx,cy]: number[],i: number)=><circle key={i} {...{cx,cy}} r={2.1/zoom} vectorEffect="non-scaling-stroke"/>);
}

export function downloadTree(tree:ShapeLayersTree,layer:string,field:string){
  const file=new Blob([gwt(tree,layer,field)],{type:'text/plain'});
  const a=document.createElement('a'),url=URL.createObjectURL(file);
  a.download=layer+' MST.gwt';a.href=url;
  try{a.click()}finally{setTimeout(()=>URL.revokeObjectURL(url),30000)}
}

function TreeFile({request,run,close,layer}: {
  request: (name: string) => Promise<LegacyRecord>;
  run: RunModel;
  close: () => void;
  layer: string;
}){
  const t=usePlotText(),dialog=useRef<HTMLDialogElement>(null);
  const [tree,set]=useState<ShapeLayersTree | null>(null),[field,select]=useState(''),[adding,add]=useState(false);
  const [error,warn]=useState(''),[busy,wait]=useState(false),[name,rename]=useState('POLY_ID');
  useEffect(()=>{
    const el=dialog.current!;
    let live=true;
    el.showModal();
    request('tree').then((data: LegacyRecord)=>{if(live)set(data as ShapeLayersTree)},(e: Error)=>{if(live)warn(e.message)});
    return ()=>{live=false;el.close()};
  },[]);
  async function submit(e: React.SubmitEvent<HTMLFormElement>){
    e.preventDefault();
    if(!tree||busy)return;
    wait(true);warn('');
    try{
      if(adding){
        const field=name.trim();
        if(!field||tree.columns.some((k: string)=>k.toLowerCase()===field.toLowerCase()))throw Error(t('Choose distinct new field names.'));
        await run({model:'shape_fields',keys:tree.keys,fields:[{field,values:tree.keys.map((_: unknown,i: number)=>i+1)}]});
      }else{
        downloadTree(tree,layer,field);
      }
      close();
    }catch(e){warn(t(errorMessage(e)));wait(false)}
  }
  const title=t(adding?'Add New ID Variable':'Select ID Variable Dialog');
  const cancel=()=>{warn('');if(adding)add(false);else close()};
  return <dialog ref={dialog} data-tree-dialog="" aria-label={title} style={{border:'1px solid #a3baca',borderRadius:8,color:'inherit'}}
    onCancel={e=>{e.preventDefault();if(!busy)cancel()}}>
    <form onSubmit={submit}><fieldset className="nm-save" disabled={!tree||busy} style={{border:0}}>
      <strong>{title}</strong>
      {adding?<>
        <label>{t('New ID variable')}<input type="text" value={name} onChange={e=>rename(e.target.value)} maxLength={64}/></label>
        <label>{t('Existing Variables')}<select size={5} aria-label={t('Existing Variables')}>
          {tree!.columns.map((k: string)=><option key={k}>{k}</option>)}
        </select></label>
      </>:<>
        <label>{t('Select ID Variable')}<select value={field} onChange={e=>select(e.target.value)}>
          <option value="">{t('Choose…')}</option>
          {tree?.identifiers.map(([id])=><option key={id}>{id}</option>)}
        </select></label>
        <button type="button" data-add-id="" onClick={()=>add(true)}>{t('Add ID Variable…')}</button>
        <small>{t('Only complete unique IDs are listed.')}</small>
      </>}
      <button type="submit" className="nm-primary" disabled={adding?!name.trim():!field}>{t('OK')}</button>
    </fieldset></form>
    {error&&<div role="alert">{error}</div>}
    <div className="xp-row"><button type="button" disabled={busy} onClick={cancel}>{t('Cancel')}</button></div>
  </dialog>;
}

function ShapeFields({method,request,close,run}: {
  method: string;
  request: (name: string) => Promise<LegacyRecord>;
  close: () => void;
  run: RunModel;
}){
  const t=usePlotText(),dialog=useRef<HTMLDialogElement>(null);
  const duplicates=method==='thiessen';
  const [names,set]=useState(duplicates?{duplicateField:'DUP_IDS'}:{xField:'COORD_X',yField:'COORD_Y'});
  const [enabled,check]=useState(Object.keys(names));
  const [error,warn]=useState(''),[busy,wait]=useState(false);
  useEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    return ()=>el.close();
  },[]);
  async function save(e: React.SubmitEvent<HTMLFormElement>){
    e.preventDefault();
    if(busy||!enabled.length)return;
    wait(true);warn('');
    try{
      const result=await request(method);
      const outputs=Object.fromEntries(enabled.map(k=>[k,names[k as keyof typeof names]]));
      await run({model:'shape_fields',...shapeFields(result,outputs as Parameters<typeof shapeFields>[1])});
      close();
    }catch(e){warn(t(errorMessage(e)));wait(false)}
  }
  const title=duplicates?menu.thiessen.actions.duplicates:menu.centers.actions[method+'Fields' as keyof typeof menu.centers.actions];
  return <dialog ref={dialog} data-shape-fields={method} aria-label={t(title)}
    onCancel={e=>{e.preventDefault();if(!busy)close()}} style={{border:'1px solid #a3baca',borderRadius:8,color:'inherit'}}>
    <form onSubmit={save}><fieldset className="nm-save" disabled={busy} style={{border:0}}>
      <strong>{t(title)}</strong>
      {Object.keys(names).map((key,i)=><label key={key}>
        <input type="checkbox" checked={enabled.includes(key)} onChange={e=>check(e.target.checked?[...enabled,key]:enabled.filter(k=>k!==key))}/>
        {t(duplicates?'Duplicate ID':i?'Y-Coordinates':'X-Coordinates')}
        <input type="text" data-shape-name={key} maxLength={64} value={names[key as keyof typeof names]} onChange={e=>set({...names,[key]:e.target.value})}/>
      </label>)}
      {error&&<span role="alert">{error}</span>}
      <div className="xp-row">
        <button type="submit" className="nm-primary" disabled={!enabled.length||enabled.some(k=>!names[k as keyof typeof names]!.trim())}>{t('OK')}</button>
        <button type="button" onClick={close}>{t('Close')}</button>
      </div>
    </fieldset></form>
  </dialog>;
}

export function useShapeLayers<D extends ShapeLayersDisplay>({epoch,data,geo,run,display,setDisplay,enabled,treeResult,prim,derived,zoom=1}: {
  epoch: string | number;
  data: {keys: string[]; name: string; pointsOnly?: boolean; geometry?: {type:string}[]};
  geo: ShapeLayersGeo;
  run: RunModel;
  display: D;
  setDisplay: React.Dispatch<React.SetStateAction<D>>;
  derived?:{method:string;epsg:number};
  prim?:PrimSettings; enabled:boolean; treeResult?:LegacyRecord; zoom?:number;
}){
  const t=usePlotText();
  const points=useMemo(()=>data.pointsOnly??data.geometry!.every((g)=>g?.type==='Point'),[data.geometry,data.pointsOnly]);
  const [ready,setReady]=useState<LegacyRecord>({});
  const [error,report]=useState('');
  const pending=useRef(new Map()),queue=useRef(Promise.resolve()),query=useRef(run);
  query.current=run;
  const supported=!!(geo.extent||geo.projection)&&data.keys.length<=50000;
  const treeKey=epoch+'/prim/'+JSON.stringify(prim);
  function request(method: string,custom?:PrimSettings){
    if(method===derived?.method)return Promise.resolve(derived);
    if(method==='tree'&&treeResult)return Promise.resolve(treeResult);
    const key=custom?treeKey:epoch+'/'+method;
    if(!pending.current.has(key)){
      const options=custom?{...custom,trace:true,mapOverlay:true}:{epsg:4326,precise:true,trace:method==='tree'};
      // Retain only the current tree when changing projections or starting rows.
      if(custom)for(const old of pending.current.keys())if(old.startsWith(epoch+'/prim/'))pending.current.delete(old);
      const job=queue.current.then(()=>query.current({model:'geometry',method,options})).then(result=>{
        if(!Array.isArray(result.keys)||result.keys.length!==data.keys.length||result.keys.some((key: string,i: number)=>key!==data.keys[i]))throw Error(t('Refresh the map before continuing.'));
        if(custom&&custom.epsg!==4326&&(!Array.isArray(result.mapPoints)||result.mapPoints.length!==data.keys.length))
          throw Error(t('Refresh the map before continuing.'));
        return result;
      });
      pending.current.set(key,job);
      queue.current=job.then(()=>{},()=>{pending.current.delete(key)});
    }
    return pending.current.get(key);
  }
  const [tree,setTree]=useState<{key:string;data:PrimTreeData}>();
  const active=Object.keys(layers).filter(k=>enabled&&k!==derived?.method&&display[layers[k as keyof typeof layers]]).join(',');
  useEffect(()=>{
    let stale=false;
    report('');
    if(!active)return;
    for(const method of active.split(',')){
      const load=async()=>{
        if(!supported||method==='thiessen'&&!points)throw Error(t('This overlay is unavailable for the current geometry.'));
        const result=await request(method,method==='tree'?prim:undefined);
        if(stale)return;
        if(method==='tree'&&prim)setTree({key:treeKey,data:result});
        else setReady(last=>last[method]===result?last:{...last,[method]:result});
      };
      load().catch(e=>{if(!stale)report(e.message)});
    }
    return ()=>{stale=true};
  },[active,epoch,supported,points,treeKey]);
  const shapes=useMemo(()=>geo.extent||geo.projection?Object.fromEntries(Object.entries(ready).map(([method,result])=>
    [method,artwork(result as ShapeLayersResult,geo,zoom)])):{},[ready,geo,zoom]);
  const update=(patch: LegacyRecord)=>setDisplay(prev=>({...prev,...patch}));
  function toggle(method: string,label: string){
    const key=layers[method as keyof typeof layers];
    return <label><input type="checkbox" data-shape-layer={method} checked={method===derived?.method||display[key]}
      disabled={method===derived?.method||!display[key]&&(!supported||method==='thiessen'&&(!points||data.keys.length>4096))}
      onChange={e=>update({[key]:e.target.checked})}/>{t(label)}</label>;
  }
  const [fields,open]=useState('');
  function action(method: string,write: boolean){
    const cells=method==='thiessen';
    const label=cells?menu.thiessen.actions[write?'duplicates':'save']:menu.centers.actions[method+(write?'Fields':'Save') as keyof typeof menu.centers.actions];
    const filename=data.name+' '+({mean:'Mean Centers',centroid:'Centroids',thiessen:'Thiessen'})[method];
    return <button data-shape-action={method+(write?'Fields':'Save')} disabled={!supported||cells&&(!points||data.keys.length>4096)}
      onClick={()=>write?open(method):run({model:'shape_dialog',method,filename,epsg:method===derived?.method?derived.epsg:4326}).catch(e=>report(e.message))}>{t(label)}</button>;
  }
  const pages={
    [menu.centers.label]:<>
      {action('mean',true)}
      {action('centroid',true)}
      {toggle('mean',menu.centers.actions.mean)}
      {(display.meanCenters||derived?.method==='mean')&&<label><input data-mean-border="" type="color" value={display.meanBorder}
        onChange={e=>update({meanBorder:e.target.value})}/>{t('Mean Centers border')}</label>}
      {toggle('centroid',menu.centers.actions.centroid)}
      {action('mean',false)}
      {action('centroid',false)}
    </>,
    [menu.thiessen.label]:<>
      {toggle('thiessen',menu.thiessen.actions.display)}
      {action('thiessen',false)}
      {action('thiessen',true)}
    </>,
    [menu.tree.label]:<>
      {toggle('tree',menu.tree.actions.display)}
      <button data-shape-action="treeSave" disabled={!supported} onClick={()=>open('tree')}>{t(menu.tree.actions.save)}</button>
      <label>{t('Change Edge Thickness')}<select data-tree-width="" value={display.treeWidth} onChange={e=>update({treeWidth:e.target.value})}>
        {['Light','Normal','Strong'].map(label=><option key={label} value={label.toLowerCase()}>{t(label)}</option>)}
      </select></label>
      <label><input data-tree-color="" type="color" value={display.treeColor} onChange={e=>update({treeColor:e.target.value})}/>{t('Change Edge Color')}</label>
    </>
  };
  const overlay=<g pointerEvents="none" fill="none" stroke="#172a34">
    {['thiessen','tree','mean','centroid'].map(method=>method!==derived?.method&&display[layers[method as keyof typeof layers]]&&shapes[method]&&
      <g key={method} data-geometry={method} fill={method==='mean'?'#172a34':undefined}
        stroke={method==='tree'?display.treeColor:method==='mean'?display.meanBorder:undefined}
        strokeWidth={method==='tree'?widths[display.treeWidth as keyof typeof widths]:.9}>{shapes[method]}</g>)}
  </g>;
  const dialog=fields==='tree'?<TreeFile request={()=>request('tree',prim)} run={run} layer={data.name} close={()=>open('')}/>:fields&&<ShapeFields method={fields} request={request} close={()=>open('')} run={run}/>;
  const primData=prim&&display.spanningTree&&tree?.key===treeKey?tree.data:undefined;
  const complete=!active||active.split(',').every(k=>k==='tree'&&prim?!!primData:!!shapes[k]);
  // Heat-map bandwidth always needs the geographic threshold, in degrees.
  return {primData,pages,overlay,error,dialog,points,request,ready:complete&&!error};
}
