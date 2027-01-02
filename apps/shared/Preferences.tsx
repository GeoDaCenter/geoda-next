import {errorMessage} from './errorMessage.ts';
import {languages,setLanguage,useLanguage,usePlotText} from './locale.tsx';
import {showPostgisMetadata,savePostgisMetadata,defaultStop,readWeightStop,saveWeightStop,stoppingCriterion,showSqliteMetadata,saveSqliteMetadata,defaultHttpTimeout,readHttpTimeout,saveHttpTimeout,timeoutSeconds,DataPreferences,readCsvt,saveCsvt,defaultDigits,saveTableDigits,useTableDigits} from './DataPreferences.tsx';
import {defaultDateFormats,parseDateFormats,readDateFormats,saveDateFormats} from './calculator-operations.ts';
import {showSamplePanel,saveSamplePanel} from './connectDefaults.ts';
import {showMergeCsv,saveMergeCsv} from './MergeCsv.tsx';
import {Appearance} from './Appearance.tsx';
import {chooseAppearance} from './displayPreference.ts';
import {mapAlphaProfile,defaultMapAlpha,observeMapAlpha,saveMapAlpha} from './map-palette.ts';
import {PlotTransparency,defaultPlotAlpha,savePlotAlpha,usePlotAlpha} from './PlotTransparency.tsx';
import {SelectionTransparency} from './SelectionTransparency.tsx';
import React,{useEffect,useState,useSyncExternalStore} from 'react';
import {defaultRandomization,readRandomization,saveRandomization,observeRandomization,type RandomizationDraft} from './randomization.ts';

import {defaultIcons,ToolbarAppearance,useToolbarIcons,saveToolbarIcons} from './ToolbarIcons.tsx';

export function Preferences({probe=false,onClose}: { probe?: boolean; onClose: () => void }){
  const [tab,setTab]=useState('System'),[digits,setDigits]=useState<number | null>();
  const plotProfile=usePlotAlpha();
  const [plotAlpha,setPlotAlpha]=useState<number | null>(null);
  const profileAlpha=useSyncExternalStore(observeMapAlpha,mapAlphaProfile);
  const [alpha,setAlpha]=useState<readonly [number,number] | null>(null);
  const [postgres,setPostgres]=useState<boolean>();
  const [metadata,setMetadata]=useState<boolean>();
  const [stop,setStop]=useState<string>();
  const [patterns,setPatterns]=useState<string>();
  const [http,setHttp]=useState<string>();
  const [showSamples,setShowSamples]=useState<boolean>();
  const [mergeCsv,setMergeCsv]=useState<boolean>();
  const [csvt,setCsvt]=useState<boolean>();
  const savedDigits=useTableDigits();
  const language=useLanguage(),t=usePlotText();
  const [languageDraft,pickLanguage]=useState<string | null>(null);
  const appearance=useToolbarIcons();
  const [theme,setTheme]=useState<string | null>(null);
  // A click can arrive before the first passive effect. Keep unsaved choices
  // separate so a profile refresh cannot overwrite that first click.
  const [iconDraft,selectIcons]=useState<string | null>(null);
  const icons=iconDraft??appearance;
  const [draft,update]=useState<RandomizationDraft>(()=>readRandomization());
  const [error,warn]=useState(''),[saved,status]=useState(false);
  function change(next: RandomizationDraft){warn('');status(false);update(next)}
  useEffect(()=>observeRandomization(change),[]);
  function patch<K extends keyof RandomizationDraft>(key: K,v: RandomizationDraft[K]){change({...draft,[key]:v})}
  function submit(close: boolean){
    try{
      const seconds=http===undefined?undefined:timeoutSeconds(http);
      if(seconds===null){setTab('Data');throw Error('Enter a whole number of seconds from 0 to 2147483.')}
      const formats=patterns===undefined?undefined:parseDateFormats(patterns);
      if(formats===null){setTab('Data');throw Error('Enter 1–32 distinct date or time formats separated by commas.')}
      const criterion=stop===undefined?undefined:stoppingCriterion(stop);
      if(criterion===null){setTab('Data');throw Error('Enter a number greater than 0 and less than 1.')}
      const prev=readRandomization();
      const saved=saveRandomization({...draft,seed:draft.fixed?draft.seed:prev.seed,ranges:draft.manual?draft.ranges:defaultRandomization.ranges});
      if(plotAlpha!==null){savePlotAlpha(plotAlpha);setPlotAlpha(null)}
      if(alpha){saveMapAlpha(alpha);setAlpha(null)}
      if(criterion!==undefined){saveWeightStop(criterion);setStop(undefined)}
      if(formats){saveDateFormats(formats);setPatterns(undefined)}
      if(digits!==undefined){saveTableDigits(digits);setDigits(undefined)}
      if(postgres!==undefined){savePostgisMetadata(postgres);setPostgres(undefined)}
      if(metadata!==undefined){saveSqliteMetadata(metadata);setMetadata(undefined)}
      if(seconds!==undefined){saveHttpTimeout(seconds);setHttp(undefined)}
      if(showSamples!==undefined){saveSamplePanel(showSamples);setShowSamples(undefined)}
      if(mergeCsv!==undefined){saveMergeCsv(mergeCsv);setMergeCsv(undefined)}
      if(csvt!==undefined){saveCsvt(csvt);setCsvt(undefined)}
      saveToolbarIcons(icons);
      if(theme)chooseAppearance(theme);
      if(languageDraft)setLanguage(languageDraft);
      pickLanguage(null);
      setTheme(null);
      selectIcons(null);
      update(saved);status(true);
      if(close)onClose();
    }catch(e){warn(errorMessage(e))}
  }
  return <section className="pref128" data-study="preferences" data-probe={probe}>
    <style>{css}</style>
    <form noValidate onSubmit={e=>{e.preventDefault();submit(true)}} onKeyDown={e=>{
      if(e.key==='Escape'){e.stopPropagation();onClose()}
    }}>
      <div className="pref-tabs" data-window-header="" role="tablist" aria-label={t('Preferences')}>
        {['System','Data'].map(name=>
          <button type="button" key={name} role="tab" id={'pref-tab-'+name}
            aria-selected={tab===name} tabIndex={tab===name?0:-1} aria-controls="pref-panel"
            onKeyDown={e=>{
              if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
              e.preventDefault();
              const next=e.key==='Home'?'System':e.key==='End'?'Data':tab==='System'?'Data':'System';
              setTab(next);document.getElementById('pref-tab-'+next)!.focus()!;
            }} onClick={()=>setTab(name)}>{t(name)}</button>)}
      </div>
      <section key={tab} id="pref-panel" role="tabpanel" aria-labelledby={'pref-tab-'+tab}>
      {tab==='System'?<>
      <label className="appearance-choice">
        {t('Language')}
        <select id="pref-language" value={languageDraft??language}
          onChange={e=>{pickLanguage(e.target.value);status(false)}}>
          {Object.entries(languages).map(([id,name])=><option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <Appearance value={theme} change={(v: string)=>{setTheme(v);status(false)}}/>
      <ToolbarAppearance value={icons} change={v=>{selectIcons(v);status(false);warn('')}}/>
      <label>{t('Show Recent and Sample Data in Connect to Data Source')}
        <input type="checkbox" id="pref-show-samples" checked={showSamples??showSamplePanel()}
          onChange={e=>{setShowSamples(e.target.checked);status(false);warn('')}}/>
      </label>
      <label>{t('Show CSV configuration in Merge Data Dialog')}
        <input type="checkbox" id="pref-merge-csv" checked={mergeCsv??showMergeCsv()}
          onChange={e=>{setMergeCsv(e.target.checked);status(false);warn('')}}/>
      </label>
      <SelectionTransparency profile value={alpha??profileAlpha} t={t}
        change={next=>{setAlpha(next);status(false);warn('')}}/>
      <fieldset className="plot-profile">
        <legend>{t('Plot selection transparency')}</legend>
        <PlotTransparency id="pref-plot-alpha" value={plotAlpha??plotProfile} t={t}
          change={next=>{setPlotAlpha(next);status(false);warn('')}}/>
        <small>{t('Unselected observations in 2D plots and cartograms fade during selection.')}</small>
      </fieldset>
      <fieldset>
        <legend>{t('Method')}</legend>
        <label htmlFor="pref-fixed">{t('Use specified seed')}
          <input type="checkbox" id="pref-fixed" checked={draft.fixed} onChange={e=>patch('fixed',e.target.checked)}/>
        </label>
        <label htmlFor="pref-seed">{t('Set seed for randomization')}
          <input id="pref-seed" inputMode="numeric" disabled={!draft.fixed} value={draft.seed}
            onChange={e=>patch('seed',e.target.value)}/>
        </label>
        <div><label htmlFor="pref-manual">{t('Set number of CPU cores manually')}
          <input id="pref-manual" type="checkbox" checked={draft.manual} onChange={e=>patch('manual',e.target.checked)}/>
        </label>
        <input id="pref-ranges" aria-label={t('CPU ranges')} inputMode="numeric" disabled={!draft.manual}
          value={draft.manual?draft.ranges:defaultRandomization.ranges} onChange={e=>patch('ranges',e.target.value)}/>
        </div>
        <small>{t('LISA simulates one random stream per CPU range. The textbook uses 6. This setting does not change hardware usage.')}</small>
      </fieldset>
      <p>{t('Applies to future Moran and LISA runs and pair sampling in this profile. Existing results stay unchanged.')}</p>
      </>:<DataPreferences t={t} showPostgis={postgres??showPostgisMetadata()}
        changePostgis={v=>{setPostgres(v);status(false);warn('')}} stop={stop??String(readWeightStop())}
        changeStop={v=>{setStop(v);status(false);warn('')}} dateFormats={patterns??readDateFormats().join(', ')}
        changeFormats={v=>{setPatterns(v);status(false);warn('')}} showMetadata={metadata??showSqliteMetadata()}
        changeMetadata={v=>{setMetadata(v);status(false);warn('')}} timeout={http??String(readHttpTimeout())}
        changeTimeout={v=>{setHttp(v);status(false);warn('')}} csvt={csvt??readCsvt()}
        changeCsvt={v=>{setCsvt(v);status(false);warn('')}} digits={digits===undefined?savedDigits:digits}
        change={v=>{setDigits(v);status(false);warn('')}}/>}
      </section>
      {error?<p role="alert">{t(error)}</p>:saved&&<p role="status">{t('Preferences saved.')}</p>}
      <footer>
        <button type="button" id="pref-defaults" onClick={()=>{change(defaultRandomization);setAlpha(defaultMapAlpha);setPlotAlpha(defaultPlotAlpha);setStop(String(defaultStop));setPatterns(defaultDateFormats.join(', '));setDigits(defaultDigits);setHttp(String(defaultHttpTimeout));setMetadata(false);setPostgres(false);setCsvt(false);setShowSamples(true);setMergeCsv(true);pickLanguage(null);selectIcons(defaultIcons);setTheme('system')}}>{t('Restore Defaults')}</button>
        <button type="button" onClick={onClose}>{t('Cancel')}</button>
        <button type="button" id="pref-apply" onClick={()=>submit(false)}>{t('Apply')}</button>
        <button type="submit">{t('OK')}</button>
      </footer>
    </form>
  </section>
}
const css=`
.pref128{height:100%;color:#18394a;background:#f6f9fb;font:13px/1.4 system-ui}
.pref128 .appearance-choice{margin-bottom:10px;font-weight:600}
.pref128 .appearance-choice select{font:inherit;padding:5px 12px;min-width:135px;border:1px solid #bdcedb;border-radius:5px}
.pref128 form{display:grid;grid-template-rows:auto minmax(0,1fr) auto;grid-template-columns:minmax(0,1fr);height:100%;padding:14px 16px;max-width:530px;margin:auto}
.pref128 #pref-panel{overflow:auto;margin-inline:-16px;padding:2px 16px}
.pref128 form>p{margin:10px 0 0}
.pref128 .pref-tabs{display:flex;justify-content:center;gap:4px;margin-bottom:12px}
.pref128 .pref-tabs button{min-width:95px}
.pref128 .pref-tabs [aria-selected=true]{background:#146b80;color:white}
.pref128 footer{margin-top:14px;flex-wrap:wrap}
.pref128 fieldset{min-inline-size:0;display:grid;gap:9px;border:1px solid #c6d5df;background:white;border-radius:8px;padding:10px 14px}
.pref128 legend{font-weight:600}
.pref128 label,.pref128 fieldset div,.pref128 footer{display:flex;align-items:center;justify-content:space-between;gap:8px}
.pref128 label{flex:1;min-width:0;overflow-wrap:anywhere}.pref128 legend{max-width:100%}
.pref128 input,.pref128 button{font:inherit;accent-color:#166f83}
.pref128 input:not([type=checkbox],[type=radio]){width:108px;border:1px solid #bacbd7;border-radius:4px;padding:4px 6px;text-align:right}
.pref128 :is(.plot-profile,.profile-transparency){margin:8px 0}
.pref128 :is(.plot-profile,.profile-transparency) label{display:grid;grid-template-columns:minmax(0,1fr) minmax(70px,108px) 4ch;font-variant-numeric:tabular-nums}
.pref128 :is(.plot-profile,.profile-transparency) input[type=range]{width:100%;padding:0}
.pref128 fieldset.toolbar-choices{display:flex;flex-wrap:wrap;padding:5px 8px 9px;margin-bottom:9px;gap:6px}
.pref128 .toolbar-choices label{cursor:pointer;padding:6px;gap:5px;flex-wrap:wrap;border-radius:6px;border:1px solid #d9e3ec}
.pref128 .toolbar-choices label:has(:checked){background:#edf8f7;border-color:#218582;color:#075f64}
.pref128 .toolbar-choices input{width:14px;height:14px;margin:0}
.pref128 .toolbar-choices span{display:flex;gap:3px;margin-left:auto}
.pref128 .toolbar-choices img{width:20px;height:20px}
.pref128 #pref-ranges{width:58px}
.pref128 small,.pref128 p{color:#49687a;font-size:12px}
.pref128 button{cursor:pointer;border:1px solid #adbfcd;border-radius:5px;padding:5px 10px;background:white;color:#1e4156}
.pref128 button:hover{border-color:#146b80}
.pref128 [type=submit]{background:#146b80;color:white}
.pref128 footer button:first-child{margin-right:auto}
.pref128 [role=alert]{color:#a63726}.pref128 [role=status]{color:#066249}
`;
