// Map toolbar and context menu share this GeoDa §4.5.3 configuration.
import React,{useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';

export function BaseMap36({project,change,close}) {
  const dialog=useRef(null);
  const supported=project.mapLibreCoverage??project.coverage;
  const [base,update]=useState(()=>project.baseMap??{
    source:supported?'maplibre':'earth',labels:true,rivers:true,monochrome:false,transparency:69
  });
  const [visible,show]=useState(project.background&&project.coverage);
  const patch=value=>update(previous=>({...previous,...value}));
  const source=visible?base.source:'none';
  const active=project.layers.find(l=>l.active);
  const opacity=active.opacity*(visible?1-base.transparency/100:1);
  useLayoutEffect(()=>{
    const el=dialog.current;
    window.geo?.expandSpatial?.(true);
    el.showModal();
    return ()=>{el.close();window.geo?.expandSpatial?.(false)};
  },[]);
  function apply(e) {
    e.preventDefault();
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
      #base36 fieldset{display:grid;gap:9px;margin:0;border:0;background:#f0f6f8;
        border-radius:8px;padding:12px}
      #base36 fieldset:disabled{opacity:.6}
      #base36 .base36-row{display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between}
      #base36 footer{display:flex;gap:8px;justify-content:flex-end}
      #base36 #base36-apply{background:#00746f;color:white;border-color:#00746f;min-width:70px}
      #base36 output{font-variant-numeric:tabular-nums;font-weight:650;margin-left:auto}
    `}</style>
    <form onSubmit={apply}>
      <h2 id="base36-title">Basemap Configuration</h2>
      <label>Base Map
        <select id="base36-source" value={source} onChange={e=>{
          const next=e.target.value;show(next!=='none');
          if(next!=='none')patch({source:next});
        }}>
          <option value="none">No Basemap</option>
          <option value="earth">Natural Earth · World</option>
          <option value="maplibre" disabled={!supported}>MapLibre · Western Europe</option>
        </select>
      </label>
      <fieldset disabled={!visible}>
        <div className="base36-row">
          {[['labels','Place names'],['rivers','Rivers'],['monochrome','Monochrome']].map(([key,label])=>
            <label key={key}><input type="checkbox" id={'base36-'+key} checked={base[key]}
              onChange={e=>patch({[key]:e.target.checked})}/>{label}</label>)}
        </div>
        <label htmlFor="base36-slider">Change Map Transparency
          <output id="base36-value">{(base.transparency/100).toFixed(2)}</output>
        </label>
        <input type="range" id="base36-slider" min="0" max="100" step="1" value={base.transparency}
          aria-valuetext={(base.transparency/100).toFixed(2)} onChange={e=>patch({transparency:+e.target.value})}/>
        <div className="base36-row"><p>Opaque</p><p>Transparent</p></div>
      </fieldset>
      <p>Offline vector layers · Natural Earth. {source==='earth'&&'Generalized coastlines at 1:110 million.'}
        {visible&&<> Active layer opacity after blending is {Math.round(opacity*100)}%.</>}</p>
      <footer>
        <button type="button" onClick={close}>Cancel</button>
        <button type="submit" id="base36-apply">Apply</button>
      </footer>
    </form>
  </dialog>,document.body);
}
