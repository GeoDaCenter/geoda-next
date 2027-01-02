import type {ConnectivitySaveState} from './ConnectivitySave.tsx';
import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord, RunModel} from './types.ts';
import {ImageDimensions,plotDimensions} from './ImageDimensions.tsx';
import {plotImage} from './PlotSettings.tsx';
import {categoryScene,encodeImage} from './map-image.ts';
import {StudySelection} from './ConnectivitySave.tsx';
import {useWindowMenu,WindowMenu,menuStyle} from './LisaOptions.tsx';
import {useDark,paper,darkPaper} from './Appearance.tsx';
import {useMapText,usePlotText} from './locale.tsx';
import React,{useEffect,useRef,useState} from 'react';
import {categoryHistogram,fresh,existing,palette,request,rows,saveRequest,seed,traditional,equalRange,referencePeriods} from './category-draft.ts';
import {periodColumns,groupOf} from './periods.ts';
import {LegacyProjectExport} from './LegacyProjectExport.tsx';
import {LegacyClassificationExchange} from './LegacyClassificationExchange.tsx';
import {CategoryStyle} from './CategoryStyle.tsx';
import categoryLabels from './category-labels.json';

export type CategoryEditorState = ConnectivitySaveState & {
  theme: {
    method: string;
    k: number;
    breaks: number[];
    profiles: CategoryEditorProfileItem[];
    legend: {color:string;label:string}[];
    time?: CategoryEditorTime & {groups: CategoryEditorGroupItem[]};
    field: string;
    columns: string[];
  };
  selectedSlots: number[];
  epoch: number | string;
  facet?: string;
  rev: number | string;
  name: string;
};

type CategoryEditorPreview = {
  options: CategoryEditorOptions;
  theme: {legend: CategorySwatch[]; field: string;breaks:number[]};
  classes: number[];
  range: number[];
  keys: string[];
  codes: number;
  draft: CategoryEditorDraft;
};

type CategoryEditorLegendItem = {
  count: number;
};

type CategoryEditorData = {
  legend: {color:string;label:string}[];
  breaks: number[];
};

type CategoryEditorTime = {
  labels: string[];
  index: number;
};

type CategoryEditorCandidateItem = {
  field: string;
  integer: boolean;
  count: number;
};

type CategoryEditorDraft = {
  method: string;
  title: string;
  colors: string[];
  fixedRange: string[];
  periodRange: number[];
  labels: string[] | null;
  breaks: string[];
  k: number;
  field: string;
  standard: boolean;
  source: string;
  prior: string | null;
  boundary: string;
  scheme: string;
  naturalBreaks: string;
};

type CategoryEditorProfileItem = {
  boundary: string;
  colors: string[];
  labels?: string[];
  breaks: number[];
  title: string;
};

type CategoryVariable = {
  integer: boolean;
};

type CategoryEditorValueItem = CategoryEditorCandidateItem & {
  field: string;
};

type CategoryEditorOptions = {
  periods?: string[];
  definition?: CategoryEditorProfileItem;
  field: string;
  method?: string;
  k?: number;
};

type CategoryEditorGroupItem = {
  fields: string[];
};

type CategorySwatch = CategoryEditorLegendItem & {
  color: string;
  label: string;
};

type CategoryEditorTakenItem = {
  title: string;
};

type CategoryEditorProps = {
  state: CategoryEditorState;
  query: RunModel;
  onClose: () => void;
};


const compact=(x: number)=>String(Number(x.toPrecision(6)));
const replace=(a: string[],i: number,v: string)=>a.map((x,j)=>i===j?v:x);

function SaveCategories({state,query,onClose}: { state: CategoryEditorState; query?: RunModel; onClose: () => void }){
  const t=useMapText();
  const [name,rename]=useState('CATEGORIES');
  const [busy,setBusy]=useState(false);
  const [error,report]=useState('');
  const theme=state.theme;
  async function save(e: React.SubmitEvent<HTMLFormElement>){
    e.preventDefault();
    if(busy)return;
    try{
      setBusy(true);
      await query!(saveRequest(theme,name));
      onClose?.();
    }catch(e){report(errorMessage(e));setBusy(false);}
  }
  return <div className="category-editor" data-study="categories">
    <CategoryStyle/>
    <form onSubmit={save}>
      <h2>{t('Save Categories')}</h2>
      <p>{theme.field} · {theme.breaks.length+1} categories, numbered from 1. Missing values stay undefined.</p>
      <label>{t('New field')}<input id="categories-name" value={name} onChange={e=>rename(e.target.value)}/></label>
      {error&&<p role="alert">{error}</p>}
      <div className="cat-actions">
        <button type="button" onClick={onClose}>{t('Cancel')}</button>
        <button id="categories-save" className="main-action" disabled={busy||!name.trim()}>{t('OK')}</button>
      </div>
    </form>
  </div>;
}

// Format only the visible text. Never round the values used for classification,
// and don't let distinct cutoffs collapse into the same label.
function cutFormat(breaks: (string|number)[]){
  if(!breaks?.length)return String;
  for(let digits=3;digits<=10;digits++){
    const format=(v: number | string)=>Number(v).toFixed(digits);
    if(new Set(breaks.map(format)).size===breaks.length)return format;
  }
  return String;
}
function automaticLabel(preview: CategoryEditorPreview | null,label?: string){
  const definition=preview?.options.definition;
  if(!label||!definition||definition.labels)return label;
  return label.replace(/[-+]?\d*\.?\d+(?:[eE][-+]?\d+)?/g,cutFormat(definition.breaks));
}

function Distribution({preview,state,query,choose,enabled}: {
  preview: CategoryEditorPreview | null;
  state: CategoryEditorState;
  query?: RunModel;
  choose: (event: React.MouseEvent<HTMLButtonElement, MouseEvent>, value: number[], index: number) => void;
  enabled: boolean;
}){
  const t=usePlotText();
  const selected=state.selectedSlots;
  const {menu,setMenu,dismiss,openMapMenu,trigger}=useWindowMenu(!enabled,'category-options',{},t);
  const [status,setStatus]=useState(false),[saving,save]=useState(false);
  const [color,paint]=useState<string | null>(null),[hover,point]=useState<number | null>(null);
  const [image,setImage]=useState<ReturnType<typeof categoryScene> | null>(null),[imageError,reportImage]=useState('');
  const defaultPaper=paper(useDark()),bg=color??defaultPaper;
  if(!preview)return <div className="cat-chart" role="status">{t('Preparing histogram…')}</div>;
  const {theme:{legend,field},range,classes}=preview;
  const cuts=preview.options.definition?.breaks;
  const histogram=categoryHistogram(legend,range,cuts);
  const {edges,widths,maximum,ticks:frequency}=histogram;
  const labelFor=cutFormat([...new Set(edges)]);
  const counts=legend.map(()=>0);
  for(const slot of selected||[])counts[classes[slot]]++;
  const bars=legend.slice(0,widths.length);
  // Suppress crowded ticks, retaining both ends. The legend keeps every cut.
  const ticks: {value: number; at: number}[]=[];
  let at=0;
  edges.forEach((value,i)=>{
    if(i===0||i===edges.length-1||(at-ticks.at(-1)!.at>=8&&at<=92))ticks.push({value,at});
    at+=cuts?100*(widths[i]??0):100;
  });
  const active=bars[hover!];
  async function output(copy: boolean,size?: {width: number; height: number; dpi: number}){
    reportImage('');
    try{
      const scene=image??categoryScene(histogram,legend,counts,field,bg,t('Frequency'));
      if(!copy&&!size){setImage(scene);return}
      const dimensions=size??plotDimensions(scene,{width:1200});
      const file=encodeImage(scene.body,{width:1,height:1},{...dimensions,show:false,x:0,y:0,scale:1},'png');
      await plotImage(copy,file,state.epoch,t('Category Editor'));
    }catch(e){reportImage(errorMessage(e))}
  }
  function context(e: React.MouseEvent | React.KeyboardEvent){
    if((e.target as HTMLElement).closest('[data-study-selection], .lisa-actions, .image-dimensions'))return;
    if(e.type==='contextmenu'||('key' in e&&(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10'))))e.stopPropagation();
    openMapMenu(e);
  }
  return <div className="cat-chart study-tools" onContextMenu={context} onKeyDown={context}>
    <style>{menuStyle}</style>
    <div className="lisa-bar" data-window-header=""><h3>{field}</h3>{trigger}</div>
    <WindowMenu anchor={menu} close={dismiss}>
      {menu?.page==='color'?<>
        <button data-back="" data-submenu="main" onClick={()=>setMenu({...menu,page:'main'})}>‹　{t('Color')}</button>
        <label>{t('Background Color')}<input type="color" data-cat-bg="" value={bg} onChange={e=>paint(e.target.value)}/></label>
        <button onClick={()=>paint(null)}>{t('Reset')}</button>
      </>:<>
        <button data-submenu="color" onClick={()=>setMenu({...menu,page:'color'})}>{t('Color')}</button>
        <button data-cat-status="" aria-pressed={status} onClick={()=>setStatus(!status)}>{t('Show Status Bar')}</button>
        <button data-cat-selection="" disabled={!enabled} onClick={()=>save(true)}>{t('Save Selection')}</button>
        <button data-cat-copy="" disabled={!enabled} onClick={()=>output(true)}>{t('Copy Image to Clipboard')}</button>
        <button data-cat-image="" disabled={!enabled} onClick={()=>output(false)}>{t('Save Image As…')}</button>
      </>}
    </WindowMenu>
    {image&&<ImageDimensions box={image} initialWidth={image.width} close={()=>setImage(null)} save={size=>output(false,size)}/>}
    {imageError&&<div role="alert">{t(imageError)}</div>}
    {saving&&<StudySelection state={state} run={query!} close={()=>save(false)}/>}
    <small>{t('Click a bar to select its observations.')}</small>
    <div className="cat-histogram" style={{background:bg,color:darkPaper(bg)?'#eff6ff':'#183347'}}>
    <div className="cat-frequency" data-maximum={maximum}>
      <strong>{t('Frequency')}</strong>
      {frequency.map(n=><span key={n} style={{bottom:100*n/maximum+'%'}}>{n}</span>)}
    </div>
    <div className="cat-bars" style={cuts?{gap:0}:undefined} data-counts={JSON.stringify(legend.map((c: CategoryEditorLegendItem)=>c.count))}>
      {bars.map(({color,label,count}: { color: string; label: string; count: number },i: number)=>(
        <button key={i} style={{flex:widths[i]+' 1 0px',minWidth:cuts?(count?2:0):20,overflow:'hidden',containerType:'inline-size'}} title={label+' · '+counts[i]+' / '+count+' '+t('selected')} data-category={i+1}
          aria-label={label+', '+count+' '+t('observations')} disabled={!count||!enabled}
          onPointerEnter={()=>point(i)} onPointerLeave={()=>point(null)}
          onFocus={()=>point(i)} onBlur={()=>point(null)} onClick={e=>choose(e,classes,i)}>
          {count/maximum<=.9&&<b style={{bottom:100*count/maximum+'%'}}>{count}</b>}
          <span style={{height:count/maximum*100+'%',background:color}}>
            {!!counts[i]&&<i style={{height:counts[i]/count*100+'%'}}/>}
          </span>
        </button>
      ))}
    </div>
    {cuts?.length?<div className="cat-axis" aria-label={t('Breaks')}>
      {ticks.map(({value,at})=><span key={at} style={{left:at+'%'}} title={String(value)}>{Number.isInteger(value)?value:labelFor(value)}</span>)}
    </div>:<div className="cat-range"><span>{compact(range[0])}</span><span>{compact(range[1])}</span></div>}
    </div>
    {status&&<div role="status" data-cat-readout="">
      {active?automaticLabel(preview,active.label)+' · '+counts[hover!]+' / '+active.count:
        (selected?.length??0)+' / '+classes.length} {t('selected')}
    </div>}
    <div className="cat-legend">
      {legend.map(({color,label,count}: { color: string; label: string; count: number },i: number)=><div key={i} title={label}>
        <i style={{background:color}}/><span>{label==='No data'?t(label):automaticLabel(preview,label)}</span><strong>{counts[i]?counts[i]+' / ':''}{count}</strong>
      </div>)}
    </div>
  </div>;
}

export function MapCategoryDialog({state,field,method,data,close,...props}: {
  state: CategoryEditorState;
  field: string;
  method: string;
  data: CategoryEditorData;
  close: () => void;
  [attribute: string]: unknown;
}){
  const ref=useRef<HTMLDialogElement>(null);
  React.useLayoutEffect(()=>{
    const el=ref.current!;el.showModal();return ()=>el.close();
  },[]);
  const theme={...state.theme,legend:data.legend,method,field,breaks:data.breaks??[]};
  return <dialog ref={ref} aria-label="Category Editor" onCancel={e=>{e.preventDefault();close()}}
    style={{padding:0,border:'1px solid #b9cdd9',borderRadius:10,width:'min(880px,94vw)',height:'min(765px,92vh)'}}>
    <Editor {...props} state={{...state,theme,facet:'edit'}} onClose={close}/>
  </dialog>;
}

// The editor has its own reference period, independent of the Time Player.
// A saved or imported field can refer to a non-current column in its group.
function CategoryField({columns,time,field,change,candidates,prompt,submit}: {
  columns: string[];
  time?: CategoryEditorTime;
  field: string;
  change: (name: string) => void;
  candidates?: CategoryEditorValueItem[] | null;
  prompt?: boolean;
  submit?: (field: string) => void;
}){
  const t=useMapText();
  const group=!candidates&&groupOf(time,field);
  const index=group?group.fields.indexOf(field):time?.index;
  const choices=candidates?candidates.map((v: CategoryEditorCandidateItem)=>[v.field,v.field+' · '+t(v.integer?'Integer':'Real')+' ('+v.count+')']):
    periodColumns(columns,time,index);
  return <>
    <label>{t(prompt?'First Variable (X)':'Assoc. Var.')}
      <select id={prompt?'category-initial':'category-variable'} value={field} name="variable"
        {...(prompt?{size:10,autoFocus:true,style:{height:'auto'},onDoubleClick:()=>submit!(field)}:{})}
        onChange={e=>change(e.target.value)}>
        {choices.map(([f,name])=><option key={f} value={f}>{name}</option>)}
      </select>
    </label>
    {group&&<label>{t('Time')}
      <select id={prompt?'category-initial-time':'category-period'} value={index}
        onChange={e=>{
          const next=group.fields[+e.target.value];
          if(next)change(next);
        }}>
        {time!.labels.map((label: string,i: number)=><option key={i} value={i} disabled={!group.fields[i]}>
          {group.fields[i]?label:label+' · '+t('<placeholder>')}
        </option>)}
      </select>
    </label>}
  </>;
}

// Keep the same input mounted while a dragged cutoff crosses a neighbour.
function BreakSlider({breaks,range,index,move}: {
  breaks: string[];
  range: number[];
  index: number;
  move: (value: string[], index: number) => void;
}){
  const t=useMapText();
  const numbers=breaks.map(s=>s.trim()?Number(s):NaN);
  const finite=numbers.filter(Number.isFinite);
  const min=Math.min(range[0],...finite),max=Math.max(range[1],...finite);
  const value=Number.isFinite(numbers[index])?numbers[index]:min;
  return <div className="cat-slider">
    <input type="range" aria-label={t('Adjust break')+' '+(index+1)} aria-orientation="vertical"
      min={min} max={max} step="any" value={value} title={String(value)}
      onChange={e=>{
        const v=e.target.valueAsNumber;
        const others=breaks.filter((_,i)=>i!==index);
        if(others.some((s,i)=>!s.trim()||!Number.isFinite(+s)||+s===v||i&&+s<=+others[i-1]))return;
        const next=others.filter(s=>+s<v).length;
        others.splice(next,0,String(v));
        move(others,next);
      }}/>
  </div>;
}

function Editor({state,query,owner,send,onClose,onStore,inlineTitle=false,target='Map'}: {
  state: CategoryEditorState;
  query?: RunModel;
  owner?: number;
  send?: (message: LegacyRecord) => void;
  onClose: () => void;
  onStore?: (value: CategoryEditorProfileItem, field: string, theme: LegacyRecord) => void;
  inlineTitle?: boolean;
  target?: string;
}){
  const t=usePlotText();
  const [focus,focusCut]=useState<number | null>(null);
  const [selectedCut,selectCut]=useState(0);
  const [saving,saveField]=useState(false);
  const [name,rename]=useState('CATEGORIES');
  const [saveError,saveFailed]=useState('');
  const fromMap=onStore||state.facet==='newHere';
  const [naming,setNaming]=useState(state.facet==='new'?'variable':fromMap&&!inlineTitle?'initial':false);
  const live=state.theme;
  const [draft,setDraft]=useState<CategoryEditorDraft>(()=>{
    const d=fresh(live,fromMap?'edit':state.facet) as CategoryEditorDraft;
    if(!fromMap&&state.facet!=='new')return d;
    const base='Custom Breaks ('+live.field+')';
    let title=base;
    for(let n=2;live.profiles?.some((p: CategoryEditorProfileItem)=>p.title.toLowerCase()===title.toLowerCase());n++)title=base+' '+n;
    return {...d,prior:null,title};
  });
  const displayCut=cutFormat(draft.breaks);
  const activeCut=Math.min(selectedCut,draft.k-2);
  function startNew(){
    setNaming('new');confirm(false);
  }
  function finishTitle(title: string){
    const field=draft.field;
    setDraft(naming==='rename'?{...draft,title}:{...(naming==='new'?fresh(live,'new') as CategoryEditorDraft:draft),field,title});
    setNaming(false);info('');
  }
  async function savePreview(){
    if(!ready||!name.trim())return;
    setBusy(true);saveFailed('');
    try{
      await query!({model:'save_category_preview',keys:preview.keys,fields:[{field:name.trim(),values:preview.codes}]});
      saveField(false);
    }catch(e){saveFailed(errorMessage(e))}
    finally{setBusy(false)}
  }
  const [preview,setPreview]=useState<CategoryEditorPreview | null>(null);
  const [notice,info]=useState('');
  const [error,report]=useState('');
  const [busy,setBusy]=useState(false);
  const [remove,confirm]=useState(false);
  const [loading,setLoading]=useState(true);
  const current=useRef(query),queue=useRef(Promise.resolve());
  current.current=query;
  const standard=draft.standard;
  const [candidates,setCandidates]=useState<CategoryEditorValueItem[] | null>(null);
  const unique=standard && draft.method==='unique';
  const fixed=standard && !draft.method.startsWith('geo');
  const edit=(patch: LegacyRecord)=>{setLoading(true);setDraft(d=>({...d,...patch}));confirm(false);info('');};
  // Desktop studies allow one calculation at a time. Discard obsolete
  // previews before the next request, even during continuous slider input.
  useEffect(()=>{
    let stale=false;
    setLoading(true);report('');
    const timer=setTimeout(()=>{
      queue.current=queue.current.then(async()=>{
        if(stale)return;
        try{
          if(unique) {
            const choices: unknown=candidates??await current.current!({model:'category_sources'});
            if(!Array.isArray(choices))throw Error('Expected category sources.');
            const values=(choices as CategoryEditorValueItem[]).filter((v: CategoryVariable)=>v.integer);
            if(stale)return;
            if(!candidates)setCandidates(values);
            if(!values.length)throw Error('Unique Values Map requires an integer field with up to 64 values.');
            if(!values.some((v: CategoryEditorValueItem)=>v.field===draft.field)){
              setDraft({...draft,field:values[0].field});
              return;
            }
          }
          const options=request(draft) as CategoryEditorOptions;
          if(!standard&&draft.source==='geoequal'&&!draft.breaks){
            const group=live.time?.groups.find((g: CategoryEditorGroupItem)=>g.fields.includes(draft.field));
            if(group)options.periods=referencePeriods(group);
          }
          const result=await current.current!({model:'category_preview',options}) as Omit<CategoryEditorPreview,'draft'|'options'>;
          if(stale)return;
          if(!standard&&!draft.breaks){
            setDraft(seed(draft,result));
            return;
          }
          setPreview({...result,options,draft} as CategoryEditorPreview);
          setLoading(false);
        }catch(e){if(!stale){report(errorMessage(e));setLoading(false);}}
      });
    },65);
    return ()=>{stale=true;clearTimeout(timer);};
  },[draft]);
  const ready=!busy&&!loading&&preview?.draft===draft&&!error;
  const profiles=live.profiles||[];
  const duplicate=inlineTitle&&profiles.some((p: CategoryEditorProfileItem)=>p.title.toLowerCase()===draft.title.trim().toLowerCase());
  const {range=[0,1]}=preview||{};
  async function apply(deleting=false) {
    if(!deleting && !ready)return;
    setBusy(true);
    try {
      const {field,definition,method,k}=preview?.options||{};
      if(onStore){
        const theme=await query!({model:'category_edit',edit:{action:'store',definition}});
        await onStore(definition!,field!,theme);
        return;
      }
      const update=deleting?{action:'remove',title:draft.prior}:standard?{action:'set',field,method,k}:
        {action:'put',field,definition,prior:draft.prior};
      const result=await query!({model:'category_edit',edit:update});
      if(standard){onClose?.();return;}
      if(deleting){
        if(typeof result.field!=='string'||!Array.isArray(result.profiles))throw Error('Incomplete category list.');
        setDraft(fresh({...live,field:result.field,profiles:result.profiles},'new') as CategoryEditorDraft);
      }else if(definition&&field)setDraft(existing(definition,field) as CategoryEditorDraft);
      info(deleting?'Classification removed.':'Applied to map. Save the project to keep these categories.');
      confirm(false);
    }catch(e){report(errorMessage(e));}
    finally{setBusy(false);}
  }
  function choose(e: Pick<MouseEvent, 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>,classes: number[],index: number){
    const slots: number[]=[];
    classes.forEach((c: number,i)=>{if(c===index)slots.push(i);});
    const mode=e.altKey?'subtract':e.shiftKey?'add':e.ctrlKey||e.metaKey?'toggle':'replace';
    send!({owner,phase:'select',base:state.rev,mode,slots});
  }
  function cut(i: number,value: string){
    edit({breaks:replace(draft.breaks,i,value),source:'manual',boundary:'mixed'});
  }
  const variables=<CategoryField columns={live.columns} time={live.time} field={draft.field}
    candidates={unique?candidates:null}
    change={(field: string)=>edit({field,...(draft.source&&draft.source!=='manual'?{breaks:null}:{})})}/>;
  const classes=<label>{t('Categories')}
    <select id="category-k" value={draft.k} disabled={draft.source==='unique'}
      onChange={e=>{
        const k=Number(e.target.value);
        if(k===1){
          selectCut(0);
          edit({source:'manual',k,breaks:[],boundary:'mixed',labels:null,
            colors:draft.scheme==='custom'?[draft.colors.at(-1)]:palette(draft.scheme,1)});
        }else edit({k,breaks:null,labels:null});
      }}>
      {!standard&&<option value="1">1</option>}
      {rows.map(n=><option key={n}>{n}</option>)}
    </select>
  </label>;
  return <div className="category-editor" data-study="categories" data-count={state.selectedSlots?.length||0} data-revision={state.rev}>
    <CategoryStyle/>
    <header><h2>{standard?categoryLabels[draft.method as keyof typeof categoryLabels] :t('Category Editor')}</h2>
      <span>{state.name} · {state.selectedSlots?.length||0} {t('selected')}</span>
    </header>
    <div className="cat-body">
      <fieldset disabled={busy}>
        {standard?<div className="cat-pair">
          <label>{t('Map Type')}<select id="category-method" value={draft.method}
              onChange={e=>edit({method:e.target.value,k:e.target.value==='unique'?5:
                e.target.value.startsWith('geo')?draft.k:6})}>
            {Object.entries(categoryLabels).map(([id,name])=><option key={id} value={id}>{name}</option>)}
          </select></label>
          {variables}
          {!fixed&&classes}
          {draft.method==='percentile' && preview && preview.classes.length<=100 &&
            <small>Percentile maps work best with more than 100 observations.</small>}
        </div>:<>
          <h3>{t('Create Custom Breaks')}</h3>
          {!onStore&&<div className="cat-actions">
            <select id="category-profile" aria-label="Custom Breaks" value={draft.prior||''}
              onChange={e=>{
                const profile=profiles.find((p: CategoryEditorProfileItem)=>p.title===e.target.value);
                setDraft(profile?existing(profile,draft.field) as CategoryEditorDraft:fresh(live,'new') as CategoryEditorDraft);
                confirm(false);info('');
              }}>
              <option value="">{t('Create New Custom')}</option>
              {profiles.map((p: CategoryEditorProfileItem)=><option key={p.title}>{p.title}</option>)}
            </select>
            <button id="category-new" onClick={startNew}>{t('New')}</button>
            <button id="category-rename" disabled={!draft.prior} onClick={()=>setNaming('rename')}>{t('Edit Title')}</button>
            <button id="category-delete" disabled={!draft.prior} onClick={()=>confirm(!remove)}>{t('Delete')}</button>
          </div>}
          {!onStore&&<LegacyClassificationExchange {...{state,draft,ready,preview,edit}}/>}
          {remove&&<div className="cat-actions">{t('Remove')} “{draft.prior}”?
            <button onClick={()=>confirm(false)}>{t('Cancel')}</button>
            <button className="danger" onClick={()=>apply(true)}>{t('Delete classification')}</button>
          </div>}
          <div className="cat-pair">
            <label>{t('New Categories Title')}
              <input id="category-title" value={draft.title} onChange={e=>edit({title:e.target.value})}/>
            </label>
            {variables}
            <label>{t('Breaks')}
              <select id="category-source" value={draft.source}
                onChange={e=>edit({source:e.target.value,k:draft.k===1&&e.target.value!=='manual'?5:draft.k,
                  breaks:e.target.value==='manual'?draft.breaks:null,
                  labels:null,boundary:'mixed'})}>
                <option value="manual">{t('User Defined')}</option>
                {Object.entries<string>(traditional).map(([id,name])=><option value={id} key={id}>{t(name)}</option>)}
              </select>
            </label>
            {classes}
            {draft.source==='geojenks'&&<label>{t('Natural breaks algorithm')}
              <select id="category-solver" value={draft.naturalBreaks??'classic'}
                onChange={e=>edit({naturalBreaks:e.target.value,breaks:null,labels:null})}>
                <option value="classic">{t('Classic GeoDa')}</option>
                <option value="exact">{t('Exact Jenks')}</option>
              </select>
            </label>}
            <label>{t('Color Scheme')}
              <select id="category-scheme" value={draft.scheme}
                onChange={e=>edit({scheme:e.target.value,colors:e.target.value==='custom'?draft.colors:
                  palette(e.target.value,draft.k)})}>
                <option value="diverging">{t('Diverging')}</option>
                <option value="sequential">{t('Sequential')}</option>
                <option value="thematic">{t('Thematic')}</option>
                <option value="custom">{t('Custom')}</option>
              </select>
            </label>
            <label className="cat-check">
              <input type="checkbox" id="category-auto" checked={!draft.labels}
                disabled={!preview||(!draft.labels&&!ready)}
                onChange={e=>edit({labels:e.target.checked?null:preview!.theme.legend.slice(0,draft.k).map((v: CategorySwatch)=>v.label)})}/>
              {t('Automatic Labels')}
            </label>
          </div>
          {draft.source==='geoequal'&&draft.breaks&&draft.fixedRange&&<div>
            <h3>{t('Equal Intervals · Fixed Range')}</h3>
            <div className="cat-pair">
              {['Minimum','Maximum'].map((label,i)=><label key={label}>{t(label)}
                <input id={'category-limit-'+i} inputMode="decimal" value={draft.fixedRange[i]}
                  onChange={e=>edit(equalRange(draft,replace(draft.fixedRange,i,e.target.value)))}/>
              </label>)}
            </div>
            {draft.periodRange&&<div className="cat-actions">
              <button type="button" id="category-all-periods"
                onClick={()=>edit(equalRange(draft,draft.periodRange.map(String)))}>{t('Use All Time Periods')}</button>
              <small>{t('All available periods')} · {draft.periodRange.map(compact).join(' – ')}</small>
            </div>}
            <small>{t('These breaks stay fixed when the Time Player advances.')}</small>
          </div>}
          {!onStore&&<button id="category-to-table" disabled={!ready} onClick={()=>{saveFailed('');saveField(true)}}>{t('Save Categories to Table…')}</button>}
          <h3>{t('Edit Custom Breaks')}</h3>
          <div className="cat-cuts"><div>
          {draft.colors.map((color: string,i: number)=>{
            const labels=draft.labels;
            const inputs=draft.breaks;
            return <div key={i} className="cat-row">
              <input type="color" aria-label={t('Fill color')+' '+(i+1)} value={color}
                onChange={e=>edit({colors:replace(draft.colors,i,e.target.value),scheme:'custom'})}/>
              <input aria-label={t('Category label')+' '+(i+1)} disabled={!labels}
                value={labels?.[i]??automaticLabel(preview,preview?.theme.legend[i]?.label)??''}
                onChange={e=>edit({labels:replace(labels!,i,e.target.value)})}/>
              {inputs&&i<inputs.length&&<>
                <label className="cat-index"><input type="radio" aria-label={t('Select break')+' '+(i+1)} checked={i===activeCut}
                  onChange={()=>selectCut(i)}/> {i+1}</label>
                <input onFocus={()=>{selectCut(i);focusCut(i)}} onBlur={()=>focusCut(null)} id={'category-break-'+i} aria-label={t('Break')+' '+(i+1)} inputMode="decimal"
                  title={inputs[i]} value={focus===i||!inputs[i].trim()||!Number.isFinite(+inputs[i])?inputs[i]:displayCut(inputs[i])}
                  onChange={e=>cut(i,e.target.value)}/>
              </>}
            </div>;
          })}
          </div>
          {draft.k===1&&<div className="cat-slider"><input disabled type="range" aria-label={t('Adjust break')}/></div>}
          {!!draft.breaks?.length&&<BreakSlider breaks={draft.breaks} range={range} index={activeCut}
            move={(breaks,index)=>{
              selectCut(index);
              edit({breaks,source:'manual',boundary:'mixed'});
            }}/>}
          </div>
        </>}
        {duplicate&&<p role="alert">{t('Choose a unique title.')}</p>}
        <p role="status">{t(loading?'Updating histogram…':notice)}</p>
        {error&&<p role="alert">{t(error)}</p>}
        <div className="cat-actions">
          <button id="category-close" onClick={onClose}>{t('Close')}</button>
          <button id="category-apply" className="main-action" disabled={!ready||duplicate} onClick={()=>apply()}>
            {standard?t('OK'):t('Apply to ')+t(target)}
          </button>
        </div>
      </fieldset>
      <Distribution {...{preview,choose,state,query}} enabled={ready}/>
      {naming==='variable'?<VariablePrompt fields={live.columns} time={live.time} initial={draft.field} cancel={onClose}
        submit={field=>{setDraft({...fresh(live,'new') as CategoryEditorDraft,field});setNaming('initial')}}/>:naming&&<CategoryPrompt title={naming==='rename'?'Edit Title':'New Categories Title'}
        label="Custom Categories Title" initial={naming==='rename'?draft.title:'Custom Breaks ('+draft.field+')'}
        cancel={()=>{if(naming==='initial')onClose();else setNaming(false)}} submit={finishTitle}
        taken={profiles.filter((p: CategoryEditorProfileItem)=>naming!=='rename'||p.title!==draft.prior)}/>}
      {saving&&<CategoryPrompt title="Save Categories to Table" label="New field" initial={name}
        cancel={()=>saveField(false)} submit={savePreview} update={rename} busy={busy} error={saveError}/>}

    </div>
  </div>;
}

function VariablePrompt({fields,time,initial,cancel,submit}: {
  fields: string[];
  time?: CategoryEditorTime;
  initial: string;
  cancel: () => void;
  submit: (field: string) => void;
}){
  const t=useMapText();
  const ref=useRef<HTMLDialogElement>(null);
  const [field,pick]=useState(initial);
  React.useLayoutEffect(()=>{
    const el=ref.current!;el.showModal();return ()=>el.close();
  },[]);
  return <dialog ref={ref} className="cat-prompt" aria-label="Variable Settings"
    onCancel={e=>{e.preventDefault();cancel()}}>
    <form onSubmit={e=>{e.preventDefault();submit((e.currentTarget.elements.namedItem("variable") as HTMLInputElement).value)}}>
      <h3>{t('Variable Settings')}</h3>
      <CategoryField columns={fields} {...{time,field,submit}} change={pick} prompt/>
      <div className="cat-actions"><button type="button" onClick={cancel}>{t('Cancel')}</button>
        <button className="main-action" disabled={!field}>{t('OK')}</button></div>
    </form>
  </dialog>;
}

function CategoryPrompt({title,label,initial,cancel,submit,taken=[],update,busy,error}: {
  title: string;
  label: string;
  initial: string;
  cancel: () => void;
  submit: (name: string) => void;
  taken?: CategoryEditorTakenItem[];
  update?: (value: string) => void;
  busy?: boolean;
  error?: string;
}){
  const t=useMapText();
  const ref=useRef<HTMLDialogElement>(null);
  const [text,set]=useState(initial);
  const exists=taken.some((p: CategoryEditorTakenItem)=>p.title.toLowerCase()===text.trim().toLowerCase());
  React.useLayoutEffect(()=>{
    const el=ref.current!;el.showModal();el.querySelector('input')!.select()!;
    return ()=>el.close();
  },[]);
  return <dialog ref={ref} className="cat-prompt" aria-label={title}
    onCancel={e=>{e.preventDefault();if(!busy)cancel()}}>
    <form onSubmit={e=>{e.preventDefault();if(!busy&&!exists&&text.trim())submit(text.trim())}}>
      <h3>{t(title)}</h3>
      <label>{t(label)}<input value={text} disabled={busy} onChange={e=>{set(e.target.value);update?.(e.target.value)}}/></label>
      {(exists||error)&&<p role="alert">{exists?t('Choose a unique title.'):error}</p>}
      <div className="cat-actions">
        <button type="button" disabled={busy} onClick={cancel}>{t('Cancel')}</button>
        <button className="main-action" disabled={busy||!text.trim()||exists}>{t('OK')}</button>
      </div>
    </form>
  </dialog>;
}

export function Categories(props: CategoryEditorProps){
  if(props.state.facet==='classic')return <LegacyProjectExport {...props as React.ComponentProps<typeof LegacyProjectExport>}/>;
  return props.state.facet==='save'?<SaveCategories {...props as React.ComponentProps<typeof SaveCategories>}/>:<Editor {...props as React.ComponentProps<typeof Editor>}/>;
}
