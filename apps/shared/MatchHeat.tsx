import type {StudyGeometry} from './types.ts';
import type {LegacyRecord} from './types.ts';
import React,{useEffect,useRef,useState} from 'react';
import {usePlotText} from './locale.tsx';
import {HeatCircles51} from './HeatMapControls.tsx';

type MatchHeatSettings = LegacyRecord & {
  heatUnit: string;
  heatAuto: boolean;
  heatRadius: number;
  heatOpacity: number;
};

type MatchHeatData = LegacyRecord & {
  keys: string[];
  readField?: (field: string) => Promise<number[]>;
  columns?: Record<string, number[]>;
  points?: number[][];
  geometry?: StudyGeometry[];
  epoch?: number | string;
  fields?: string[];
};

type MatchHeatGeo = LegacyRecord & {
  projection?: {mercator: boolean; z: number};
  extent?: number[];
  centers?: (number[] | null)[];
  locations?: number[][];
};

type MatchHeatResult = LegacyRecord & {
  threshold: number;
  card: number[];
};

type MatchHeatDisplay = LegacyRecord & {
  coreField: string;
  heatMap: boolean;
  heatAuto: boolean;
  heatRadius: number;
  heatUnit: string;
  heatColor: string;
  heatOpacity: number;
  heatSingle: boolean;
  heatOutline: boolean;
  heatStroke: string;
  heatTop: boolean;
};

type MatchHeatShapes = LegacyRecord & {
  request: (method: string) => Promise<LegacyRecord>;
  points: boolean;
};

type MatchHeatCache = LegacyRecord & {
  columns: Record<string, number[] | null>;
  epoch?: number | string;
};


const labels={radius:'Specify Bandwidth',core:'Specify Core Distance',alpha:'Change Transparency'};
const units={deg:'Degrees',m:'Meters',km:'Kilometers'};

function HeatDialog({page,close,data,settings,update,threshold,field,pick}: {
  page: string;
  close: () => void;
  data: {columns?:Record<string,number[]|null>;fields?:string[]};
  settings: MatchHeatSettings;
  update: (value: LegacyRecord) => void;
  threshold: number;
  field: string;
  pick: (name: string) => void;
}){
  const t=usePlotText(),dialog=useRef<HTMLDialogElement>(null);
  const core=page==='core',alpha=page==='alpha';
  const [unit,choose]=useState(settings.heatUnit);
  const [width,set]=useState(String(settings.heatAuto?threshold:settings.heatRadius));
  const [opacity,change]=useState(settings.heatOpacity);
  const valid=core?!!field&&data.columns![field]?.every(v=>Number.isFinite(v)&&v>=0):width!==''&&Number.isFinite(+width)&&+width>=0;
  useEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    return ()=>el.close();
  },[]);
  const maximum=Math.max(2*threshold,1e-12);
  const title=t(page==='radius'?'Heat Map Bandwidth Setup Dialog':labels[page as keyof typeof labels]);
  return <dialog ref={dialog} data-heat-dialog={page} aria-label={title} onCancel={e=>{e.preventDefault();close()}}
    style={{border:'1px solid #a3baca',borderRadius:8,color:'inherit',width:'min(380px,90vw)'}}>
    <form className="nm-save" onSubmit={e=>{
      e.preventDefault();
      if(alpha)update({heatOpacity:opacity});
      else if(valid)update({heatMap:true,heatUnit:unit,heatAuto:false,...(core?{coreField:field}:{coreField:'',heatRadius:+width})});
      else return;
      close();
    }}>
      <strong>{title}</strong>
      {alpha?<label>{t('Transparency')} <input type="range" min="0" max="100" value={Math.round(100*(1-opacity))}
        onChange={e=>change(1-Number(e.target.value)/100)}/><output>{Math.round(100*(1-opacity))}%</output></label>:<>
        {core?<label>{t('Variable')}<select size={6} value={field} onChange={e=>pick(e.target.value)}>
          {(data.fields??Object.keys(data.columns!)).map((k: string)=><option key={k}>{k}</option>)}
        </select></label>:<>
          {unit==='deg'&&<input type="range" aria-label={t('Bandwidth')} min="0" max={maximum} step="any"
            value={Math.min(maximum,+width||0)} style={{width:'100%'}} onChange={e=>set(e.target.value)}/>}
          <label>{t('Bandwidth')} <input type="number" style={{width:150}} min="0" required step="any" value={width} onChange={e=>set(e.target.value)}/></label>
          <button type="button" onClick={()=>{set(String(threshold));choose('deg')}}>{t('Default bandwidth')} · {Number(threshold.toPrecision(6))}°</button>
        </>}
        <label>{t('Units')}<select data-heat-unit="" value={unit} onChange={e=>choose(e.target.value)}>
          {Object.entries(units).map(([k,v])=><option key={k} value={k}>{t(v)}</option>)}
        </select></label>
        <small>{t(unit==='deg'?'Unprojected coordinates. A degree does not represent a constant ground distance.':'Ground radii are approximated at each point’s latitude.')}</small>
        {core&&field&&!valid&&<div role="alert">{t('Select a complete, nonnegative core distance variable.')}</div>}
      </>}
      <div className="xp-row"><button type="submit" disabled={!alpha&&!valid} className="nm-primary">{t('OK')}</button>
        <button type="button" onClick={close}>{t('Cancel')}</button></div>
    </form>
  </dialog>;
}

export function useMatchHeat<D extends MatchHeatDisplay>({data,geo,result,display:d,setDisplay,shapes,swatch}: { data: MatchHeatData & {keys:string[]}; geo: MatchHeatGeo; result: {card:number[]} | null; display: D; setDisplay: React.Dispatch<React.SetStateAction<D>>; shapes: MatchHeatShapes; swatch: (group: number) => string }){
  const t=usePlotText();
  const [page,open]=useState('');
  const [draft,pick]=useState('');
  const [cache,store]=useState<MatchHeatCache | null>(null);
  const candidate=page==='core'?draft:d.heatMap?d.coreField:'';
  const columns=cache?.epoch===data.epoch?cache?.columns:undefined;
  const reading=!!(data.readField&&candidate&&!Object.hasOwn(columns??{},candidate));
  useEffect(()=>{
    if(!reading)return;
    let stale=false;
    const done=(values: number[] | null)=>{
      if(!stale)store({epoch:data.epoch,columns:{...columns,[candidate]:values?.length===data.keys.length?values:null}});
    };
    data.readField!(candidate).then(done,()=>done(null));
    return ()=>{stale=true};
  },[reading,candidate,data.epoch]);
  const enabled=shapes.points&&!!(geo.extent||geo.projection)&&data.keys.length<=10000;
  const update=(patch: LegacyRecord)=>setDisplay(old=>({...old,...patch}));
  const show=(key: string)=>{pick(d.coreField);open(key)};
  const command=(k: string,label: string)=> <button data-heat-setting={k} disabled={!enabled} onClick={()=>show(k)}>{t(label)}</button>;
  function input(key: string,label: string,color=false){
    return <label><input data-heat-option={key} disabled={!enabled} type={color?'color':'checkbox'}
      {...(color?{value:d[key] as string}:{checked:d[key] as boolean})} onChange={e=>update({[key]:color?e.target.value:e.target.checked,
        ...(color?{[key==='heatColor'?'heatSingle':'heatOutline']:true}:{})})}/>{t(label)}</label>;
  }
  const menu=<>
    <label><input data-heat-option="heatMap" type="checkbox" checked={d.heatMap} disabled={!enabled&&!d.heatMap}
      onChange={()=>d.heatMap?update({heatMap:false}):d.coreField?show('core'):show('radius')}/>{t('Display Heat Map')}</label>
    {command('radius',labels.radius)}
    {command('core',labels.core)}
    {input('heatColor','Change Fill Color',true)}
    {input('heatSingle','Use a single color')}
    {input('heatStroke','Change Outline Color',true)}
    {input('heatOutline','Show outlines')}
    {command('alpha',labels.alpha)}
    {input('heatTop','Heat Map on Top')}
  </>;
  const [distance,remember]=useState<number | null>(null),[error,warn]=useState('');
  const needsThreshold=enabled&&(page==='radius'||d.heatMap&&d.heatAuto);
  useEffect(()=>{
    if(!needsThreshold||distance!==null)return;
    let live=true;
    warn('');
    shapes.request('tree').then(r=>{if(live)remember((r as MatchHeatResult).threshold)},(e: Error)=>{if(live){open('');warn(e.message)}});
    return ()=>{live=false};
  },[needsThreshold,distance]);
  const dialog=page&&(page!=='radius'||distance!==null)&&<HeatDialog {...{page,update,pick}} field={draft} data={{...data,columns:data.columns??columns??{}}} threshold={distance??0} close={()=>open('')} settings={d}/>;
  const field=d.coreField?(data.columns??columns)?.[d.coreField]:undefined;
  const invalid=d.heatMap&&(!enabled||d.coreField&&!reading&&!field?.every((v: number)=>Number.isFinite(v)&&v>=0));
  const width=d.heatAuto?distance:d.heatRadius;
  let circles=null;
  if(result&&d.heatMap&&!invalid&&(field||!d.coreField&&width!==null)){
    const widths=field||data.keys.map(()=>width!);
    // Inverse Mercator scale at the point. Coordinate radii remain in degrees.
    const rad=Math.PI/180;
    const flat=geo.projection&&!geo.projection.mercator;
    const scale=geo.projection?geo.projection.z/(flat?rad:1):584/geo.extent![2];
    const cos=d.heatUnit==='deg'?null:data.keys.map((_,i)=>{
      const lat=data.points?data.points[i][1]:(data.geometry![i] as Extract<StudyGeometry,{type:'Point'}>).coordinates[1];
      return Math.cos(Math.min(85.05112878,Math.abs(lat))*rad);
    });
    const factors=cos?cos.map(c=>scale*(d.heatUnit==='km'?1000:1)/(6378137*c)):rad*scale;
    // In unprojected longitude/latitude, ground circles have shorter vertical radii.
    circles=<HeatCircles51 xy={geo.centers??geo.locations!} aspect={flat&&cos} widths={widths} scale={factors} groups={result.card} color={d.heatColor}
      palette={swatch} opacity={d.heatOpacity} options={{single:d.heatSingle,stroke:d.heatOutline&&d.heatStroke}}/>;
  }
  return {menu,dialog,circles,top:d.heatTop,error:invalid?t('Check point geometry and core distances.'):error,
    pending:reading||needsThreshold&&distance===null&&!error,bandwidth:d.heatMap&&!field?width:null};
}
