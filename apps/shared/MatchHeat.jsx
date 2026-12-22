import React,{useEffect,useRef,useState} from 'react';
import {usePlotText} from './locale.jsx';
import {HeatCircles51} from './HeatMenu51.jsx';

const labels={radius:'Specify Bandwidth',core:'Specify Core Distance',alpha:'Change Transparency'};
const units={deg:'Degrees',m:'Meters',km:'Kilometers'};

function HeatDialog({page,close,data,settings,update,threshold}){
  const t=usePlotText(),dialog=useRef(null);
  const core=page==='core',alpha=page==='alpha';
  const [unit,choose]=useState(settings.heatUnit);
  const [width,set]=useState(String(settings.heatAuto?threshold:settings.heatRadius));
  const [field,pick]=useState(settings.coreField);
  const [opacity,change]=useState(settings.heatOpacity);
  const valid=core?!!field&&data.columns[field]?.every(v=>Number.isFinite(v)&&v>=0):width!==''&&Number.isFinite(+width)&&+width>=0;
  useEffect(()=>{
    const el=dialog.current;
    el.showModal();
    return ()=>el.close();
  },[]);
  const maximum=Math.max(2*threshold,1e-12);
  const title=t(page==='radius'?'Heat Map Bandwidth Setup Dialog':labels[page]);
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
        onChange={e=>change(1-e.target.value/100)}/><output>{Math.round(100*(1-opacity))}%</output></label>:<>
        {core?<label>{t('Variable')}<select size="6" value={field} onChange={e=>pick(e.target.value)}>
          {Object.keys(data.columns).map(k=><option key={k}>{k}</option>)}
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

export function useMatchHeat({data,geo,result,display:d,setDisplay,shapes,swatch}){
  const t=usePlotText();
  const [page,open]=useState('');
  const enabled=shapes.points&&!!geo.extent&&data.keys.length<=10000;
  const update=patch=>setDisplay(old=>({...old,...patch}));
  const command=(k,label)=> <button data-heat-setting={k} disabled={!enabled} onClick={()=>open(k)}>{t(label)}</button>;
  function input(key,label,color=false){
    return <label><input data-heat-option={key} disabled={!enabled} type={color?'color':'checkbox'}
      {...(color?{value:d[key]}:{checked:d[key]})} onChange={e=>update({[key]:color?e.target.value:e.target.checked,
        ...(color?{[key==='heatColor'?'heatSingle':'heatOutline']:true}:{})})}/>{t(label)}</label>;
  }
  const menu=<>
    <label><input data-heat-option="heatMap" type="checkbox" checked={d.heatMap} disabled={!enabled&&!d.heatMap}
      onChange={()=>d.heatMap?update({heatMap:false}):d.coreField?open('core'):open('radius')}/>{t('Display Heat Map')}</label>
    {command('radius',labels.radius)}
    {command('core',labels.core)}
    {input('heatColor','Change Fill Color',true)}
    {input('heatSingle','Use a single color')}
    {input('heatStroke','Change Outline Color',true)}
    {input('heatOutline','Show outlines')}
    {command('alpha',labels.alpha)}
    {input('heatTop','Heat Map on Top')}
  </>;
  const [distance,remember]=useState(null),[error,warn]=useState('');
  const needsThreshold=enabled&&(page==='radius'||d.heatMap&&d.heatAuto);
  useEffect(()=>{
    if(!needsThreshold||distance!==null)return;
    let live=true;
    warn('');
    shapes.request('tree').then(r=>{if(live)remember(r.threshold)},e=>{if(live){open('');warn(e.message)}});
    return ()=>{live=false};
  },[needsThreshold,distance]);
  const dialog=page&&(page!=='radius'||distance!==null)&&<HeatDialog {...{page,data,update}} threshold={distance??0} close={()=>open('')} settings={d}/>;
  const field=d.coreField&&data.columns[d.coreField];
  const invalid=d.heatMap&&(!enabled||d.coreField&&!field?.every(v=>Number.isFinite(v)&&v>=0));
  const width=d.heatAuto?distance:d.heatRadius;
  let circles=null;
  if(result&&d.heatMap&&!invalid&&(field||width!==null)){
    const widths=field||data.keys.map(()=>width);
    // Inverse Mercator scale at the point. Coordinate radii remain in degrees.
    const scale=584/geo.extent[2];
    const factors=d.heatUnit==='deg'?Math.PI/180*scale:data.geometry.map(g=>
      scale*(d.heatUnit==='km'?1000:1)/(6378137*Math.cos(g.coordinates[1]*Math.PI/180)));
    circles=<HeatCircles51 xy={geo.centers} widths={widths} scale={factors} groups={result.card} color={d.heatColor}
      palette={swatch} opacity={d.heatOpacity} options={{single:d.heatSingle,stroke:d.heatOutline&&d.heatStroke}}/>;
  }
  return {menu,dialog,circles,error:invalid?t('Check point geometry and core distances.'):error,
    pending:needsThreshold&&distance===null&&!error,bandwidth:d.heatMap&&!field?width:null};
}
