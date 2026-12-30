import type {LegacyRecord} from './types.ts';
// Map toolbar and context menu share this GeoDa §4.5.3 configuration.
import React,{useLayoutEffect,useRef,useState} from 'react';
import {usePlotText} from './locale.tsx';
import {onlineThemes} from './mapCommands.ts';
import {defaultBase} from './baseMenu.ts';
import {createPortal} from 'react-dom';

export type BasemapSettingsProject = LegacyRecord & {
  baseMap: (LegacyRecord & {source: string; transparency: number}) | null;
  layers: BasemapSettingsLayerItem[];
  mapLibreCoverage: boolean;
  coverage: boolean;
  background: boolean;
};

type BasemapSettingsLayerItem = LegacyRecord & {
  active: boolean;
  opacity: number;
};


// Schematic previews keep the picker usable without contacting a tile server.
const previews={
  positron:['#eff0ee','#ccdde4','#ffffff','#d3d8d6'],
  liberty:['#fcf5ea','#9cd4eb','#ffb279','#c5e5c1'],
  bright:['#f8f6ec','#78c9f6','#fff','#a1d189'],
  dark:['#252b34','#111620','#565e68','#273b36']
};
function Preview({id}: { id: string }){
  const [land,water,road,park]=previews[id as keyof typeof previews];
  return <svg aria-hidden="true" viewBox="0 0 90 48">
    <rect width="90" height="48" fill={land}/>
    <path d="M0 5L26 0L41 19L12 35L0 28Z M60 49L80 32L90 36V49Z" fill={park}/>
    <path d="M53 -5Q33 18 52 28T41 55" fill="none" stroke={water} strokeWidth="10"/>
    <g fill="none" stroke={road}>
      <path d="M0 8L46 48M20 0L75 48M75 0L16 48M90 12L51 48M28 0L0 24M54 0L90 29"/>
      <path d="M-1 44L91 4M8 -4L66 50" strokeWidth="3"/>
    </g>
  </svg>;
}

export function BasemapSettings({project,change,close,live=false,local=false}: {
  project: BasemapSettingsProject;
  change: (action: string, value: unknown) => void;
  close: () => void;
  local?: boolean;
  live?: boolean;
}) {
  const t=usePlotText();
  const dialog=useRef<HTMLDialogElement>(null);
  const supported=project.mapLibreCoverage??project.coverage;
  // Independent analysis windows keep their own transparency preset.
  const initial=local?{...defaultBase,source:'earth',transparency:69}:defaultBase;
  const [base,update]=useState(()=>project.baseMap??(supported?{...initial,source:'maplibre'}:initial));
  const [visible,show]=useState(project.background&&project.coverage);
  const patch=(value: LegacyRecord)=>update(previous=>({...previous,...value}));
  const source=visible?base.source:'none';
  const choose=(next: string)=>{
    show(next!=='none');
    if(next!=='none')patch({source:next});
  };
  const active=project.layers.find((l: BasemapSettingsLayerItem)=>l.active);
  const opacity=active!.opacity*(visible?1-base.transparency/100:1);
  useLayoutEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    return ()=>{el.close();};
  },[]);
  function apply(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if(live)return close();
    if(visible)change('basemap',base);
    else change('background',false);
    close();
  }
  return createPortal(<dialog id="base36" aria-labelledby="base36-title" ref={dialog} onCancel={close}>
    <style>{`
      #base36{font:500 13px system-ui;background:white;color:#203b55;box-sizing:border-box;
        width:min(422px,94vw);max-width:none;max-height:92vh;border:1px solid #b5c7d9;
        box-shadow:0 14px 48px #132e4630;border-radius:12px;padding:16px;-webkit-app-region:no-drag}
      #base36::backdrop{background:#1b344b33}
      #base36 form{display:grid;gap:12px}
      #base36 h2{margin:0;font:650 17px system-ui;color:#174475}
      #base36 p{font-size:12px;color:#536c82;margin:0;line-height:1.5}
      #base36 label{display:flex;align-items:center;gap:6px}
      #base36 select,#base36 button{width:auto;height:auto;min-width:0;padding:6px 10px;
        cursor:pointer;border-radius:6px;border:1px solid #b8ceda;color:#205776;background:white;font:inherit}
      #base36 select{flex:1;overflow:hidden}
      #base36 input{margin:0;width:auto;accent-color:#00746f;cursor:pointer}
      #base36 input[type=range]{width:100%}
      #base36 .themes{display:grid;gap:6px;grid-template-columns:repeat(4,1fr)}
      #base36 .themes button{display:grid;gap:3px;font-size:12px;padding:3px;background:white}
      #base36 .themes svg{display:block;width:100%;border-radius:3px}
      #base36 .themes button[aria-pressed=true]{background:#e0f4f2;border-color:#00746f;color:#006860}
      #base36 fieldset{display:grid;gap:9px;margin:0;border:0;background:#f0f6f8;
        border-radius:8px;padding:12px}
      #base36 fieldset:disabled{opacity:.6}
      #base36 .base36-row{display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between}
      #base36 footer{display:flex;gap:8px;justify-content:flex-end}
      #base36 #base36-apply{background:#00746f;color:white;border-color:#00746f;min-width:70px}
      #base36 #base36-reset{order:-1;margin-right:auto}
      [data-appearance=dark] #base36,[data-appearance=dark] #base36 fieldset {color:#e2ecf4;background:#1a2834;border-color:#495d70}
      [data-appearance=dark] #base36 :is(p,h2){color:#d0e1ee}
      [data-appearance=dark] #base36 :is(button,select){color:#e2ecf4;background:#293d4d;border-color:#587082}
      [data-appearance=dark] #base36 .themes button[aria-pressed=true]{background:#154942;color:white;border-color:#59caba}
      #base36 output{font-variant-numeric:tabular-nums;font-weight:650;margin-left:auto}
    `}</style>
    <form onSubmit={apply}>
      <h2 id="base36-title">{t(live?'Transparency Setup Dialog':'Basemap Configuration')}</h2>
      {!live&&<>
      <label>{t('Base Map')}
        <select id="base36-source" value={source} onChange={e=>choose(e.target.value)}>
          <option value="none">{t('No Basemap')}</option>
          <optgroup label={t('Online · MapLibre / OpenFreeMap')}>
            {Object.entries<string>(onlineThemes).map(([key,label])=><option key={key} value={key}>{t(label)}</option>)}
          </optgroup>
          <optgroup label={t('Offline')}>
          <option value="atlas">{t('Natural Earth · Roads and borders')}</option>
          <option value="earth">{t('Natural Earth · World')}</option>
          <option value="maplibre" disabled={!supported}>{t('MapLibre · Western Europe')}</option>
          </optgroup>
        </select>
      </label>
      <div>
        <p style={{marginBottom:5}}>{t('Online themes · OpenFreeMap')}</p>
        <div className="themes">{Object.entries<string>(onlineThemes).map(([id,title])=>
          <button key={id} type="button" aria-pressed={source===id} onClick={()=>choose(id)} data-tile-style={id}>
            <Preview id={id}/>{t(title).split(' · ')[0]}
          </button>)}</div>
      </div>
      </>}
      <fieldset disabled={!visible}>
        {!live&&<div className="base36-row">
          {[['labels','Place names'],['rivers','Rivers'],['monochrome','Monochrome']].map(([key,label])=>
            <label key={key}><input type="checkbox" id={'base36-'+key} checked={base[key as keyof typeof base] as boolean}
              onChange={e=>patch({[key]:e.target.checked})}/>{t(label)}</label>)}
        </div>}
        <label htmlFor="base36-slider">{t(live?'Current Transparency':'Change Map Transparency')}
          <output id="base36-value">{(base.transparency/100).toFixed(2)}</output>
        </label>
        <input type="range" id="base36-slider" min="0" max="100" step="1" value={100-base.transparency}
          aria-valuetext={(base.transparency/100).toFixed(2)} onChange={e=>{
            const transparency=100-Number(e.target.value);
            patch({transparency});
            if(live)change('transparency',transparency);
          }}/>
        <div className="base36-row"><p>1.0 · {t('Transparent')}</p><p>{t('Opaque')} · 0.0</p></div>
      </fieldset>
      {!live&&(Object.hasOwn(onlineThemes,source)?<p>{t('Apply to request tiles for this area from OpenFreeMap. Natural Earth stays available offline.')}</p>:
        <p>{t('Offline vector layers · Natural Earth.')} {source==='atlas'&&t('Regional highways, national borders and cities. Generalized for regional maps.')} {source==='earth'&&t('Generalized coastlines at 1:110 million.')}</p>)}
      {visible&&<p>{t('Active layer opacity after blending')} · {Math.round(opacity*100)}%</p>}
      <footer>
        {!live&&<>
          <button type="button" onClick={close}>{t('Cancel')}</button>
          <button type="button" id="base36-reset" onClick={()=>{update(initial);show(!local)}}>{t('Reset')}</button>
        </>}
        <button type="submit" id="base36-apply">{t(live?'Close':'Apply')}</button>
      </footer>
    </form>
  </dialog>,document.body);
}
