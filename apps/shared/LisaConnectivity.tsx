import type {LegacyRecord} from './types.ts';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {useDark} from './Appearance.tsx';
import {usePlotText} from './locale.tsx';

type GraphOptions = {
  showGraph: boolean;
  showNeighbors: boolean;
  hideMap: boolean;
  thickness: string;
  edgeColor: string;
  selectedOutline: string;
  selectedFill: string | null;
  neighborFill: string | null;
};
type LisaConnectivityPatch = Partial<GraphOptions> & {matrix?: string};
type LisaConnectivityState = {options: GraphOptions; configure: (patch: LisaConnectivityPatch) => void};
export type LisaConnectivityDisplay = {
  connectivity: LisaConnectivityState;
  graphSpec: {
    name: string;
    params: {centroids?: boolean; knn?: {k: number; metric: string; epsg: number}};
  };
  epoch: number | string;
  selectionFocus?: boolean;
  run: (request: LegacyRecord) => Promise<LegacyRecord>;
  warn?: (message: string) => void;
};
type LisaConnectivityGeo = {
  centers?: (number[] | null)[];
  project?: (point: [number, number]) => number[];
};
type GraphRows = {centers: [number, number][]; neighbors: number[][]};
type LisaConnectivityLoaded = {key: string; error?: string} & Partial<GraphRows>;
type LisaConnectivityGraph = ReturnType<typeof useLisaGraph>;
type LisaConnectivityProps = {fill: string; stroke: string; strokeWidth: number};

const initial:GraphOptions={showGraph:false,showNeighbors:false,hideMap:false,thickness:'normal',edgeColor:'#373737',
  selectedOutline:'#e02020',selectedFill:null,neighborFill:null};
export const widths={light:.5,normal:1,strong:2};

// Each LISA result owns these display settings. Do not change the project's
// active weight or create a new selection just to inspect a neighborhood.
export function useLisaConnectivity(){
  const [options,set]=useState(initial);
  function configure(patch: LisaConnectivityPatch){
    set(previous=>{
      const next={...previous,...patch};
      if(!next.showGraph)next.hideMap=false;
      return next;
    });
  }
  return {options,configure};
}

export function ConnectivityMenu({state:{options:o,configure},defaults=initial}: { state: LisaConnectivityState; defaults?: LisaConnectivityPatch }){
  const t=usePlotText();
  function toggle(key: 'showNeighbors'|'showGraph'|'hideMap',label: string,disabled=false){
    return <label><input type="checkbox" data-connect={key} checked={o[key]} disabled={disabled}
      onChange={e=>configure({[key]:e.target.checked})}/>{t(label)}</label>;
  }
  function color(key: 'neighborFill'|'edgeColor'|'selectedFill'|'selectedOutline',label: string,fallback: string | null,disabled: boolean){
    return <label><input type="color" data-connect={key} value={o[key]??fallback??undefined} disabled={disabled}
      onChange={e=>configure({[key]:e.target.value})}/>{t(label)}</label>;
  }
  return <>
    {toggle('showNeighbors','Show Selection and Neighbors')}
    {color('neighborFill','Change Fill Color of Neighbors','#eeeeee',!o.showNeighbors)}
    {toggle('showGraph','Show Graph')}
    <label>{t('Change Edge Thickness')}
      <select data-connect="thickness" disabled={!o.showGraph} value={o.thickness}
        onChange={e=>configure({thickness:e.target.value})}>
        {['Light','Normal','Strong'].map(label=><option key={label} value={label.toLowerCase()}>{t(label)}</option>)}
      </select>
    </label>
    {color('edgeColor','Change Edge Color',null,!o.showGraph)}
    {toggle('hideMap','Hide Map',!o.showGraph)}
    {color('selectedOutline','Change Outline Color of Selected',null,!o.showGraph&&!o.showNeighbors)}
    {color('selectedFill','Change Fill Color of Selected','#ef4444',!o.showGraph&&!o.showNeighbors)}
    <button data-connect="reset" onClick={()=>configure(defaults)}>{t('Reset')}</button>
  </>;
}

export function useLisaGraph(display: LisaConnectivityDisplay,geo: LisaConnectivityGeo,selected: number[],hover: number | null,split: LegacyRecord | null | undefined | boolean,z: number){
  const {options:o,configure}=display.connectivity;
  const [loaded,receive]=useState<LisaConnectivityLoaded | null>(null);
  const live=useRef<LisaConnectivityDisplay | null>(undefined);
  live.current=display;
  const enabled=!split&&(o.showGraph||o.showNeighbors);
  const key=JSON.stringify([display.epoch,display.graphSpec]);
  useEffect(()=>{
    if(!enabled||loaded?.key===key&&loaded.neighbors)return;
    let current=true;
    const {name,params}=live.current!.graphSpec;
    live.current!.run({model:'weights22',options:{action:'lisaGraph',name,params}}).then(rows=>{
      const {neighbors,centers}=rows as GraphRows;
      if(params.centroids&&centers?.length!==neighbors.length)throw Error('Missing graph centers.');
      if(current)receive({key,neighbors,centers});
    }).catch((e: Error)=>{
      if(current){live.current!.warn?.(e.message);receive({key,error:e.message})}
    });
    return ()=>{current=false};
  },[key,enabled]);
  const graph=enabled&&loaded?.key===key?loaded:null;
  const focus=o.showNeighbors?(hover!=null?[hover]:selected):display.selectionFocus&&o.showGraph?selected:[];
  const slots=focus.join();
  const model=useMemo(()=>{
    const neighbors=new Set<number>(),marked=new Set(focus);
    let d='',edges=0;
    if(graph?.neighbors){
      const rows=graph.neighbors;
      const centers=geo.project?graph.centers!.map(p=>p&&geo.project!(p)):geo.centers!;
      const seen=new Set();
      const visit=(i: number)=>{
        const a=centers[i];
        for(const j of rows[i]||[]){
          if(j===i)continue;
          if(o.showNeighbors&&marked.size&&!marked.has(j))neighbors.add(j);
          if(!o.showGraph||!a||!centers[j])continue;
          // Draw reciprocal links once. For a focused selection, only
          // outgoing neighbors belong to the selected row's neighborhood.
          const pair=Math.min(i,j)*rows.length+Math.max(i,j);
          if(seen.has(pair))continue;
          seen.add(pair);
          const b=centers[j];
          d+='M'+a[0]+','+a[1]+'L'+b[0]+','+b[1];
          edges++;
        }
      };
      if(marked.size)marked.forEach(visit);
      else if(o.showGraph)rows.forEach((_: unknown,i: number)=>visit(i));
    }
    return {neighbors,marked,d,edges};
  },[graph,geo,slots,o.showGraph,o.showNeighbors]);
  const {neighbors,marked,d,edges}=model;
  const ready=!enabled||!!graph?.neighbors;
  const hidden=ready&&enabled&&o.hideMap;
  function symbol(i: number,active: Set<number>,fill: string,stroke: string,width: number){
    const linked=neighbors.has(i);
    const focus=!!graph?.neighbors&&o.showNeighbors&&marked.size>0;
    const chosen=focus?marked.has(i):active.has(i);
    const faded=(focus||active.size>0)&&!chosen&&!linked;
    if(chosen&&enabled&&ready){
      fill=o.selectedFill??fill;
      stroke=o.selectedOutline;
      width=1.3;
    }else if(linked){
      fill=o.neighborFill??fill;
      stroke='#171717';
      width=1;
    }
    return {fill,stroke,width,opacity:faded?(focus ? .25 : .43):1,linked};
  }
  const width=widths[o.thickness as keyof typeof widths];
  const artwork=d&&<path data-graph-edges={edges} d={d} stroke={o.edgeColor} strokeOpacity=".6"
    strokeWidth={width} vectorEffect="non-scaling-stroke" strokeLinecap="round" pointerEvents="none" fill="none"/>;
  function draw(ctx: CanvasRenderingContext2D){
    if(!d)return;
    ctx.save();
    ctx.globalAlpha=.6;
    ctx.lineCap='round';
    ctx.strokeStyle=o.edgeColor;
    ctx.lineWidth=width/z;
    ctx.stroke(new Path2D(d));
    ctx.restore();
  }
  const summary={...o,ready,edges,neighbors:neighbors.size,error:graph?.error};
  return {summary,configure,artwork,draw,symbol,hidden,adjacency:graph?.neighbors};
}
// Map overlays pin a named matrix when the user enables them. The label in
// the picker may follow the active matrix until then. A reset releases it.
export function useMapGraph({saved,run,epoch,activeWeights,weightNames=[],centers,project,selected}: {
  saved?:LisaConnectivityPatch|null; run:(request:LegacyRecord)=>Promise<LegacyRecord>; epoch:string | number; activeWeights:string; weightNames?:string[];
  centers?:(number[]|null)[]; project?:(point:[number,number])=>number[]; selected:Iterable<number>;
}){
  const t=usePlotText();
  const [settings,set]=useState<LisaConnectivityPatch | undefined>(saved??undefined);
  const [hover,inspect]=useState<number | null>(null);
  const name=settings?.matrix||activeWeights||weightNames[0]||'';
  const available=weightNames.includes(name);
  const night=useDark();
  const options={...initial,...settings};
  if(night&&!settings?.edgeColor)options.edgeColor='#bad7ef';
  function configure(patch: LisaConnectivityPatch){
    if(patch===initial){set(undefined);inspect(null);return}
    if(patch.showNeighbors===false)inspect(null);
    set(previous=>{
      const next: LisaConnectivityPatch={matrix:name,...previous,...patch};
      if(patch.showGraph===false)next.hideMap=false;
      return next;
    });
  }
  const enabled=!!(options.showGraph||options.showNeighbors);
  const geo=useMemo(()=>({centers,project}),[centers,project]);
  const graph=useLisaGraph({epoch,run,graphSpec:{name,params:project?{centroids:true}:{}},selectionFocus:true,
    connectivity:{options,configure}},geo,Array.from(selected),hover,!available||(!centers&&!project),1);
  const {ready,edges,neighbors,error}=graph.summary;
  const problem=!available&&settings?'Choose an available weights matrix.':error;
  const page=<div className="map-connectivity" data-map-connectivity="">
    <style>{'.map-connectivity label{display:flex;align-items:center;justify-content:space-between;gap:5px;padding:5px 4px}.map-connectivity input,.map-connectivity select{margin:0;min-height:0;flex-shrink:0}.map-connectivity select{max-width:125px}.map-connectivity input[type=color]{width:32px;padding:1px}.map-connectivity input[type=checkbox]{width:auto}'}</style>
    {weightNames.length>0?<label>{t('Weights')}
      <select data-graph-matrix="" value={name} onChange={e=>configure({matrix:e.target.value})}>
        {!available&&<option disabled value={name}>{name}</option>}
        {weightNames.map(n=><option key={n}>{n}</option>)}
      </select>
    </label>:<small>{t('Create or load weights in Tools → Weights Manager.')}</small>}
    {available?<ConnectivityMenu state={{options,configure}}/>:
      settings&&<button data-connect="reset" onClick={()=>configure(initial)}>{t('Reset')}</button>}
    {problem&&<small role="alert">{t(problem)}</small>}
  </div>;
  return {settings,page,inspect:options.showNeighbors?inspect:undefined,
    summary:settings?{ready:ready&&!problem,edges,neighbors,error:problem}:undefined,
    graph:enabled&&available&&ready?graph:null};
}

export function graphMark<Props extends LisaConnectivityProps>(graph: LisaConnectivityGraph | null | undefined,i: number,selected: Set<number>,props: Props){
  if(!graph)return props;
  const {fill,stroke,width,opacity,linked}=graph.symbol(i,selected,props.fill,props.stroke,props.strokeWidth);
  return {...props,fill,stroke,strokeWidth:width,opacity:graph.hidden?0:opacity,'data-neighbor':linked};
}
