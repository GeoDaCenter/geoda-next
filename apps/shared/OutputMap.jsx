import React,{useLayoutEffect,useState} from 'react';
import {RateMap,rateShapes,mode,style as rateStyle} from './AnalysisTool.jsx';
import {rateFields} from './rates19.cjs';
import {rateLabel} from './Rates19.jsx';
import {Band64,pairStyle64} from './RatePair64.jsx';
import {RegressionReport} from './RegressionReport.jsx';
import {AverageReport} from './AverageReport.jsx';
import {StudySelection} from './ConnectivitySave.jsx';
import {WindowFrame} from './WindowFrame.jsx';
import {style} from './Explore.jsx';
import {CartogramOutline} from './Cartogram60.jsx';
import {Panel as StatPanel,SaveCodes,css as statCss} from './StatMap19.jsx';
import {useMatchImages,MatchViewport,MatchMap,Parallel28,css as matchCss} from './Neighbor28.jsx';
import {MapColors,useLisaAppearance} from './LisaAppearance.jsx';
import {useMapGraph,ConnectivityMenu,useLisaConnectivity} from './LisaConnectivity.jsx';
import {usePlotText} from './locale.jsx';
import {LisaPeriodNotice,FieldTimeOptions,ConditionalVariables,LisaSaveFields,Scatter,Panel,PairMap,css as lisaCss} from './Lisa26.jsx';
import {registerLisaMap,exportLisaMap,lisaTitle,getisSaveTitle} from './lisa-image.mjs';
import {ReportTextArea} from './TextReport.jsx';
import {MapHost} from './MapWindow.jsx';
import {groupOf,lisaPeriods} from './time20.mjs';
import {AxisEditor,BreakOptions,Precision} from './LisaBreaks.jsx';
import {levels} from './lisa26.mjs';
import {LisaMenu,menuStyle,useLisaMenu,ShapeOptions} from './LisaOptions.jsx';

function InferenceSettings({model,apply,close}){
  const t=usePlotText();
  const {inference,permutations}=model.result;
  const [method,choose]=useState(model.correction??'alpha');
  const [input,change]=useState(String(inference.alpha));
  const value=method==='alpha'?Number(input):inference.alpha;
  const submit=e=>{
    e.preventDefault();
    if(value>0&&value<=1)apply({threshold:value,correction:method});
  };
  return <form className="lisa-popup" role="dialog" aria-label={t('Inference Settings')} data-linked-inference=""
    style={{position:'absolute',inset:0,height:'fit-content',margin:'auto',width:'min(390px,96%)'}}
    onSubmit={submit} onContextMenu={e=>e.stopPropagation()}
    onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape')close()}}>
    <div className="xp-row"><h3>{t('Inference Settings')} ({permutations} {t('permutations')})</h3></div>
    {Object.entries({bonferroni:'Bonferroni Bound',fdr:'False Discovery Rate',alpha:'Input significance'}).map(([key,label])=>
      <div className="xp-row" key={key}>
        <label style={{flex:1}}><input type="radio" name="correction" checked={key===method} value={key}
          onChange={()=>choose(key)}/>{t(label)}</label>
        {key==='alpha'?<input aria-label={t(label)} type="number" min="0" max="1" step="any" required value={input}
          onFocus={()=>choose('alpha')} onChange={e=>{choose('alpha');change(e.target.value)}} disabled={method!=='alpha'}/>:
          <output data-bound={key}>{Number(inference[key].toPrecision(6))}</output>}
      </div>)}
    <div className="xp-row">
      <button className="lisa-main" type="submit" disabled={!(value>0&&value<=1)}>{t('OK')}</button>
      <button type="button" onClick={close}>{t('Close')}</button>
    </div>
  </form>;
}

function SaveLinked({model,host,close}){
  const t=usePlotText();
  const {title,choices,join}=model.saveInfo;
  const heading=['getis','getisStar'].includes(model.result.kind)?getisSaveTitle(model.result,t):t(title);
  const [save,rename]=useState(choices);
  const [focalOnly,limit]=useState(false);
  const [busy,wait]=useState(false),[error,warn]=useState('');
  const names=save.filter(v=>v.enabled).map(v=>v.field.trim().toLowerCase());
  const invalid=!names.length||names.includes('')||names.length!==new Set(names).size;
  async function submit(e){
    e.preventDefault();
    if(invalid||busy)return;
    wait(true);
    try{
      if(await host.infer({save:save.map(({field,enabled})=>({field,enabled})),focalOnly}))close();
      else warn(t('Check the source analysis window and try again.'));
    }catch(e){warn(e.message)}
    finally{wait(false)}
  }
  return <form className="lisa-popup lisa-save" role="dialog" aria-label={heading} data-linked-save=""
    style={{position:'absolute',inset:0,height:'fit-content',margin:'auto',width:'min(392px,96%)'}}
    onSubmit={submit} onContextMenu={e=>e.stopPropagation()}
    onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape'&&!busy)close()}}>
    <div className="xp-row"><h3>{heading}</h3></div>
    <LisaSaveFields {...{save,rename}} rows={model.keys.length}/>
    {join&&<div className="xp-row"><label><input type="checkbox" checked={focalOnly}
      onChange={e=>limit(e.target.checked)}/>{t('Focal locations only')}</label></div>}
    {(error||invalid)&&<small role="alert">{invalid?t('Choose distinct new field names.'):error}</small>}
    <div className="xp-row">
      <button className="lisa-main" disabled={invalid||busy} type="submit">{t('OK')}</button>
      <button type="button" disabled={busy} onClick={close}>{t('Close')}</button>
    </div>
  </form>;
}

export function OutputMap({model:m,state,record,outputVersion,owner,epoch,run,selected,onSelect,onPreview,onCancel,mapReady}){
  const t=usePlotText();
  const host=React.useContext(MapHost);
  const linked=m.renderer==='lisa'&&m.type==='significance'&&!m.paired&&!!m.colors&&!!host?.infer;
  const [pending,wait]=useState(false);
  const [dialog,show]=useState(null);
  const opened=dialog?.model===m?dialog.page:null;
  const close=()=>show(null);
  const links={onSelect,onPreview,onCancel};
  const {menu,setMenu,dismiss,openMapMenu,trigger}=useLisaMenu(!!opened||pending,undefined,undefined,t);
  const controls=React.useRef(null);
  const connectivity=useLisaConnectivity();
  const [shape,setShape]=useState(m.shape??'rectangle');
  const [status,setStatus]=useState(m.status??true);
  const appearance=useLisaAppearance(shape,setShape,status,setStatus);
  const [colors,changeColors]=useState(m.colors);
  const [error,warn]=useState('');
  const images=useMatchImages(epoch,warn);
  const id=epoch+'/'+owner;
  const panel={...m,caption:m.title,status,selected,shape,setShape,...links};
  useLayoutEffect(()=>{
    if(m.renderer==='lisa'&&m.paired)return registerLisaMap(id,m.type,panel);
  });
  const viewport=React.useMemo(()=>m.renderer==='rate'?rateShapes(m.geometry):null,[m]);
  const network=useMapGraph({saved:m.mapGraph,run,epoch,activeWeights:state.activeWeights,
    weightNames:state.weightNames,selected,project:viewport?.project});
  const graphKey=JSON.stringify(network.summary);
  useLayoutEffect(()=>{
    if(viewport)record?.([],{mapGraph:network.settings},network.summary);
  },[viewport,network.settings,graphKey]);
  useLayoutEffect(()=>{mapReady?.()},[owner,m]);
  if(m.renderer==='validationReport')return <section className="xp-root" data-validation-window="" style={{height:'100%',overflow:'auto'}}>
    <style>{style+'[data-validation-window] [data-text-log]{height:100%;flex:1;min-height:220px}'}</style>
    <ReportTextArea title={m.title} name="Spatial-Validation" text={m.text} epoch={epoch} height="calc(100% - 50px)"/>
  </section>;
  if(m.renderer==='regressionReport')return <RegressionReport text={m.text} epoch={epoch}/>;
  if(m.renderer==='averagesReport')return <AverageReport model={m} epoch={epoch}/>;
  if(m.renderer==='localParallel')return <section className="xp-root lisa-root" data-linked-parallel="">
    <style>{style+lisaCss}</style>
    <Parallel28 data={m} result={m} probe={m.probe} selected={selected} {...links}/>
  </section>;
  if(m.renderer==='localScatter')return <section className="xp-root lisa-root" data-linked-scatter="">
    <style>{style+lisaCss}</style>
    <Scatter {...m} selected={selected} {...links}/>
  </section>;
  if(m.renderer==='rate'){
    const active=new Set(selected);
    const category=opened==='categories';
    const output={field:category?'CATEGORIES':rateFields[m.method]??rateFields.rate,
      title:t(category?'Save Categories':'Save Rates')+' · '+m.fields[0]+' '+t('over')+' '+m.fields[1],
      label:category?'Category':'Rate'};
    return <WindowFrame heading={m.title} pageLabel={t} count={selected.length} className="atool" pages={{Connectivity:network.page}}
      style={{display:'block',overflow:'auto'}} actions={<>
        <button data-reference-save="values" onClick={()=>show({model:m,page:'values'})}>{t('Save Rates…')}</button>
        <button data-reference-save="categories" onClick={()=>show({model:m,page:'categories'})}>{t('Save Categories…')}</button>
        <hr/>
        <button disabled={!active.size} onClick={()=>onSelect([],'replace')}>{t('Clear Selection')}</button>
        <button onClick={()=>onSelect(m.keys.map((_,i)=>i).filter(i=>!active.has(i)),'replace')}>{t('Invert Selection')}</button>
      </>}>
      <style>{rateStyle+pairStyle64}</style>
      {opened&&<SaveCodes {...{close,output}} save={field=>run({model:'save_reference_rate',
        version:outputVersion??0,category,field})}/>}
      <section className="rate-host" style={{padding:10}} data-side64={m.spatial?undefined:0} data-side124={m.spatial?0:undefined}>
        <div className="rate-pane">
          <Band64 result={m.result} selected={active} onSelect={onSelect} mode={mode} label={rateLabel}/>
          <RateMap {...{network,viewport}} data={m} result={m.result} fields={m.fields} selected={active} {...links}/>
        </div>
      </section>
    </WindowFrame>;
  }
  if(m.renderer==='stat'&&m.style.cartogram)return <>
    <style>{statCss}</style>
    <CartogramOutline {...{state,run}} model={m} Panel={StatPanel} {...{selected,links,epoch,owner}}/>
  </>;
  if(m.renderer==='stat')return <div className="stat-view" data-compact="true">
    <style>{statCss}</style><section>
      <StatPanel {...m} selected={new Set(selected)} links={links} values={m.style.values} compare
        sharedColors={colors?[colors,changeColors]:undefined}/>
    </section>
  </div>;
  if(m.renderer==='neighbor')return <WindowFrame as="section" className="xp-root nm-root" pageLabel={t}
    heading={m.title} count={selected.length} locked={!!images.dialog||!!opened}
    actions={<>
      <button data-match-save-selection="" onClick={()=>show({model:m,page:'selection'})}>{t('Save Selection…')}</button>
      {images.actions}
    </>}>
    {opened==='selection'&&<StudySelection {...{state,run,close}}/>}
    {images.dialog}
    <style>{style+matchCss}</style>
    {error&&<div role="alert">{error}</div>}
    <MatchViewport images={images} geo={m.geo} keys={m.keys} {...{epoch,owner,run,warn,selected,onSelect}}>{viewport=>
      <div className="nm-work"><MatchMap time={state.theme?.time} viewport={viewport} {...m} data={{keys:m.keys}} selected={selected} {...links}/></div>}
    </MatchViewport>
  </WindowFrame>;
  const display=m.colors?{...m,time:state.theme?.time,run,controls,connectivity,appearance,id,epoch,status,setStatus,colors,changeColors,warn}:null;
  if(display)panel.view={...m.view,legends:{...m.view.legends,
    [m.type]:m.view.legends[m.type].map(row=>row.i<0?row:{...row,color:colors[m.type][row.paletteIndex??row.i]})}};
  const title=m.split||m.syncFields||['diffLocal','ebLocal','localBi'].includes(m.result?.kind)||typeof m.sync==='boolean'?m.title:display?lisaTitle(m.type,m.result,m.weightsLabel,t):m.title;
  async function infer(action){
    dismiss();wait(true);warn('');
    try{
      if(!await host.infer(action))warn(t('Check the source analysis window and try again.'));
    }catch(e){warn(e.message)}
    finally{wait(false)}
  }
  const bins=m.split?.recipe.conditionalWindow;
  const time=state.theme?.time;
  const sourceGroup=linked&&typeof m.sync==='boolean'&&groupOf(time,m.result.fields[0]);
  const multiTime=linked&&m.syncFields;
  const secondGroup=linked&&typeof m.syncSecond==='boolean'&&groupOf(time,m.result.fields[1]);
  const timed=bins?['horizontalField','verticalField'].filter(k=>groupOf(time,m.split.recipe[k])):[];
  const apply=conditional=>{close();infer({conditional})};
  const breaks=bins&&<BreakOptions {...{menu:menu??{},setMenu,apply}} recipe={m.split.recipe} axes={m.split.axes}
    profiles={state.theme?.profiles} create={axis=>show({page:'editor',axis,model:m})}/>;
  function submitRandomization(e){
    e.preventDefault();
    const form=new FormData(e.currentTarget);
    infer({permutations:Number(form.get('permutations')),ranges:Number(form.get('ranges')),
      seed:form.has('fixed')?Number(form.get('seed')):Date.now()});
  }
  const back=(label,page='main')=><button data-back="" data-submenu={page}
    onClick={()=>setMenu({...menu,page})}>‹　{t(label)}</button>;
  const submenu=(label,page)=><button data-submenu={page}
    onClick={()=>setMenu({...menu,page})}>{t(label)}</button>;
  function image(action){
    if(display)return controls.current.save(action);
    exportLisaMap(panel,m.type,action,epoch).catch(e=>warn(e.message));
  }
  return <div className="xp-root lisa-root" data-lisa-results="" data-linked-lisa="" data-conditional-lisa={m.split?'':undefined}
    onContextMenu={openMapMenu} onKeyDown={openMapMenu}>
    <style>{style+lisaCss+menuStyle}</style>
    <header className="lisa-bar"><h3 title={title}>{title}</h3>{trigger}</header>
    <LisaMenu anchor={menu} close={dismiss}>
      {(bins||sourceGroup||secondGroup||multiTime)&&menu?.page==='time'?<>
        {back('Time Variable Options')}
        {multiTime&&<FieldTimeOptions time={time} fields={m.result.fields} flags={m.syncFields} update={syncFields=>infer({syncFields})}/>}
        {sourceGroup&&<label><input type="checkbox" data-lisa-sync="" checked={m.sync}
          onChange={e=>infer({sync:e.target.checked})}/>{t('Synchronize with Time Player')} · {sourceGroup.name}</label>}
        {secondGroup&&<label><input type="checkbox" data-lisa-sync-second="" checked={m.syncSecond}
          onChange={e=>infer({syncSecond:e.target.checked})}/>{t('Synchronize with Time Player')} · {secondGroup.name}</label>}
        {timed.map(key=>{
          const recipe=m.split.recipe,flag=key==='horizontalField'?'syncX':'syncY';
          return <label key={key}><input type="checkbox" data-axis-sync={flag} checked={recipe[flag]!==false}
            onChange={e=>{
              const next={...recipe,[flag]:e.target.checked};
              next[key]=lisaPeriods(time,null,null,next)[key];
              apply(next);
            }}/>{t('Synchronize with Time Player')} · {groupOf(time,recipe[key]).name}</label>;
        })}
      </>:bins&&menu?.page==='bins'?breaks:bins&&menu?.page==='view'?<>
        {back('View')}
        <button data-display-precision="" onClick={()=>show({page:'precision',model:m})}>{t('Set Display Precision')}</button>
      </>:linked&&menu?.page==='random'?<>
        {back('Randomization')}
        {[99,199,499,999].map(n=><button key={n} data-repeat={n} aria-pressed={m.result.permutations===n}
          onClick={()=>infer({permutations:n})}>{n}</button>)}
        {submenu('Other (up to 99999)…','custom')}
      </>:linked&&menu?.page==='custom'?<>
        {back('Other permutations','random')}
        <form onSubmit={submitRandomization} data-linked-random="">
          {[['permutations','Permutations',9,99999],['seed','Random seed',0,Number.MAX_SAFE_INTEGER],['ranges','CPU ranges',1,256]].map(
            ([name,label,min,max])=><label key={name}>{t(label)}
              <input required name={name} style={{width:112,marginLeft:'auto'}} type="number" min={min} max={max} defaultValue={m.result[name]}/>
            </label>)}
          <label><input type="checkbox" name="fixed" defaultChecked
            onChange={e=>e.target.form.elements.seed.disabled=!e.target.checked}/>{t('Use specified seed')}</label>
          <button data-stay="" type="submit">{t('Run')}</button>
        </form>
      </>:linked&&menu?.page==='filter'?<>
        {back('Significance Filter')}
        {levels.map(threshold=><button key={threshold} data-threshold={threshold} title={threshold<m.view.floor?t('The cutoff is below the smallest possible pseudo p-value. Increase the permutation count.'):undefined}
          aria-pressed={m.correction==='alpha'&&threshold===m.view.cutoff} onClick={()=>infer({threshold})}>p ≤ {threshold}</button>)}
        <button data-custom-inference="" onClick={()=>show({page:'inference',model:m})}>{t('Custom Inference…')}</button>
      </>:linked&&menu?.page==='scope'?<>
        {back('Select All…')}
        {Object.entries({cores:'Cores',neighbors:'Neighbors of Cores',both:'Cores and Neighbors'}).map(([scope,label])=>
          <button key={scope} data-lisa-scope={scope} onClick={()=>infer({scope})}>{t(label)}</button>)}
      </>:menu?.page==='connectivity'?<>
        {back('Connectivity')}
        <ConnectivityMenu state={connectivity}/>
      </>:menu?.page==='color'?<>
        {back('Color')}
        <MapColors appearance={appearance} edit={()=>controls.current.colors()}/>
      </>:menu?.page==='shape'?<>
        {back('Selection Shape')}
        <ShapeOptions {...{shape,setShape}}/>
      </>:<>
        {breaks}
        {(sourceGroup||secondGroup||multiTime||timed.length>0)&&submenu('Time Variable Options','time')}
        {linked&&<>{submenu('Randomization','random')}{submenu('Significance Filter','filter')}<hr/></>}
        {linked&&m.saveInfo&&<button data-save-linked="" onClick={()=>show({page:'save',model:m})}>{t('Save Results…')}</button>}
        {display&&m.graphSpec&&!m.split&&submenu('Connectivity','connectivity')}
        {linked&&m.variables&&<button data-show-conditional="" onClick={()=>show({page:'conditional',model:m})}>{t('Show As Conditional Map…')}</button>}
        {linked&&submenu('Select All…','scope')}
        {submenu('Selection Shape','shape')}
        {display&&!m.split?submenu('Color','color'):display&&<button onClick={()=>controls.current.colors()}>{t('Color…')}</button>}
        {(m.paired||display)&&<label><input type="checkbox" checked={status} onChange={e=>setStatus(e.target.checked)}/>{t('Show Status Bar')}</label>}
        {(m.paired||display)&&<>
          <hr/>
          {linked&&<button data-linked-selection="" onClick={()=>run({model:'plot_selection'}).catch(e=>warn(e.message))}>{t('Save Selection')}</button>}
          <button data-lisa-copy="" onClick={()=>image('copy')}>{t('Copy Image to Clipboard')}</button>
          <button data-lisa-export="" onClick={()=>image('save')}>{t('Save Image As…')}</button>
        </>}
      </>}
    </LisaMenu>
    {opened==='editor'&&<AxisEditor axis={dialog.axis} split={m.split}
      {...{state,owner,onSelect,run,apply,close}}/>}
    {opened==='precision'&&<Precision {...{apply,close}} recipe={m.split.recipe}/>}
    {opened==='conditional'&&<ConditionalVariables variables={m.variables} field={m.result.fields[0]}
      close={close} apply={conditional=>{close();infer({conditional})}}/>}
    {opened==='save'&&<SaveLinked model={m} host={host} close={close}/>}
    {opened==='inference'&&<InferenceSettings model={m} close={close} apply={action=>{close();infer(action)}}/>}
    <LisaPeriodNotice issue={m.periodIssue} time={time}/>
    {linked&&m.view.cutoff<m.view.floor&&<small className="lisa-warn">{t('The cutoff is below the smallest possible pseudo p-value. Increase the permutation count.')}</small>}
    {pending&&<span role="status">{t('Updating linked maps…')}</span>}
    {error&&<p role="alert">{error}</p>}
    <div className="lisa-work">
      {m.paired?<PairMap type={m.type} panel={panel}/>:<Panel {...panel} display={display}/>}
    </div>
    {status&&(m.paired||display)&&<div className="lisa-summary" role="status">
      <b>{m.view.cores.length} {t('of')} {m.result.inference.tested} {t('significant')}</b>
      <span>p ≤ {Number(m.view.cutoff.toPrecision(6))} · {m.result.permutations} {t('permutations')}</span>
      <span>{selected.length} {t('selected')}</span>
    </div>}
  </div>;
}
