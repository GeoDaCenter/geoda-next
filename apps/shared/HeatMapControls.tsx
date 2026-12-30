import type {LegacyRecord, StudyData} from './types.ts';
import React,{useLayoutEffect,useMemo,useRef,useState} from 'react';

type HeatMapControlsStyle = LegacyRecord & {
  group: string;
  stroke: string | null | false;
  top: boolean;
  single: boolean;
};

type HeatMapControlsOptions = LegacyRecord & {
  single: boolean;
  stroke: string | null | false;
};


const style=`
.region21 .heat51{box-sizing:border-box;width:min(350px,94vw);max-height:92vh;overflow:auto;background:white;
  color:#1c3550;border:1px solid #bac9d8;box-shadow:0 10px 46px #073b5a30;border-radius:10px;padding:14px}
.region21 .heat51::backdrop{background:#102f4824}
.region21 .heat51 h3{font-weight:660;font-size:16px;margin:0 0 8px}
.region21 .heat51 button{display:flex;justify-content:space-between;align-items:center;width:100%;
  gap:10px;padding:7px 9px;text-align:left;border:1px solid transparent}
.region21 .heat51 button:hover:not(:disabled){background:#eff6f9}
.region21 .heat51 button:focus-visible{outline:2px solid #057b76}
.region21 .heat51 .top21{justify-content:flex-end;margin-top:12px}
.region21 .heat51 .top21 button{width:auto;border-color:#b2c4d3}
.region21 .heat51 .top21 .apply51{background:#046969;color:white}
.region21 .heat51 hr{border:none;border-top:1px solid #e0e8ed}
.region21 .heat51 [role=alert]{color:#913f14}
`;

export function HeatMapControls({data,heat,style:settings,update,onClose,show,setShow,opacity,alpha,
                            setColor,color,recompute,coreField,layer,activate,clustered,uniform}: {
  data: StudyData;
  heat: boolean;
  style: HeatMapControlsStyle;
  update: (value: Partial<typeof settings>) => void;
  onClose: () => void;
  show: boolean;
  setShow: (enabled: boolean) => void;
  opacity: number;
  alpha: (value: number) => void;
  setColor: (name: string) => void;
  color: string;
  recompute: (value: LegacyRecord) => void;
  coreField: string;
  layer: string;
  activate: () => void;
  clustered: boolean;
  uniform: number;
}){
  const popup=useRef<HTMLDialogElement>(null);
  const [page,open]=useState('menu');
  const [field,choose]=useState(coreField||(!heat?'':Object.hasOwn(data.columns,'HDB_CORE')?'HDB_CORE':''));
  const [groups,setGroups]=useState(settings.group||(!heat?'':Object.hasOwn(data.columns,'CL')?'CL':''));
  const [bandwidth,change]=useState(String(uniform));
  const [fill,paint]=useState(color),[outline,border]=useState(settings.stroke||'#52718d');
  const [useOutline,stroke]=useState(!!settings.stroke);
  const [transparency,adjust]=useState(+(1-opacity).toFixed(2));
  const [error,fail]=useState('');
  const columns=Object.keys(data.columns);
  useLayoutEffect(()=>{
    const el=popup.current!;
    el.showModal();
    return ()=>el.close();
  },[]);
  useLayoutEffect(()=>{
    popup.current!.querySelector<HTMLElement>('select, input, button:enabled')?.focus();
  },[page]);
  const enabled=show&&(heat||layer==='core');
  const menu=(key: string,label: string,checked?: boolean | null,available=true)=><button data-heat-command={key} disabled={!available}
    role={checked==null?'menuitem':'menuitemcheckbox'} aria-checked={checked ?? undefined}
    onClick={()=>{
      if(key==='top'){update({...settings,top:!settings.top});onClose();}
      else if(key==='display'){setShow(!enabled);if(!enabled)activate();onClose();}
      else open(key);
    }}>{label}<span>{checked==null?'›':checked?'✓':''}</span></button>;
  function apply(){
    if(page==='field'){
      if(heat&&!field)return fail('Choose a core distance column.');
      if(field&&data.columns[field].some(v=>!Number.isFinite(v)||v<0))
        return fail('Use complete, nonnegative radii in the same units as the coordinates.');
      if(groups&&data.columns[groups].some(v=>!Number.isSafeInteger(v)||v<0))
        return fail('Choose integer cluster IDs. Use zero for noise.');
      if(heat)recompute({coreField:field});
      update({...settings,core:field,radius:null,group:groups,single:false});
    }else if(page==='radius'){
      if(!bandwidth.trim()||!Number.isFinite(+bandwidth)||+bandwidth<0)return fail('Enter a nonnegative bandwidth.');
      if(heat)recompute({coreField:'',radius:+bandwidth});
      update({...settings,core:'',radius:+bandwidth});
    }else if(page==='opacity')alpha(1-transparency);
    else if(page==='fill'){setColor(fill);update({...settings,single:true});}
    else if(page==='outline')update({...settings,stroke:useOutline?outline:null});
    else if(page==='clusters')update({...settings,single:false});
    activate();setShow(true);onClose();
  }
  const cancel=()=>{if(page==='menu')onClose();else {open('menu');fail('')}};
  return <dialog ref={popup} className="heat51" aria-label="Heat Map" onCancel={e=>{e.preventDefault();cancel()}}>
    <style>{style}</style>
    <h3>Heat Map</h3>
    {page==='menu'?<div role="menu">
      {menu('display','Display Heat Map',enabled)}
      <hr/>
      {menu('radius','Specify Bandwidth')}
      {menu('field','Specify Core Distance')}
      <hr/>
      {menu('fill','Change Fill Color',null,enabled)}
      {clustered&&settings.single&&menu('clusters','Use Cluster Colors')}
      {menu('outline','Change Outline Color',null,enabled)}
      {menu('opacity','Change Transparency',null,enabled)}
      {menu('top','Heat Map on Top',settings.top,enabled)}
    </div>:null}
    {page==='field'&&<>
      <label>Specify Core Distance
        <select data-radius-field="" value={field} onChange={e=>choose(e.target.value)}>
          <option value="">{heat?'Choose a variable':'Current HDBSCAN core distances'}</option>
          {columns.map(k=><option key={k}>{k}</option>)}
        </select>
      </label>
      <small>Use the same units for distances and projected X, Y coordinates.</small>
      {heat&&<label>Cluster colors
        <select data-radius-group="" value={groups} onChange={e=>setGroups(e.target.value)}>
          <option value="">Single fill color</option>{columns.map(k=><option key={k}>{k}</option>)}
        </select>
      </label>}
    </>}
    {page==='radius'&&<label>Specify Bandwidth
      <input aria-label="Bandwidth slider" type="range" min={0} max={Math.max(1,2*uniform,+bandwidth||0)} step="any"
        value={bandwidth||0} onChange={e=>change(e.target.value)}/>
      <input type="number" min={0} step="any"
      value={bandwidth} onChange={e=>change(e.target.value)}/></label>}
    {page==='opacity'&&<label>Transparency · {Math.round(100*transparency)}%
      <input type="range" min={0} max={1} step=".01" value={transparency} onChange={e=>adjust(+e.target.value)}/></label>}
    {page==='fill'&&<label>Change Fill Color<input type="color" value={fill} onChange={e=>paint(e.target.value)}/></label>}
    {page==='outline'&&<>
      <label><input type="checkbox" checked={useOutline} onChange={e=>stroke(e.target.checked)}/> Show outlines</label>
      <label>Outline color<input type="color" value={outline} disabled={!useOutline} onChange={e=>border(e.target.value)}/></label>
    </>}
    {page==='clusters'&&<p>Restore the cluster colors on the heat map?</p>}
    {error&&<p role="alert">{error}</p>}
    <div className="top21">
      <button onClick={cancel}>{page==='menu'?'Close':'Cancel'}</button>
      {page!=='menu'&&<button className="apply51" data-heat-apply="" onClick={apply}>OK</button>}
    </div>
  </dialog>;
}

// The original HeatMapHelper draws circles by category with one common
// coordinate scale. Larger radii retain their size even at the map boundary.
export function HeatCircles51({xy,aspect,scale,widths,groups,color,palette,opacity,options}: {
  xy: (number[]|null)[];
  aspect?: number[]|null|false;
  scale: number | number[];
  widths: number[];
  groups: number[];
  color: string;
  palette: (group: number) => string;
  opacity: number;
  options: HeatMapControlsOptions;
}){
  const order=useMemo(()=>xy.map((_: unknown,i: number)=>i).sort((a: number,b: number)=>groups?groups[a]-groups[b]:0),[xy,groups]);
  return <g data-kernel-map="" data-scale={typeof scale==='number'?scale:'local'} pointerEvents="none">
    {order.map((i: number)=><circle key={i} data-kernel={i} cx={xy[i]![0]} cy={xy[i]![1]}
      transform={aspect?`translate(0 ${xy[i]![1]*(1-aspect[i])}) scale(1 ${aspect[i]})`:undefined}
      data-group={groups?.[i]} data-radius={widths[i]} r={Math.min(1e6,widths[i]*(typeof scale==='number'?scale:scale[i]))}
      fill={groups&&!options.single?palette(groups[i]):color}
      stroke={options.stroke||'none'} strokeWidth=".45" fillOpacity={opacity}/>)}
  </g>;
}
