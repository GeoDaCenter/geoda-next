import type {DistanceWeightsTime, DistanceWeightsParams} from './DistanceWeights.tsx';
import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord, StudyData, SelectSlots, RunModel, RecordView} from './types.ts';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {usePlotText} from './locale.tsx';
import {kernelNames,bandwidthNames} from './kernel-weights.ts';
import {WindowFrame} from './WindowFrame.tsx';
import {ConnectivityMenu} from './LisaConnectivity.tsx';
import {connectivityDisplay} from './view-state.ts';
import {useDegreeImage} from './DegreeImage.tsx';
import {ConnectivitySave} from './ConnectivitySave.tsx';
import {ConnectivityHistogram} from './ConnectivityHistogram.tsx';
import {periodLabel} from './periods.ts';
import {BlockFields,DistanceWeights,distanceProblem} from './DistanceWeights.tsx';
import {AdvancedWeights} from './AdvancedWeights.tsx';
import {Isolates} from './NeighborSelection.tsx';
import {WeightOperations} from './WeightsOperations.tsx';
import {WeightsId} from './WeightsId.tsx';
import {WeightsFile} from './WeightsFile.tsx';

import {WeightsComponents,DistanceThreshold} from './DistanceThreshold.tsx';
import {automaticDistanceThreshold,distanceUnits} from './weights-components.ts';

type WeightsManagerEntry = LegacyRecord & {
  params: LegacyRecord & {
    fields: string[];
    family: string;
    method: string;
    threshold: number;
    kernel: string;
    bandwidth: string;
    diagonal: number;
    order: number;
    includeLower: number;
    precision: number;
    power: number;
    k: number;
    ties: string;
    tieSeed: number;
    left: number;
    right: number;
    additional: number;
    block: number;
    blockFields: number;
    source: string;
    embeddingLabel: number;
    dimensions: number;
    center: string;
    metric: string;
  };
  summary: LegacyRecord & {
    n: number;
    links: number;
    symmetric: boolean;
    min: number;
    max: number;
    mean: number;
    median: number;
    density: number;
    islands: number;
  };
  id: string;
  kind: string;
  name: string;
};

type WeightsManagerMatrix = {neighbors: number[][]; values: number[][]};

type WeightsManagerPlan = LegacyRecord & {
  dependents: WeightsManagerDependentItem[];
  name: string;
  closeWindows: string[];
};

type WeightsManagerDependentItem = LegacyRecord & {
  fields: string[];
  id: string;
  kind: string;
};

type WeightsManagerView = LegacyRecord & {
  options: LegacyRecord & {
    camera?: number[];
    weightsName: string;
    connectivity: string;
    display: LegacyRecord;
    legendWidth: number;
    legendPosition: number[];
    statistics: boolean;
    status: boolean;
    background: string;
    axes: boolean;
    barColor: string;
    intervals: number;
  };
  resumeWeights?: LegacyRecord & {params: DistanceWeightsParams; name: string; id: string; kind: string};
};

type WeightsManagerData = StudyData & {
  fields: string[];
  geometry: import('./types.ts').StudyGeometry[];
  epsg: number;
};

type WeightsManagerWarning = LegacyRecord & {
  edit: WeightsManagerOther & {params: {threshold: number}};
  summary: WeightsManagerEntry['summary'];
  minimum: number;
};

type WeightsManagerPatch = LegacyRecord & {
  showGraph: boolean;
};

type WeightsManagerTarget = WeightsManagerResult;

export type WeightsManagerResult = LegacyRecord & {
  entry: WeightsManagerEntry;
  matrix: WeightsManagerMatrix;
  ids: string[];
  isolates: number[];
  colors: string[];
};

type WeightsManagerSave = WeightsManagerResult;

type WeightsManagerFile = LegacyRecord & {
  text: string;
  format: string;
};

type WeightsManagerNext = WeightsManagerResult & {entries: WeightsManagerEntry[]; active: string};

type WeightsManagerOther = LegacyRecord & {
  action: string;
};

type WeightsManagerGeometryItem = LegacyRecord & {
  type: string;
};


const tabs={queen:'Contiguity Weight',distance:'Distance Weight',advanced:'Advanced'};
const views={histogram:'Histogram',map:'Map',graph:'Graph'};
const formatCount=(x: number)=>Number(x).toLocaleString('en-US',{maximumFractionDigits:2});
const keyName=(key: string)=>key==='__geoda_id'?'Record key':key;
function Properties({entry,matrix,epsg,time}: {
  entry: WeightsManagerEntry;
  matrix: WeightsManagerMatrix;
  epsg: number;
  time: LegacyRecord;
}){
  const t=usePlotText();
  const {id,kind,summary:s,params:p}=entry;
  const kernel=p.family==='kernel';
  const method=p.method||(kind==='distance'?'band':'');
  const threshold=useMemo(()=>p.threshold??(kind==='distance'&&method==='band'?automaticDistanceThreshold(matrix.values):null),
    [matrix,kind,method,p.threshold]);
  const derived={block:'Block weights',inclusive:'Make Symmetric · Union',mutual:'Make Symmetric · Intersection',union:'Union',intersection:'Intersection',average:'Average with transpose'};
  const fields={
    Type:derived[method as keyof typeof derived]?t(derived[method as keyof typeof derived]):kernel?t('Kernel'):[kind,p.family,method].filter(Boolean).map(k=>t(({queen:'Queen',rook:'Rook'} as Record<string, string>)[k]||k)).join(' · '),
    ...(kernel?{'Kernel function':t(kernelNames[(p.kernel??'epanechnikov') as keyof typeof kernelNames]),
      Bandwidth:t(bandwidthNames[(p.bandwidth??'manual') as keyof typeof bandwidthNames]),
      Diagonal:t(p.diagonal?'Apply kernel to diagonal weights':'Diagonal weights = 1')}:{}),
    'ID variable':id==='__geoda_id'?t('Record key'):id,
    ...(p.order?{Order:p.order,'Include lower orders':t(p.includeLower?'Yes':'No'),'Precision threshold':p.precision}:{}),
    ...(p.family==='inverse'?{Power:p.power??1}:{}),
    ...(p.k&&method==='knn'?{'Neighbors (k)':p.k}:{}),
    ...(!kernel&&p.method==='knn'?{'Ties at k':p.ties==='random'?'Random · '+(p.tieSeed??123456789):p.ties==='all'?'All':'Source order'}:{}),
    ...(p.left?{'Source matrices':[p.left,p.right,...(Array.isArray(p.additional)?p.additional:[])].filter(Boolean).join(' · ')}:{}),
    ...(p.block?{'Block variables':[p.block,...(Array.isArray(p.blockFields)?p.blockFields:[])].map(f=>periodLabel(time,f)).join(' · ')}:{}),
    ...(method==='knn'||method==='band'?{'Distance units':p.source==='embedding'?t('embedding units'):distanceUnits(p,epsg),
        'Distance source':p.source==='embedding'?p.embeddingLabel+' · '+p.dimensions+'D':Array.isArray(p.fields)&&p.fields.length?p.fields.map((f: string)=>periodLabel(time,f)).join(' · '):
        p.center==='mean'?'Mean Center':'Centroid','Metric':({km:'Arc (km)',mi:'Arc (mi)',manhattan:'Manhattan'} as Record<string, string>)[p.metric]||'Euclidean'}:{}),
    ...(threshold!=null&&method==='band'?{Threshold:threshold}:{}),
    Observations:s.n,Links:s.links,
    Symmetric:t(s.symmetric?'Yes':'No'),
    'Min / Max':s.min+' / '+s.max,
    'Mean neighbors':formatCount(s.mean),
    Median:formatCount(s.median),
    'Non-zero':formatCount(s.density)+'%',
    Isolates:s.islands
  };
  return <dl className="wm-summary">
    {Object.entries(fields).map(([k,v])=><React.Fragment key={k}>
      <dt>{t(k)}</dt><dd data-property={k}>{typeof v==='string'&&['Metric','Distance units'].includes(k)?t(v):v}</dd>
    </React.Fragment>)}
  </dl>;
}

function RemoveWeights({plan:{name,dependents},cancel,confirm}: { plan: WeightsManagerPlan; cancel: () => void; confirm: () => void }){
  const t=usePlotText();
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const el=dialog.current!;el.showModal();return ()=>el.close()},[]);
  return <dialog ref={dialog} onCancel={cancel} aria-label="Remove weights">
    <p>{t('Close dependent windows and remove these weights?')}</p>
    <strong>{name} · {dependents.length} {t('dependent windows')}</strong>
    <ul>{dependents.map((d: WeightsManagerDependentItem)=><li key={d.id}>{t(d.kind==='weights22'?'Connectivity':d.kind)} · {d.fields?.join(' × ')}</li>)}</ul>
    <button autoFocus onClick={cancel}>{t('Cancel')}</button> <button id="confirm-remove-weights" onClick={confirm}>{t('Remove')}</button>
  </dialog>;
}

function PrecisionHelp({close}: { close: () => void }){
  const t=usePlotText(),ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const el=ref.current!;el.showModal();return ()=>el.close()},[]);
  return <dialog id="weights22-precision-help" aria-labelledby="precision-title" ref={ref} onCancel={close}>
    <strong id="precision-title">{t('About Precision Threshold')}</strong>
    <p>{t('A small tolerance can bridge gaps between polygon boundaries. Use the layer’s units, for example 0.0000001 degrees. Check the histogram for isolates before creating weights.')}</p>
    <button type="button" className="wm-primary" onClick={close}>{t('OK')}</button>
  </dialog>;
}

function IntervalDialog({intervals,entry,apply,close}: {
  intervals: number;
  entry: WeightsManagerEntry;
  apply: (index: number) => void;
  close: () => void;
}){
  const t=usePlotText(),dialog=useRef<HTMLDialogElement>(null);
  const max=Math.min(120,entry.summary.max-entry.summary.min+1);
  const [value,change]=useState(String(intervals?Math.min(intervals,max):max));
  useEffect(()=>{dialog.current?.showModal();dialog.current!.querySelector('input')?.select()},[]);
  const valid=Number.isInteger(+value)&&+value>=1&&+value<=max;
  return <dialog ref={dialog} aria-label={t('Intervals in the Histogram')} onCancel={close}>
    <form onSubmit={e=>{e.preventDefault();if(valid){apply(+value);close()}}}>
      <strong>{t('Intervals in the Histogram')}</strong>
      <label>{t('Intervals')} (1–{max})
        <input id="connectivity-intervals" type="number" min="1" max={max} required value={value}
          onChange={e=>change(e.target.value)}/>
      </label>
      <div className="wm-row">
        <button type="button" onClick={()=>{apply(0);close()}}>{t('One per count')}</button>
        <button type="button" onClick={close}>{t('Close')}</button>
        <button type="submit" className="wm-primary" disabled={!valid}>{t('OK')}</button>
      </div>
    </form>
  </dialog>;
}

export function WeightsManager({time,epoch,revision,owner,allowTiles,view:savedView,record,data,names=[],active:currentWeights,theme,initialFacet,onClose,run,selected,onSelect,onPreview,onCancel,onStatistics}: {
  time: LegacyRecord;
  epoch: number|string;
  revision: number|string;
  owner: number;
  allowTiles?: boolean;
  view: WeightsManagerView;
  record: RecordView;
  data: WeightsManagerData;
  names?: string[];
  active:string;
  theme: LegacyRecord;
  initialFacet: string;
  onClose: () => void;
  run: RunModel;
  selected: number[];
  onSelect: SelectSlots;
  onPreview: SelectSlots;
  onCancel: () => void;
  onStatistics?: (statistics: LegacyRecord | null) => void;
}){
  const t=usePlotText();
  const pinned=savedView?.options?.weightsName;
  const active=pinned||currentWeights;
  const thematic=initialFacet==='connectivity';
  const draft=!pinned&&savedView?.resumeWeights&&data.fields.includes(savedView.resumeWeights.id)?savedView.resumeWeights:null;
  const [kind,setKind]=useState(draft?.kind??'queen'),[params,setParams]=useState<DistanceWeightsParams>(draft?.params??{});
  const [id,setId]=useState(draft?.id??'');
  const [marked,mark]=useState<string[]>([]);
  const selectedNames=marked.filter(n=>n!==active&&names.includes(n));
  const [removing,remove]=useState<''|WeightsManagerPlan>('');
  const [name,setName]=useState(draft?.name??data.name.replace(/[/\\"]/g,'_')+'_q');
  const [addId,setAddId]=useState(false);
  const [help,setHelp]=useState(false),explained=useRef(false);
  const polygonMode=kind==='queen'||kind==='rook';
  const precisionOn=polygonMode&&params.precision!==undefined;
  const invalidPrecision=precisionOn&&(params.precision===''||!Number.isFinite(+params.precision!)||+params.precision!<0);
  function togglePrecision(enabled: boolean){
    setParams({...params,precision:enabled?'0':undefined});
    if(enabled&&!explained.current){explained.current=true;setHelp(true)}
    if(preview){setResult(null);showPreview(false)}
  }
  const [warning,setWarning]=useState<WeightsManagerWarning | null>(null);
  const [field,setField]=useState('NUM_NBRS');
  const settings=savedView?.options;
  const [view,setView]=useState(settings?.connectivity??(thematic?'map':'histogram'));
  const [display,configure]=useState(()=>pinned&&view!=='histogram'?connectivityDisplay(view,settings?.display):null);
  const [navigation,onNavigation]=useState<LegacyRecord | null>(null);
  const [legendWidth,setWidth]=useState<number|undefined>(settings?.legendWidth);
  const [position,onPosition]=useState(settings?.legendPosition);
  const legend={width:legendWidth,position,onPosition,onWidth:(width: number,anchor: number[])=>{
    setWidth(width||undefined);
    if(anchor)onPosition(anchor);
  }};
  const connection={options:display!,configure:(patch: Partial<WeightsManagerPatch>)=>configure(prev=>prev&&({
    ...prev,...patch,...(patch.showGraph===false&&{hideMap:false})
  }))};
  const [stats,showStats]=useState(settings?.statistics??false);
  const [status,showStatus]=useState(settings?.status??true);
  const [background,paint]=useState(settings?.background??'#ffffff');
  const [axes,showAxes]=useState(settings?.axes??true);
  const [barColor,setColor]=useState<string|undefined>(settings?.barColor);
  const [savingField,promptField]=useState<string | null>(null);
  const [choosing,choose]=useState(false);
  const [intervals,setIntervals]=useState(settings?.intervals??0);
  const [target,context]=useState<WeightsManagerTarget | null>(null);
  const [creating,create]=useState(!!draft);
  const [result,setResult]=useState<WeightsManagerResult | null>(null);
  const [preview,showPreview]=useState(false);
  const [entries,setEntries]=useState<WeightsManagerEntry[]>([]);
  const [save,setSave]=useState<boolean | WeightsManagerSave>(false);
  const [file,setFile]=useState<WeightsManagerFile | null>(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const input=useRef<HTMLInputElement>(null),queue=useRef(Promise.resolve()),api=useRef(run);
  api.current=run;
  // A desktop study accepts one IPC at a time. Serialize the threshold
  // preview, settings changes and catalog requests within this window.
  const submit=useMemo(()=>(spec: LegacyRecord)=>{
    const job=queue.current.then(()=>api.current(spec));
    queue.current=job.then(()=>{}).catch(()=>{});
    return job;
  },[]);
  function query(options: LegacyRecord){return submit({model:'weights22',options})}
  const current=useRef(0);
  async function job(task: (index: number) => void){
    const ticket=++current.current;
    setError('');setBusy(true);
    try {await task(ticket)}
    catch(e){if(current.current===ticket)setError(errorMessage(e))}
    finally{if(current.current===ticket)setBusy(false)}
  }
  function accept(next: WeightsManagerNext | null,ticket: number,isPreview=false){
    if(current.current!==ticket)return;
    setResult(next?.entry?next:null);setEntries(next?.entries||[]);
    setSave(false);setFile(null);showPreview(isPreview);
    if(next?.entry)onStatistics?.(next.entry);
  }
  const signature=JSON.stringify([active,pinned?names.includes(pinned):names,thematic?theme:null]);
  useEffect(()=>{
    setWarning(null);
    job(async (t: number)=>{
      remove('');
      if(!active){accept(null,t);return}
      const next=await query({action:'inspect',name:active,theme:thematic?theme:undefined}) as WeightsManagerNext;
      accept(next,t);
    });
    return ()=>{current.current++};
  },[signature]);
  function requestRemoval(plan?: WeightsManagerPlan){
    if(!active||busy||plan&&plan.name!==active)return;
    job(async (ticket: number)=>{
      const spec={model:'weights_removal',name:active};
      if(!plan){
        plan=await submit(spec) as WeightsManagerPlan;
        if(ticket!==current.current)return;
        if(plan.dependents.length){remove(plan);return}
      }
      await submit({...spec,closeWindows:plan.closeWindows});
      mark([]);
    });
  }
  function change(next: string){
    if(!(polygonMode&&(next==='queen'||next==='rook')))
      setParams(next==='block'?{method:'block'}:{});
    setKind(next);setError('');
    if(preview){setResult(null);showPreview(false)}
    if(name===data.name+'_q'||name===data.name+'_r'||name===data.name+'_w')
      setName(data.name+({queen:'_q',rook:'_r'}[next]||'_w'));
  }
  function handle(action: string,other?: WeightsManagerOther){
    job(async (ticket: number)=>{
      const edit=other||{action:'create',id,name:name.trim(),kind:kind==='block'?'distance':kind==='distance'&&params.family==='kernel'?'advanced':kind,
        params:precisionOn?{...params,precision:+params.precision!}:params};
      if(action==='preview'){
        const next=await query({...edit,action:'preview'}) as WeightsManagerNext;
        accept(next,ticket,true);
      }else{
        if(action==='create'&&!other&&kind==='distance'&&(params.method||'band')==='band'&&params.threshold!=null){
          // Use actual adjacency, including coincident locations. Preview does
          // not change the active weights or the saved project.
          const next=await query({...edit,action:'preview'}) as WeightsManagerNext;
          if(current.current!==ticket)return;
          if(next.entry.summary.islands){
            const {threshold}=await query({action:'distance',params});
            if(current.current===ticket)setWarning({edit:edit as WeightsManagerWarning["edit"],summary:next.entry.summary,minimum:threshold as number});
            return;
          }
        }
        await submit({model:'weights_edit',edit});
        if(edit.action!=='activate')mark([]);
        create(false);
        if(ticket===current.current){
          const next=await query({action:'catalog'}) as WeightsManagerNext;
          if(!next.active){accept(next,ticket);create(false)}
          else accept(await query({action:'inspect',name:next.active,theme:thematic?theme:undefined}) as WeightsManagerNext,ticket);
        }
      }
    });
  }
  function precision(suggest: boolean){
    job(async (ticket: number)=>{
      const value=suggest?(await query({action:'precision'})).value:0;
      if(current.current!==ticket)return;
      const options={...params,precision:value};
      const next=await query({action:'preview',id,name:name.trim()||'Preview',kind,params:options}) as WeightsManagerNext;
      if(current.current!==ticket)return;
      setParams({...options,precision:suggest?String(value):undefined});
      setView('histogram');
      accept(next,ticket,true);
    });
  }
  function load(file: File){
    if(!file)return;
    job(async (ticket: number)=>{
      const format=file.name.split('.').pop()!.toLowerCase();
      if(!['gal','gwt','kwt'].includes(format)||file.size>64*1024*1024)throw Error('Choose a GAL, GWT or KWT file up to 64 MiB.');
      const text=await file.text();
      const name=file.name.slice(0,-4);
      if(ticket===current.current)handle('load',{action:'create',name,kind:format,id:'__geoda_id',params:{text}});
    });
  }
  function readFile(){
    return query({action:'export',name:active,layer:data.name,recordOrder:result?.entry.id==='__geoda_id'}) as Promise<WeightsManagerFile>;
  }
  function viewFile(){
    job(async (ticket: number)=>{
      const snapshot=await readFile();
      if(ticket===current.current)setFile(snapshot);
    });
  }
  function download(){
    job(async ()=>{
      const {text,format}=file||await readFile();
      const url=URL.createObjectURL(new Blob([text],{type:'text/plain'}));
      const a=document.createElement('a');a.download=active+'.'+format;a.href=url;a.click();
      setTimeout(()=>URL.revokeObjectURL(url),3000);
    });
  }
  function saveField(name: string,values: number[]|undefined){
    job(async ()=>{await submit({model:'weights_field',keys:data.keys,fields:[{field:name.trim(),values}]})});
  }
  const child={data,time:time as DistanceWeightsTime,id,entries,params,onChange:setParams,run:submit};
  const text=result?.entry?.name;
  const point=data.geometry.some((g: WeightsManagerGeometryItem)=>g?.type==='Point');
  const contig=kind==='queen'||kind==='rook'||kind==='block';
  const invalidDistance=['distance','advanced'].includes(kind)&&!!distanceProblem(params);
  const missingBlock=params.method==='block'&&!params.block;
  const count=((typeof save==="object" && save.matrix)||result?.matrix)?.neighbors.map(row=>row.length);
  useEffect(()=>{
    if(display&&!navigation)return;
    if(result&&active&&text===active&&!preview)record?.([],{connectivity:view,statistics:stats,axes,barColor,...(pinned&&view==='histogram'&&{status,background}),intervals,...(pinned&&{weightsName:pinned}),...(display&&{display,...navigation,legendWidth,legendPosition:position??undefined})},
      {matrix:active,islands:result.entry.summary.islands,links:result.entry.summary.links});
    else if(!active||preview)record?.(null,null);
  },[view,stats,axes,intervals,barColor,active,result,preview,display,navigation,legendWidth,position,status,background]);
  const graph=target||result;
  const image=useDegreeImage(epoch,setError);
  const degrees=pinned&&view==='histogram';
  const isolates=graph?.isolates??[];
  const connectivity=<>
    {Object.entries(views).map(([v,label])=><button data-connectivity={v} aria-pressed={v===view} key={v}
      onClick={()=>setView(v)}>{t('Connectivity '+label)}</button>)}
  </>;
  const launch=<div className="wm-row" data-open-connectivity="">
    {Object.entries(views).map(([id,label])=><button key={id} data-open={id} disabled={busy||!active||active!==text||preview||!!selectedNames.length}
      onClick={()=>job(()=>submit({model:'open_connectivity',connectivity:id,weightsName:active}))}>
      {t(id==='histogram'?label:'Connectivity '+label)}…</button>)}
  </div>;
  return <WindowFrame className="wm22" data-standalone={pinned?view:undefined} pageLabel={t} data-active={active||''} data-weights={text||''} data-preview={preview}
    heading={pinned?t('Connectivity '+views[view as keyof typeof views])+' · '+pinned:t('Weights Manager')+' · '+data.name} count={selected.length} onClose={onClose} locked={busy||help||addId||!!savingField||!!image.dialog||choosing||!!warning||!!file||!!removing}
    onContextMenuCapture={()=>context(null)} onKeyDownCapture={(e: KeyboardEvent)=>{if(e.key==='F10'||e.key==='ContextMenu')context(null)}}
    onClickCapture={(e: React.ChangeEvent<HTMLInputElement>)=>{if(e.target.closest('[data-lisa-trigger]'))context(null)}}
    shortcuts={!pinned&&<>
      <button id="weights22-new" onClick={()=>{create(true);setError('')}} disabled={busy||creating}>{t('Create…')}</button>
      <button id="weights22-load" onClick={()=>input.current?.click()} disabled={busy}>{t('Load…')}</button>
      <button disabled={!active||busy||creating} id="weights22-remove" onClick={()=>requestRemoval()}>{t('Remove')}</button>
    </>}
    actions={<>
      {graph&&<>
        {view==='histogram'&&<button data-intervals="" onClick={()=>choose(true)}>{t('Choose Intervals')}…</button>}
        <button data-save-connectivity="" onClick={()=>{if(pinned)return promptField("counts");setSave(graph);requestAnimationFrame(()=>input.current?.parentElement?.querySelector<HTMLElement>('#weights22-count-field')?.focus())}}>{t('Save Connectivity to Table…')}</button>
        <button data-select-isolates="" disabled={!isolates.length} onClick={()=>onSelect(isolates,'replace')}>{t('Select Neighborless Observations')} ({isolates.length})</button>
        <button disabled={!selected.length} onClick={()=>onSelect([],'replace')}>{t('Clear Selection')}</button>
        <hr/>
      </>}
      {degrees&&<label><input type="checkbox" data-degree-status="" checked={status} onChange={e=>showStatus(e.target.checked)}/>{t('Show Status Bar')}</label>}
      <button data-connectivity-selection="" disabled={!!pinned&&!selected.length} onClick={()=>pinned?promptField('selection'):job(()=>submit({model:'plot_selection'}))}>{t('Save Selection')}…</button>
      {degrees&&image.actions}
      {!pinned&&<><button id="weights32-view" disabled={busy||!active||text!==active||preview} onClick={viewFile}>{t('View File…')}</button>
      <button disabled={!active||busy} id="weights22-download" onClick={download}>{t('Save As…')}</button>
      <button disabled={!active||busy||creating} onClick={()=>requestRemoval()}>{t('Remove')}</button></>}
    </>}
    pages={{
      Connectivity:result&&display&&<ConnectivityMenu state={connection} defaults={connectivityDisplay(view)!}/>,
      View:result&&(!pinned||view==='histogram')&&<>{!pinned&&connectivity}
        {view==='histogram'&&<>
          <label><input type="checkbox" checked={stats} onChange={e=>showStats(e.target.checked)}/> {t("Display Statistics")}</label>
          <label><input type="checkbox" checked={axes} onChange={e=>showAxes(e.target.checked)}/> {t("Show Axes")}</label>
        </>}
      </>,
      Color:result&&view==='histogram'&&<>
        {degrees&&<label>{t('Background Color')}<input data-degree-background="" type="color" value={background} onChange={e=>paint(e.target.value)}/></label>}
        <label>{t('Bar Color')}<input type="color" value={barColor||'#287390'} onChange={e=>setColor(e.target.value)}/></label>
        <button disabled={!barColor} onClick={()=>setColor(undefined)}>{t('Restore category colors')}</button>
      </>
    }}>
    <style>{style}</style>
    <input ref={input} hidden type="file" accept=".gal,.gwt,.kwt" onChange={e=>{if(e.target.files?.[0])load(e.target.files[0]);e.target.value=''}}/>
    {error&&<div role="alert">{t(error)}</div>}
    {help&&<PrecisionHelp close={()=>setHelp(false)}/>}
    {addId&&<WeightsId data={data} close={()=>setAddId(false)}
      save={field=>submit({model:'weights_id',field,draft:{kind,params,name,owner}})}/>}
    {pinned&&savingField&&<ConnectivitySave selection={savingField==='selection'} name={pinned} selected={selected.length}
      revision={revision} run={submit} close={()=>promptField(null)}/>}
    {degrees&&image.dialog}
    {choosing&&graph&&<IntervalDialog intervals={intervals} entry={graph.entry} apply={setIntervals} close={()=>choose(false)}/>}
    {removing&&<RemoveWeights plan={removing} cancel={()=>remove('')} confirm={()=>{
      remove('');
      requestRemoval(removing);
    }}/>}
    {warning&&<DistanceThreshold warning={warning} epsg={data.epsg} onClose={()=>setWarning(null)}
      onCreate={()=>{setWarning(null);handle('create',warning.edit)}}/>}
    {file&&result&&text===active&&<WeightsFile {...{file,result,onSelect,download,busy}} onClose={()=>setFile(null)}/>}
    <div className="wm-body">
      {!pinned&&<section className="wm-options">
          <label className="wm-matrices">{t('Weights Name')}
            <select id="weights22-active" multiple size={Math.max(2,Math.min(6,names.length))}
              disabled={!active||busy||creating} value={active?[active,...selectedNames]:[]}
              onChange={e=>{
                const picked=Array.from(e.target.selectedOptions,o=>o.value);
                if(!picked.length)return;
                const primary=picked.includes(active)?active:picked[0];
                mark(picked.filter(n=>n!==primary));
                if(primary!==active)handle('activate',{action:'activate',name:primary});
              }}>
              {!active&&<option disabled value="">{t('No weights yet')}</option>}
              {names.map(n=><option key={n} value={n}>{n}</option>)}
            </select>
            {names.length>1&&<small>{t('Use ⌘ or Ctrl to select several matrices.')}</small>}
          </label>
        {creating?<fieldset disabled={busy}>
          <legend>{t('Weights File Creation')}</legend>
          <label className="wm-pick">{t('Select ID Variable')}
            <select id="weights22-id" value={id} onChange={e=>setId(e.target.value)}>
              <option value="" disabled>{t('Choose an ID…')}</option>
              <option value="__geoda_id">{t('Record key')}</option>
              {data.fields.map((f: string)=><option key={f}>{f}</option>)}
            </select>
          </label>
          <button id="weights22-add-id" onClick={()=>setAddId(true)}>{t('Add ID Variable…')}</button>
          <fieldset disabled={!id} style={{border:0,padding:0,margin:0,minWidth:0}}>
          <div className="wm-tabs"><small>{t('Preview')}</small>
            {Object.entries(tabs).map(([key,label])=><button key={key} id={'weights22-'+(key==='queen'?'contiguity':key)}
              aria-pressed={key==='queen'?contig:kind===key} onClick={()=>change(key)}>{t(label)}</button>)}
          </div>
          {contig?<>
            <div className="wm-row">
              {['queen','rook','block'].map(v=><label key={v}>
                <input id={'weights22-'+v} type="radio" checked={kind===v} onChange={()=>change(v)}/>
                {t(v==='block'?'Block weights':v==='queen'?'Queen contiguity':'Rook contiguity')}
              </label>)}
            </div>
            {kind==='block'?<BlockFields time={time as DistanceWeightsTime} columns={data.fields} params={params as DistanceWeightsParams} onChange={setParams}/>:<>
            {point?<small>{t('Uses Thiessen polygons for point contiguity.')}</small>:<>
            <div className="wm-pick">
              <label><input type="checkbox" id="weights22-use-precision" checked={precisionOn}
                onChange={e=>togglePrecision(e.target.checked)}/>{t('Precision threshold')}</label>
              <input type="number" id="weights22-precision" aria-label={t('Precision threshold')}
                min={0} step="any" disabled={!precisionOn} aria-invalid={invalidPrecision} value={params.precision??0}
                onChange={e=>{setParams({...params,precision:e.target.value});if(preview){setResult(null);showPreview(false)}}}/>
            </div>
            {invalidPrecision&&<small role="alert">{t('Enter a nonnegative threshold.')}</small>}
            <div className="wm-row">
              <button type="button" id="precision108-suggest" onClick={()=>precision(true)}>{t('Suggest and Preview')}</button>
              <button type="button" id="precision108-exact" onClick={()=>precision(false)}>{t('Exact Match')}</button>
            </div>
            <small>{t('Use 0 for exact boundaries. A small tolerance in layer units can bridge digitizing gaps. Check the map before creating weights.')}</small>
            </>}
            <label className="wm-pick">{t('Order of contiguity')}
              <input type="number" id="weights22-order" min="1" max="100" value={params.order??1}
                onChange={e=>setParams({...params,order:+e.target.value,includeLower:+e.target.value>1&&Boolean(params.includeLower)})}/>
            </label>
            <label><input type="checkbox" id="weights22-lower" disabled={!((params.order??1)>1)}
              checked={!!params.includeLower} onChange={e=>setParams({...params,includeLower:e.target.checked})}/>
              {t('Include lower orders')}</label>
          </>}
          </>:kind==='distance'?<DistanceWeights {...child}/>:<AdvancedWeights {...child}/>}
          <label className="wm-pick">{t('Save as')}<input type="text" id="weights22-name" value={name} onChange={e=>setName(e.target.value)}/></label>
          <div className="wm-row">
            <button id="weights22-preview" disabled={missingBlock||invalidPrecision||invalidDistance} onClick={()=>handle('preview')}>{t('Preview')}</button>
            <button id="weights22-create" disabled={missingBlock||invalidPrecision||invalidDistance} onClick={()=>handle('create')} className="wm-primary">{t('Create')}</button>
          </div>
          </fieldset>
          <button id="weights22-cancel" onClick={()=>{
            create(false);setError('');
            if(active)job(async (ticket: number)=>accept(await query({action:'inspect',name:active,theme:thematic?theme:undefined}) as WeightsManagerNext,ticket));
            else accept(null,current.current);
          }}>{t('Close')}</button>
        </fieldset>:!result?<fieldset disabled>
          <legend>{t('Connectivity')}</legend>
          <div className="wm-row"><button>{t('Histogram')}</button><button>{t('Connectivity Map')}</button><button>{t('Connectivity Graph')}</button></div>
          <div className="wm-row"><button>{t('Intersection')}</button><button>{t('Union')}</button></div>
          <div className="wm-row"><button>{t('Make Symmetric')}</button><label><input type="checkbox"/>{t('mutual')}</label></div>
        </fieldset>:<>
          {launch}
          <WeightOperations key={text} entry={result.entry} entries={entries} selected={selectedNames}
            busy={busy||text!==active} create={edit=>handle('create',edit as WeightsManagerOther)}/>
          <strong>{t('Properties')}</strong>
          <Properties time={time} entry={result.entry} matrix={result.matrix} epsg={data.epsg}/>
          <small>{t('Save the project to retain the method and all weights on this layer.')}</small>
        </>}
      </section>}
      <main>
        {!result?<div className="wm-empty"><strong>{t(busy?'Reading weights…':'Choose a spatial relationship')}</strong>
          <p>{t('Use a unique ID for each observation. Preview the distribution of neighbors or load a GAL, GWT or KWT file.')}</p>
          <small>{t('Queen neighbors share a corner or an edge. Rook neighbors share an edge.')}</small>
        </div>:<>
          {!pinned&&<><div className="wm-row">
            <b>{preview?t('Preview')+' · ':''}{text}</b>
            <small>{formatCount(result.entry.summary.mean)} {t('mean neighbors')} · {result.entry.summary.islands} {t('isolates')}</small>
            {['rook','queen'].includes(result.entry.kind)&&!point&&<small data-precision108={result.entry.params.precision}>
              {result.entry.params.precision?t('Tolerance')+' '+result.entry.params.precision:t('Exact boundaries')}
            </small>}
          </div>
          <div className="wm-tabs">
            {Object.entries(views).map(([v,label])=><button id={'weights22-'+v} aria-pressed={v===view} key={v}
              onClick={()=>setView(v)}>{t('Connectivity '+label)}</button>)}
          </div>
          <Isolates {...{result,onSelect}}/></>}
          {view==='graph'&&result.entry.kind==='distance'&&<WeightsComponents key={text} {...{result,selected,onSelect}}/>}
          <ConnectivityHistogram key={text+view} {...{view,data,result,selected,onSelect,onPreview,onCancel,stats,show:showStats,axes,barColor,intervals,context}}
            paper={degrees?{epoch,owner,chart:image.chart,background,status}:null}
            navigation={{settings,allowTiles,epoch,owner,run:submit,warn:setError,onNavigation}} legend={legend}
            query={query} display={display} canPreview={!point&&!pinned} standalone={!!pinned} save={(graph: WeightsManagerResult)=>setSave(graph||true)}/>
          {!pinned&&<div className="wm-row">
            <button id="weights22-save" onClick={()=>setSave(!save)}>{t('Save Connectivity to Table…')}</button>
            <small>{selected.length} {t('selected')}</small>
            <button disabled={!selected.length} onClick={()=>onSelect([],'replace')}>{t('Clear')}</button>
          </div>}
          {save&&<div className="wm-row">
            {typeof save==="object"&&save.entry&&<small>{t('Number of neighbors')} · {save.entry.kind}</small>}
            <input id="weights22-count-field" value={field} onChange={e=>setField(e.target.value)} aria-label="Number of neighbors variable"/>
            <button id="weights22-save-count" disabled={busy} onClick={()=>saveField(field,count)}>{t('Save')}</button>
            <button disabled={busy} onClick={()=>setSave(false)}>{t('Close')}</button>
          </div>}
        </>}
      </main>
    </div>
  </WindowFrame>;
}

const style=`
.wm22{height:100%;display:flex;flex-direction:column;gap:10px;padding:12px;background:#f4f7fa;color:#233e57;font:13px/1.45 system-ui;box-sizing:border-box;overflow:auto}
.wm22 *{box-sizing:border-box}.wm22 small{font:12px/1.45 system-ui;color:#4a6379}
.wm22 .wm-row,.wm22 .wm-tabs,.wm22 .wm-tools,.wm22 label{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.wm22 .wm-row small{margin-right:auto}
.wm22{container-type:inline-size}
@container (max-width:615px){
  .wm22 .wm-body{grid-template-columns:minmax(0,1fr)!important;display:block!important}
  .wm22 .wm-options{margin-bottom:8px}
  .wm22 .study-count{display:none}
}
.wm22 .wm-row b{overflow-wrap:anywhere}
.wm22 button,.wm22 input:not([type=checkbox]):not([type=radio]),.wm22 select{font:inherit;color:inherit;border-radius:5px;border:1px solid #c0d0de;background:white;min-height:28px;padding:3px 7px;max-width:100%}
.wm22 button:enabled{cursor:pointer}.wm22 button:enabled:hover{border-color:#27768d;background:#e4f3f6;color:#12466b}
.wm22 button:disabled,.wm22 select:disabled{opacity:.6}
.wm22 input:is([type=radio],[type=checkbox]){width:auto;accent-color:#116f79;margin:0}
.wm22 input[type=color]{width:38px}.wm22 input[type=range]{width:90px}
.wm22 button[aria-pressed=true],.wm22 .wm-primary{color:#fff;border-color:#0f6472;background:#116f79}
.wm22[data-standalone] .wm-body{display:flex;min-height:0}
.wm22[data-standalone] main{width:100%;height:100%;border:none;border-radius:0}
.wm22 .cart-tools{display:flex;gap:3px;padding:3px 7px;border-bottom:1px solid #ccd9e2;flex:none;overflow-x:auto}
.wm22 .cart-tools button{display:grid;place-items:center;padding:2px;border:1px solid transparent;background:transparent}
.wm22 .cart-tools img{width:22px;height:22px}
.wm22 .cart-tools button:nth-child(2){margin-right:8px}
.wm22 .cart-tools button[aria-pressed=true]{border-color:#52918d;background:#ddf3ef}
.wm22 .wm-geo{position:relative;flex:1;display:flex;min-height:170px}
.wm22 .wm-geo .wm-viewport{overflow:hidden;background:transparent;min-width:0;border-radius:0}
.wm22 .wm-geo .wm-viewport svg{display:block}
.wm22 .wm-key{padding:10px;display:flex;align-items:center;gap:6px}
.wm22 .wm-key i{background:#359f56;width:14px;height:14px}
.wm22[data-standalone]{gap:4px;padding:5px}
.wm22 [data-open-connectivity] button{flex:1 1 100px}
.wm22 .wm-body{display:grid;grid-template-columns:minmax(288px,36%) 1fr;gap:12px;min-height:325px;flex:1}
.wm22[data-standalone=histogram] .wm-chart{height:0;min-height:145px}
.wm22[data-standalone=histogram] :is(.wm-bin-stats,.wm-status){flex:none}
.wm22[data-standalone=histogram] .wm-bin-stats{line-height:1.2}
.wm-bin-stats{max-width:100%;overflow:auto;font-size:12px;font-variant-numeric:tabular-nums}
.wm-bin-stats table{width:100%;white-space:nowrap;border-collapse:collapse;color:inherit;font:inherit}
.wm-bin-stats th{text-align:left}.wm-bin-stats td{text-align:right;padding:1px 5px}
.wm-bin-stats tr:nth-child(odd){background:color-mix(in srgb,currentColor 5%,transparent)}
.wm-bin-stats>div{text-align:center;margin-top:5px}
.wm22 #weights22-precision-help {width:min(355px,80vw)}
.wm22 #weights22-precision-help button{display:block;margin-left:auto;min-width:72px}
.wm22 #weights-id-dialog {width:min(340px,80vw)}
.wm22 #weights-id-dialog label{display:grid;gap:5px}
.wm22 #weights-id-list {height:144px;padding:3px}
.wm22 #weights-id-dialog .wm-row{justify-content:flex-end}
.wm22 dialog[data-connectivity-save] fieldset{display:grid;gap:7px}
.wm22 dialog[data-connectivity-save] input[type=number]{width:90px;margin-left:auto}
.wm22 dialog:is(:has(#connectivity-intervals),[data-connectivity-save],#weights-id-dialog) form{display:grid;gap:12px}
.wm22 dialog:is(:has(#connectivity-intervals),[data-connectivity-save],#weights-id-dialog,#weights22-precision-help),.wm22 dialog[aria-label="Remove weights"]{max-width:min(440px,85vw);max-height:70vh;overflow:auto;padding:16px;border:1px solid #9bb8ce;color:inherit;background:white;border-radius:9px;overflow-wrap:anywhere}
.wm22 .wm-options,.wm22 main{background:white;display:flex;min-width:0;flex-direction:column;gap:11px;padding:13px;border:1px solid #d6e1ea;border-radius:9px;overflow:auto}
.wm22 main{position:static;height:auto;max-width:none;min-height:260px}
.wm22 .distance22 .wm-tabs button{flex:1;white-space:normal;line-height:1.2;min-height:36px}
.wm22 .distance22 details summary{cursor:pointer}
.wm22 .distance22 details select{width:100%;margin-top:4px}
.wm22 label.wm-matrices{display:grid;gap:5px}
.wm-matrices select{min-width:0;width:100%;height:auto}
.wm-matrices option{padding:3px 5px}
.wm-matrices option:checked{background:#17716e linear-gradient(#17716e,#17716e);color:white}
.wm22 .wm-pick{display:grid;grid-template-columns:auto 1fr;gap:10px}.wm22 .wm-pick>*{min-width:40px;width:100%}
.wm22 fieldset{margin:0;min-width:0;padding:9px 0 0;border:none;border-top:1px solid #dde6ef;display:flex;flex-direction:column;gap:10px}
.wm22 legend{font-weight:650}.wm22 .wm-tabs{gap:4px;font-size:12px}
.wm22 .wm-tabs button{flex:auto;padding:5px}
.wm22 .wm-summary{display:grid;grid-template-columns:auto 1fr;margin:0;font-variant-numeric:tabular-nums}
.wm-summary dt,.wm-summary dd{margin:0;padding:5px 0;border-bottom:1px solid #e4edf4;overflow-wrap:anywhere}
.wm-summary dd{text-align:right;font-weight:580}
.wm22 .wm-chart,.wm22 .wm-viewport{flex:1;min-height:170px;width:100%;overflow:auto;background:#f9fbfc;border-radius:7px}
.wm22 svg text{font:12px system-ui;fill:currentColor;pointer-events:none}.wm22 .wm-status{font-size:12px;max-height:64px;overflow:auto;user-select:text}
.wm22 .wm-tools{font-size:12px}.wm22 .wm-empty{align-self:center;max-width:320px;margin:auto}
.wm22 [role=alert]{background:#ffecdf;color:#943913;padding:6px 10px;border-radius:5px}
`;
