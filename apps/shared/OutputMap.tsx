import type {LisaMapsTime} from './LisaMaps.tsx';
import type {StudyGeometry} from './types.ts';
import type {NeighborMatchResult} from './NeighborMatch.tsx';
import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord, StudyData, SelectSlots, RunModel, RecordView} from './types.ts';
import React,{useLayoutEffect,useState} from 'react';
import {RateMap,rateShapes,mode,style as rateStyle} from './AnalysisTool.tsx';
import {rateFields} from './rateCalculations.ts';
import {rateLabel} from './RateMaps.tsx';
import {RateReferenceBand,rateReferenceStyle} from './RateReference.tsx';
import {RegressionReport} from './RegressionReport.tsx';
import {AverageReport} from './AverageReport.tsx';
import {StudySelection} from './ConnectivitySave.tsx';
import {WindowFrame} from './WindowFrame.tsx';
import {style} from './Explore.tsx';
import {CartogramOutline} from './CartogramView.tsx';
import {Panel as StatPanel,SaveCodes,css as statCss} from './StatisticalMap.tsx';
import {useMatchImages,MatchViewport,MatchMap,MatchParallelCoordinates,css as matchCss} from './NeighborMatch.tsx';
import {MapColors,useLisaAppearance} from './LisaAppearance.tsx';
import {useMapGraph,ConnectivityMenu,useLisaConnectivity} from './LisaConnectivity.tsx';
import {usePlotText} from './locale.tsx';
import {LisaPeriodNotice,FieldTimeOptions,ConditionalVariables,Scatter,Panel,PairMap,css as lisaCss} from './LisaMaps.tsx';
import {type ImagePanel,registerLisaMap,exportLisaMap,lisaTitle,getisSaveTitle} from './lisa-image.ts';
import {ReportTextArea} from './TextReport.tsx';
import {MapHost} from './MapWindow.tsx';
import {groupOf,lisaPeriods} from './periods.ts';
import {AxisEditor,BreakOptions,Precision} from './LisaBreaks.tsx';
import {levels} from './local-inference.ts';
import {LisaMenu,menuStyle,useLisaMenu,ShapeOptions} from './LisaOptions.tsx';

import {LisaSaveFields,validateLisaFields} from './LisaSaveFields.tsx';
import {InferenceSettings} from './InferenceSettings.tsx';

type LisaOutput = {
  renderer: 'lisa';
  keys: string[];
  result: React.ComponentProps<typeof Panel>['result'];
  geo: React.ComponentProps<typeof Panel>['geo'];
  view: React.ComponentProps<typeof Panel>['view'] & {
    cores: number[];
    cutoff: number;
    floor: number;
    neighborless: number;
  };
  saveInfo: {
    choices: React.ComponentProps<typeof LisaSaveFields>['save'];
    title: string;
    join: boolean;
    columns: string[];
  };
  variables: React.ComponentProps<typeof ConditionalVariables>['variables'];
  split: React.ComponentProps<typeof AxisEditor>['split'] & {
    recipe: React.ComponentProps<typeof Precision>['recipe'] & {conditionalWindow?: boolean};
    axes: React.ComponentProps<typeof BreakOptions>['axes'];
  };
  type: string;
  paired: boolean;
  weightsLabel?: string;
  graphSpec: import('./LisaConnectivity.tsx').LisaConnectivityDisplay['graphSpec'];
  periodIssue: React.ComponentProps<typeof LisaPeriodNotice>['issue'];
  syncFields: boolean[];
  sync: boolean;
  syncSecond: boolean;
  correction: React.ComponentProps<typeof InferenceSettings>['correction'];
  colors?: {cluster: string[]; significance: string[]};
};
type StatOutput = {renderer: 'stat'} & React.ComponentProps<typeof CartogramOutline>['model'];
type MapOutput = LegacyRecord & {
  keys: string[];
  title: string;
  shape?: string;
  status?: boolean;
  mapGraph?: LegacyRecord;
} & (
    | LisaOutput
    | StatOutput
    | {renderer: 'validationReport'; text: string}
    | {renderer: 'regressionReport'; text: string}
    | ({renderer: 'averagesReport'} & React.ComponentProps<typeof AverageReport>['model'])
    | ({renderer: 'localParallel'; probe: boolean; columns: StudyData['columns']} & NeighborMatchResult)
    | {renderer: 'localScatter'; probe: boolean; result: React.ComponentProps<typeof Scatter>['result']}
    | {
        renderer: 'rate';
        result: React.ComponentProps<typeof RateMap>['result'] &
          React.ComponentProps<typeof RateReferenceBand>['result'];
        method: string;
        fields: string[];
        spatial: boolean;
        geometry: StudyGeometry[];
      }
    | ({renderer: 'neighbor'} & Pick<
        React.ComponentProps<typeof MatchMap>,
        'geo' | 'network' | 'result'
      >)
  );
export type OutputMapModel = MapOutput;


type OutputMapHost = LegacyRecord & {
  infer: (options: LegacyRecord) => Promise<unknown>;
};

type OutputMapState = import('./Study.tsx').StudyState;

type OutputMapDialog = LegacyRecord & {
  page: string;
  model: OutputMapModel;
  axis?: string;
};

type OutputMapControls = LegacyRecord & {
  save: (field: string) => void;
  colors: () => void;
};

type OutputMapPanel = LegacyRecord & {
  view?: LegacyRecord;
};

type OutputMapRow = LegacyRecord & {
  i: number;
  paletteIndex?: number;
};


function SaveLinked({model,host,close}: { model:LisaOutput; host: OutputMapHost; close: () => void }){
  const t=usePlotText();
  const {title,choices,join,columns}=model.saveInfo;
  const heading=['getis','getisStar'].includes(model.result.kind)?getisSaveTitle(model.result,t):t(title);
  const [save,rename]=useState(choices);
  const [focalOnly,limit]=useState(false);
  const [busy,wait]=useState(false),[error,warn]=useState('');
  const validation=validateLisaFields(save,columns);
  const invalid=!validation.valid;
  async function submit(e: React.SubmitEvent<HTMLFormElement>){
    e.preventDefault();
    if(invalid||busy)return;
    wait(true);
    try{
      if(await host.infer({save:save.map(({field,enabled}: { field: string; enabled: boolean })=>({field,enabled})),focalOnly}))close();
      else warn(t('Check the source analysis window and try again.'));
    }catch(e){warn(errorMessage(e))}
    finally{wait(false)}
  }
  return <form className="lisa-popup lisa-save" role="dialog" aria-label={heading} data-linked-save=""
    style={{position:'absolute',inset:0,height:'fit-content',margin:'auto',width:'min(392px,96%)'}}
    onSubmit={submit} onContextMenu={e=>e.stopPropagation()}
    onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape'&&!busy)close()}}>
    <div className="xp-row"><h3>{heading}</h3></div>
    <LisaSaveFields {...{save,rename,t,validation}} rows={model.keys.length}/>
    {join&&<div className="xp-row"><label><input type="checkbox" checked={focalOnly}
      onChange={e=>limit(e.target.checked)}/>{t('Focal locations only')}</label></div>}
    {error&&!invalid&&<small role="alert">{error}</small>}
    <div className="xp-row">
      <button className="lisa-main" disabled={invalid||busy} type="submit">{t('OK')}</button>
      <button type="button" disabled={busy} onClick={close}>{t('Close')}</button>
    </div>
  </form>;
}

export function OutputMap({model:m,state,record,outputVersion,owner,epoch,run,selected,onSelect,onPreview,onCancel,mapReady}: {
  model: OutputMapModel;
  state: OutputMapState;
  record: RecordView;
  outputVersion: number;
  owner: number;
  epoch: number|string;
  run: RunModel;
  selected: number[];
  onSelect: SelectSlots;
  onPreview: SelectSlots;
  onCancel: () => void;
  mapReady: () => void;
}){
  const t=usePlotText();
  const host=React.useContext(MapHost) as OutputMapHost;
  const linked=m.renderer==='lisa'&&m.type==='significance'&&!m.paired&&!!m.colors&&!!host?.infer;
  const [pending,wait]=useState(false);
  const [dialog,show]=useState<OutputMapDialog | null>(null);
  const opened=dialog?.model===m?dialog.page:null;
  const close=()=>show(null);
  const links={onSelect,onPreview,onCancel};
  const {menu,setMenu,dismiss,openMapMenu,trigger}=useLisaMenu(!!opened||pending,undefined,undefined,t);
  const controls=React.useRef<OutputMapControls>(null);
  const connectivity=useLisaConnectivity();
  const [shape,setShape]=useState(m.shape??'rectangle');
  const [status,setStatus]=useState(m.status??true);
  const appearance=useLisaAppearance(shape,setShape,status,setStatus);
  const [colors,changeColors]=useState(()=>m.renderer==='lisa'?m.colors:undefined);
  const [statColors,changeStatColors]=useState<Record<number,string>>(()=>m.renderer==='stat'?m.colors:{});
  const [error,warn]=useState('');
  const images=useMatchImages(epoch,warn);
  const id=epoch+'/'+owner;
  const panel: OutputMapPanel={...m,caption:m.title,status,selected,shape,setShape,...links};
  useLayoutEffect(()=>{
    if(m.renderer==='lisa'&&m.paired)return registerLisaMap(id,m.type,panel as ImagePanel);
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
    <MatchParallelCoordinates data={m} result={m} probe={m.probe} selected={selected} {...links}/>
  </section>;
  if(m.renderer==='localScatter')return <section className="xp-root lisa-root" data-linked-scatter="">
    <style>{style+lisaCss}</style>
    <Scatter {...m} selected={selected} {...links}/>
  </section>;
  if(m.renderer==='rate'){
    const active=new Set(selected);
    const category=opened==='categories';
    const output={field:category?'CATEGORIES':rateFields[m.method as keyof typeof rateFields]??rateFields.rate,
      title:t(category?'Save Categories':'Save Rates')+' · '+m.fields[0]+' '+t('over')+' '+m.fields[1],
      label:category?'Category':'Rate'};
    return <WindowFrame heading={m.title} pageLabel={t} count={selected.length} className="atool" pages={{Connectivity:network.page}}
      style={{display:'block',overflow:'auto'}} actions={<>
        <button data-reference-save="values" onClick={()=>show({model:m,page:'values'})}>{t('Save Rates…')}</button>
        <button data-reference-save="categories" onClick={()=>show({model:m,page:'categories'})}>{t('Save Categories…')}</button>
        <hr/>
        <button disabled={!active.size} onClick={()=>onSelect([],'replace')}>{t('Clear Selection')}</button>
        <button onClick={()=>onSelect(m.keys.map((_: unknown,i: number)=>i).filter((i: number)=>!active.has(i)),'replace')}>{t('Invert Selection')}</button>
      </>}>
      <style>{rateStyle+rateReferenceStyle}</style>
      {opened&&<SaveCodes {...{close,output}} save={(field: string)=>run({model:'save_reference_rate',
        version:outputVersion??0,category,field})}/>}
      <section className="rate-host" style={{padding:10}} data-side64={m.spatial?undefined:0} data-side124={m.spatial?0:undefined}>
        <div className="rate-pane">
          <RateReferenceBand result={m.result} selected={active} onSelect={onSelect} mode={mode} label={rateLabel}/>
          <RateMap {...{network,viewport}} data={m} result={m.result} fields={m.fields} selected={active} {...links}/>
        </div>
      </section>
    </WindowFrame>;
  }
  if(m.renderer==='stat'&&m.style.cartogram)return <>
    <style>{statCss}</style>
    <CartogramOutline {...{state:state as React.ComponentProps<typeof CartogramOutline>["state"],run,record}} model={m} Panel={StatPanel} {...{selected,links,epoch,owner}}/>
  </>;
  if(m.renderer==='stat')return <div className="stat-view" data-compact="true">
    <style>{statCss}</style><section>
      <StatPanel {...m} selected={new Set(selected)} links={links} values={m.style.values} compare
        sharedColors={statColors?[statColors,changeStatColors]:undefined}/>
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
  const display=colors?{...m,time:state.theme?.time,run,controls,connectivity,appearance,id,epoch,status,setStatus,colors,changeColors,warn}:null;
  if(display)panel.view={...m.view,legends:{...m.view.legends,
    [m.type]:m.view.legends[m.type].map((row: OutputMapRow)=>row.i<0?row:{...row,color:colors![m.type as keyof NonNullable<typeof colors>][row.paletteIndex??row.i]})}};
  const title=m.split||m.syncFields||['diffLocal','ebLocal','localBi'].includes(m.result?.kind)||typeof m.sync==='boolean'?m.title:display?lisaTitle(m.type,m.result,m.weightsLabel,t):m.title;
  async function infer(action: LegacyRecord){
    dismiss();wait(true);warn('');
    try{
      if(!await host!.infer(action))warn(t('Check the source analysis window and try again.'));
    }catch(e){warn(errorMessage(e))}
    finally{wait(false)}
  }
  const bins=m.split?.recipe.conditionalWindow;
  const time=state.theme?.time;
  const sourceGroup=linked&&typeof m.sync==='boolean'&&groupOf(time,m.result.fields[0]);
  const multiTime=linked&&m.syncFields;
  const secondGroup=linked&&typeof m.syncSecond==='boolean'&&groupOf(time,m.result.fields[1]);
  const timed=bins?['horizontalField','verticalField'].filter(k=>groupOf(time,m.split.recipe[k])):[];
  const apply=(conditional: LegacyRecord)=>{close();infer({conditional})};
  const breaks=bins&&<BreakOptions {...{menu:menu??{},setMenu:value=>setMenu({...menu!,...value}),apply}} recipe={m.split.recipe} axes={m.split.axes}
    profiles={state.theme?.profiles} create={axis=>show({page:'editor',axis,model:m})}/>;
  function submitRandomization(e: React.SubmitEvent<HTMLFormElement>){
    e.preventDefault();
    const form=new FormData(e.currentTarget);
    infer({permutations:Number(form.get('permutations')),ranges:Number(form.get('ranges')),
      seed:form.has('fixed')?Number(form.get('seed')):Date.now()});
  }
  const back=(label: string,page='main')=><button data-back="" data-submenu={page}
    onClick={()=>setMenu({...menu,page})}>‹　{t(label)}</button>;
  const submenu=(label: string,page: string)=><button data-submenu={page}
    onClick={()=>setMenu({...menu,page})}>{t(label)}</button>;
  function image(action: string){
    if(display)return controls.current!.save(action);
    if(m.renderer!=='lisa')return;
    exportLisaMap(panel as ImagePanel,m.type,action,epoch).catch(e=>warn(e.message));
  }
  return <div className="xp-root lisa-root" data-lisa-results="" data-linked-lisa="" data-conditional-lisa={m.split?'':undefined}
    onContextMenu={openMapMenu} onKeyDown={openMapMenu}>
    <style>{style+lisaCss+menuStyle}</style>
    <header className="lisa-bar" data-window-header=""><h3 title={title}>{title}</h3>{trigger}</header>
    <LisaMenu anchor={menu} close={dismiss}>
      {(bins||sourceGroup||secondGroup||multiTime)&&menu?.page==='time'?<>
        {back('Time Variable Options')}
        {multiTime&&<FieldTimeOptions time={time as LisaMapsTime} fields={m.result.fields} flags={m.syncFields} update={syncFields=>infer({syncFields})}/>}
        {sourceGroup&&<label><input type="checkbox" data-lisa-sync="" checked={m.sync}
          onChange={e=>infer({sync:e.target.checked})}/>{t('Synchronize with Time Player')} · {sourceGroup.name}</label>}
        {secondGroup&&<label><input type="checkbox" data-lisa-sync-second="" checked={m.syncSecond}
          onChange={e=>infer({syncSecond:e.target.checked})}/>{t('Synchronize with Time Player')} · {secondGroup.name}</label>}
        {timed.map(key=>{
          const recipe=m.split.recipe,flag=key==='horizontalField'?'syncX':'syncY';
          return <label key={key}><input type="checkbox" data-axis-sync={flag} checked={recipe[flag]!==false}
            onChange={e=>{
              const next={...recipe,[flag]:e.target.checked};
              next[key]=(lisaPeriods(time,null,null,next) as LegacyRecord)[key];
              apply(next);
            }}/>{t('Synchronize with Time Player')} · {groupOf(time,recipe[key])?.name}</label>;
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
          {([['permutations','Permutations',9,99999],['seed','Random seed',0,Number.MAX_SAFE_INTEGER],['ranges','CPU ranges',1,256]] as const).map(
            ([name,label,min,max])=><label key={name}>{t(label)}
              <input required name={name} style={{width:112,marginLeft:'auto'}} type="number" min={min} max={max} defaultValue={m.result[name]}/>
            </label>)}
          <label><input type="checkbox" name="fixed" defaultChecked
            onChange={e=>(e.target.form!.elements.namedItem("seed") as HTMLInputElement).disabled=!e.target.checked}/>{t('Use specified seed')}</label>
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
        <MapColors appearance={appearance} edit={()=>controls.current!.colors()}/>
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
        {display&&!m.split?submenu('Color','color'):display&&<button onClick={()=>controls.current!.colors()}>{t('Color…')}</button>}
        {(m.paired||display)&&<label><input type="checkbox" checked={status} onChange={e=>setStatus(e.target.checked)}/>{t('Show Status Bar')}</label>}
        {(m.paired||display)&&<>
          <hr/>
          {linked&&<button data-linked-selection="" onClick={()=>run({model:'plot_selection'}).catch(e=>warn(e.message))}>{t('Save Selection')}</button>}
          <button data-lisa-copy="" onClick={()=>image('copy')}>{t('Copy Image to Clipboard')}</button>
          <button data-lisa-export="" onClick={()=>image('save')}>{t('Save Image As…')}</button>
        </>}
      </>}
    </LisaMenu>
    {opened==='editor'&&<AxisEditor axis={dialog!.axis!} split={m.split}
      {...{state:state as React.ComponentProps<typeof AxisEditor>["state"],owner,onSelect,run,apply,close}}/>}
    {opened==='precision'&&<Precision {...{apply,close}} recipe={m.split.recipe}/>}
    {opened==='conditional'&&<ConditionalVariables variables={m.variables} field={m.result.fields[0]}
      close={close} apply={(conditional: LegacyRecord)=>{close();infer({conditional})}}/>}
    {opened==='save'&&host&&<SaveLinked model={m} host={host} close={close}/>}
    {opened==='inference'&&<InferenceSettings linked t={t} result={m.result} correction={m.correction} close={close} apply={action=>{close();infer(action)}}/>}
    <LisaPeriodNotice issue={m.periodIssue} time={time as LisaMapsTime}/>
    {linked&&m.view.cutoff<m.view.floor&&<small className="lisa-warn">{t('The cutoff is below the smallest possible pseudo p-value. Increase the permutation count.')}</small>}
    {pending&&<span role="status">{t('Updating linked maps…')}</span>}
    {error&&<p role="alert">{error}</p>}
    <div className="lisa-work">
      {m.paired?<PairMap type={m.type} panel={panel as React.ComponentProps<typeof PairMap>['panel']}/>:<Panel {...panel as React.ComponentProps<typeof Panel>} display={display as React.ComponentProps<typeof Panel>["display"]}/>}
    </div>
    {status&&(m.paired||display)&&<div className="lisa-summary" role="status">
      {m.result.inference.tested?<b>{m.view.cores.length} {t('of')} {m.result.inference.tested} {t('significant')}</b>:
        <b>{t('No neighboring pairs')}</b>}
      {m.view.neighborless>0&&<span data-lisa-neighborless={m.view.neighborless}>{m.view.neighborless} {t('without neighbors')}</span>}
      <span>p ≤ {Number(m.view.cutoff.toPrecision(6))} · {m.result.permutations} {t('permutations')}</span>
      <span>{selected.length} {t('selected')}</span>
    </div>}
  </div>;
}
