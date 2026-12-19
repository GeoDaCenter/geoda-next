import React, {useLayoutEffect, useRef, useState} from 'react';

const hex=color=>'#'+color.map(v=>v.toString(16).padStart(2,'0')).join('');
const rgb=value=>value.slice(1).match(/../g).map(pair=>parseInt(pair,16));
const format=n=>n.toLocaleString('en-US');

function Appearance({layer,edit}) {
  const [fill,setFill]=useState(layer.appearance?.fill||null);
  const [outline,setOutline]=useState(layer.appearance?.outline||[37,72,106]);
  const [visible,setVisible]=useState(layer.appearance?.visible??layer.polygons);
  const [radius,setRadius]=useState(layer.appearance?.radius??'');
  const invalid=radius!=='' && (!Number.isInteger(+radius) || +radius<1 || +radius>32);
  const [boundary,setBoundary]=useState(layer.appearance?.boundary||false);
  const [opacity,setOpacity]=useState(layer.opacity);
  return <div className="layer-properties">
    <h3>Map appearance</h3>
    <label>
      Change Fill Color
      <input type="color" id="overlay-fill" value={hex(fill||[143,193,190])}
        disabled={boundary} onChange={e=>setFill(rgb(e.target.value))}/>
    </label>
    <label>
      Fill opacity · {Math.round(opacity*100)}%
      <input id="overlay-opacity" type="range" min="0" max="1" step=".01" value={opacity}
        disabled={boundary} onChange={e=>setOpacity(e.target.valueAsNumber)}/>
    </label>
    <>
      <label>
        Change Outline Color
        <input id="overlay-outline" type="color" value={hex(outline)}
          disabled={!visible} onChange={e=>setOutline(rgb(e.target.value))}/>
      </label>
      <label>
        <input id="overlay-visible" type="checkbox" checked={visible} disabled={boundary}
          onChange={e=>setVisible(e.target.checked)}/> Outline Visible
      </label>
      {layer.polygons?<label>
        <input id="overlay-boundary" type="checkbox" checked={boundary}
          onChange={e=>{setBoundary(e.target.checked);if(e.target.checked) setVisible(true);}}/>
        Only Map Boundary
      </label>:<label>
        Change Point Radius
        <input type="number" id="overlay-radius" min="1" step="1" max="32" placeholder="Auto"
          style={{width:'68px'}} value={radius} aria-invalid={invalid} onChange={e=>setRadius(e.target.value)}/> px
        {invalid && <small role="alert">Enter a whole number from 1 to 32, or leave blank for Auto.</small>}
      </label>}
    </>
    <div className="layer-buttons">
      <button type="button" id="overlay-reset" onClick={()=>edit('appearance',{opacity:1,style:null})}>Reset</button>
      <button type="button" id="overlay-apply" disabled={invalid}
        onClick={()=>edit('appearance',{opacity,style:{fill,outline,visible,boundary,...(radius===''?{}:{radius:+radius})}})}>Apply style</button>
    </div>
  </div>;
}

function Association({active,source,layer,link,count,edit}) {
  const side=link?.layers.indexOf(active);
  const [field,setField]=useState(link?.fields[1-side]||layer.fields.find(key=>source.fields.includes(key))||layer.fields[0]);
  const [associated,setAssociated]=useState(link?.fields[side]||(source.fields.includes(field)?field:source.fields[0]));
  const [lines,setLines]=useState(link?.lines??true);
  const [color,setColor]=useState(link?.color||'#ff0000');
  return <div className="layer-properties">
    <h3>Highlight Association</h3>
    <label>Field · {layer.name}
      <select id="associate-field" value={field} onChange={e=>setField(e.target.value)}>
        {layer.fields.map(n=><option key={n}>{n}</option>)}
      </select>
    </label>
    <label>Associated · {source.name}
      <select id="associate-source" value={associated} onChange={e=>setAssociated(e.target.value)}>
        {source.fields.map(n=><option key={n}>{n}</option>)}
      </select>
    </label>
    <label><input type="checkbox" id="associate-lines" checked={lines}
      onChange={e=>setLines(e.target.checked)}/> Show connecting lines</label>
    <label>Change Associate Line Color
      <input type="color" id="associate-color" value={color} onChange={e=>setColor(e.target.value)} disabled={!lines}/>
    </label>
    <div className="layer-buttons">
      <button type="button" id="associate-set" className="layer-primary"
        onClick={()=>edit('associate',{field,associated,lines,color})}>Set Highlight Association</button>
      {link && <button type="button" id="associate-clear" onClick={()=>edit('clear_association')}>Clear Highlight Association</button>}
    </div>
    {link && count && <>
      <small id="associate-summary">{format(count.pairs)} matching pairs · {format(count.related)} related records</small>
      {!!count.unmatched && <>
        <small id="associate-coverage" data-total={count.unmatched} data-selected={count.selectedUnmatched}>
          {format(count.unmatched)} unmatched in {source.name} · {format(count.selectedUnmatched)} selected
        </small>
        <button type="button" id="associate-unmatched" onClick={()=>edit('select_unmatched')}>
          Select Unmatched Records
        </button>
      </>}
      <button type="button" id="associate-select" disabled={!count.related} onClick={()=>edit('select_associated')}>Select Linked Records</button>
    </>}
    <small>Brush the current map, plots or table to highlight related features. Select Linked Records switches to the linked layer and updates its selection.</small>
  </div>;
}

function LayerMenu({menu,layer,source,link,picked,edit,dismiss,confirm}) {
  const ref=useRef(null);
  const current=layer.active;
  useLayoutEffect(()=>{
    const el=ref.current;
    const {width,height}=el.getBoundingClientRect();
    el.style.left=Math.max(5,Math.min(menu.x,window.innerWidth-width-5))+'px';
    el.style.top=Math.max(5,Math.min(menu.y,window.innerHeight-height-5))+'px';
    el.querySelector('button:enabled')?.focus();
    function outside(e){if(!el.contains(e.target))dismiss();}
    document.addEventListener('pointerdown',outside,true);
    return ()=>document.removeEventListener('pointerdown',outside,true);
  },[menu]);
  function move(e) {
    if(e.key==='Escape'){
      e.preventDefault();
      e.stopPropagation();
      dismiss();
      document.querySelector('[data-layer="'+menu.index+'"]')?.focus();
      return;
    }
    if(e.key==='Tab'){dismiss();return;}
    if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
    e.preventDefault();
    const items=Array.from(ref.current.querySelectorAll('button:enabled'));
    const idx=items.indexOf(document.activeElement);
    items[e.key==='Home'?0:e.key==='End'?items.length-1:
      (idx+items.length+(e.key==='ArrowUp'?-1:1))%items.length]?.focus();
  }
  function item(id,text,run,disabled=false){
    return <button type="button" role="menuitem" id={'layer-menu-'+id}
      disabled={disabled} onClick={()=>{dismiss();run();}}>{text}</button>;
  }
  // Style and key edits are reviewed together in the settings panel.
  function focus(id,toggle=false,requires=null) {
    const el=document.getElementById(id);
    if(requires && el.disabled)document.getElementById(requires).click();
    requestAnimationFrame(()=>{
      if(toggle)el.click();
      el.focus();
      el.scrollIntoView({block:'nearest'});
    });
  }
  return <div className="layer-menu" role="menu" aria-label={layer.name} ref={ref} onKeyDown={move}>
    {layer.epsg>0 && <>
      {item('full','Layer Full Extent',()=>edit('fitlayer',null,menu.index),!layer.visible)}
      {item('zoom','Zoom to Selected',()=>edit('fitselection',null,menu.index),!layer.visible||!picked)}
      {!current && source.epsg>0 && <>
        <hr/>
        {item('associate','Set Highlight Association…',()=>focus('associate-field'))}
        {item('clear','Clear Highlight Association',()=>edit('clear_association'),!link)}
        {item('color','Change Associate Line Color…',()=>focus('associate-color',false,'associate-lines'),!link)}
      </>}
      {!current && <>
        <hr/>
        {item('fill','Change Fill Color…',()=>focus('overlay-fill',false,'overlay-boundary'))}
        {item('outline','Change Outline Color…',()=>focus('overlay-outline',false,'overlay-visible'))}
        {item('visible','Outline Visible',()=>focus('overlay-visible',true,'overlay-boundary'))}
        {layer.polygons?item('boundary','Only Map Boundary',()=>focus('overlay-boundary',true))
          :item('radius','Change Point Radius…',()=>focus('overlay-radius'))}
      </>}
      <hr/>
    </>}
    {item('show',layer.visible?'Hide':'Show',()=>edit('visible',!layer.visible,menu.index))}
    {!current && item('activate','Make Current',()=>edit('activate'))}
    {!current && item('remove','Remove…',confirm)}
  </div>;
}

// The active domain is independent of paint order. Only inactive layer
// styles are exposed here. The active layer keeps its own thematic legend.
export function LayerSettings({project,counts,selectionCount,onChange,close}) {
  const [menu,setMenu]=useState(null);
  const dialog=useRef(null);
  const drag=useRef(null);
  const {layers,associations=[]}=project;
  const active=layers.findIndex(l=>l.active), source=layers[active];
  const order=layers.map((_,i)=>i).reverse();
  const other=order.filter(i=>i!==active);
  const [selected,setSelected]=useState(other.find(i=>layers[i].epsg)??other[0]);
  const target=other.includes(selected)?selected:other[0];
  const layer=layers[target];
  const link=associations.find(a=>a.layers.includes(active) && a.layers.includes(target));
  const count=counts?.find(c=>c.target===target);
  const [remove,setRemove]=useState(false);
  const edit=(action,value=null,index=target)=>{
    onChange({action,index,value});
    close();
  };
  useLayoutEffect(()=>{
    const el=dialog.current;
    window.geo?.expandSpatial?.(true);
    el.showModal();
    return ()=>{el.close();window.geo?.expandSpatial?.(false);};
  },[]);
  function context(e,i) {
    e.preventDefault();
    choose(i);
    const box=e.currentTarget.getBoundingClientRect();
    setMenu({index:i,x:e.clientX||box.left+30,y:e.clientY||box.bottom});
  }
  function choose(i) {
    setMenu(null);
    if(i!==active) {setSelected(i);setRemove(false);}
  }
  return <dialog ref={dialog} id="layer-settings-dialog" aria-labelledby="map-settings-title" onCancel={close}>
    <style>{`
      #layer-settings-dialog {font:500 13px system-ui;color:#213e56;border:1px solid #bdcfdc;
        border-radius:12px;box-shadow:0 14px 48px #132e4630;box-sizing:border-box;background:#fff;
        padding:0;width:min(860px,96vw);max-height:95vh;white-space:normal;-webkit-app-region:no-drag}
      #layer-settings-dialog::backdrop {background:#1b344b33}
      #layer-settings-dialog .layer-head {position:sticky;top:0;z-index:1;display:flex;align-items:center;
        justify-content:space-between;padding:12px 16px;background:#f1f6f9;gap:8px;border-bottom:1px solid #d9e4eb}
      #layer-settings-dialog h2,#layer-settings-dialog h3 {margin:0;color:#174475;font-size:16px}
      #layer-settings-dialog h3 {font-size:14px}
      #layer-settings-dialog .layer-grid {display:grid;grid-template-columns:minmax(145px,.85fr) 1fr 1.15fr;gap:14px;padding:16px}
      #layer-settings-dialog .layer-properties {display:flex;flex-flow:column;align-items:stretch;gap:11px;min-width:0}
      #layer-settings-dialog label {display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-start;overflow-wrap:anywhere}
      #layer-settings-dialog select {width:100%;display:block;overflow:hidden;text-overflow:ellipsis}
      #layer-settings-dialog button {min-height:29px;height:auto;white-space:normal;padding:5px 8px}
      #layer-settings-dialog .layer-menu {position:fixed;z-index:5;display:grid;background:white;padding:5px;
        max-height:calc(100vh - 24px);max-width:calc(100vw - 24px);overflow:auto;box-sizing:border-box;
        border-radius:8px;border:1px solid #b5c9d8;box-shadow:0 7px 23px #1b344b33}
      #layer-settings-dialog .layer-menu button {justify-content:flex-start;border:0;cursor:pointer}
      #layer-settings-dialog .layer-menu button:focus {background:#e5f5f1;color:#07504e}
      #layer-settings-dialog .layer-menu hr {height:1px;border:none;background:#d9e4eb;width:100%;margin:3px 0}
      #layer-settings-dialog .layer-primary {background:#086d6c;color:white;border-color:#086d6c}
      #layer-settings-dialog .layer-buttons {display:flex;gap:6px;flex-wrap:wrap}
      #layer-settings-dialog .layer-stack {display:grid;gap:4px;max-height:245px;overflow:auto}
      #layer-settings-dialog .layer-stack button {justify-content:flex-start;cursor:grab;text-align:left;
        overflow-wrap:anywhere;gap:7px}
      #layer-settings-dialog .layer-stack button[aria-pressed=true] {border-color:#19837f;background:#e5f5f1}
      #layer-settings-dialog .layer-stack [data-current=true] {color:#507389;background:#f4f7fb}
      #layer-settings-dialog .layer-stack em {display:inline-block;flex:none;width:18px;height:12px;border:1px solid #8aa4b5;border-radius:2px}
      #layer-settings-dialog input[type=color] {height:23px;width:35px;padding:1px;border:1px solid #adbfca;background:white}
      #layer-settings-dialog input[type=range] {width:100%}
      #layer-settings-dialog small {display:block;line-height:1.5;font-size:12px;color:#486377;overflow-wrap:anywhere}
      @media(max-width:710px){#layer-settings-dialog .layer-grid{grid-template-columns:1fr 1fr}
        #layer-settings-dialog .layer-grid>div:first-child{grid-column:1/-1}
        #layer-settings-dialog .layer-stack{max-height:100px}}
      @media(max-width:480px){#layer-settings-dialog .layer-grid{grid-template-columns:1fr}}
    `}</style>
    <div className="layer-head">
      <h2 id="map-settings-title">Map Layer Settings</h2>
      <small>Current map · {source.name}</small>
      <button type="button" id="layer-settings-close" onClick={close}>Close</button>
    </div>
    <div className="layer-grid">
      <div className="layer-properties">
        <h3>Map order</h3>
        <div className="layer-stack">
          {order.map(i=>{
            const l=layers[i],current=i===active;
            return <button key={i} type="button" draggable data-layer={i} data-current={current} aria-pressed={i===target}
              aria-haspopup="menu" aria-expanded={menu?.index===i}
              onClick={()=>choose(i)} onContextMenu={e=>context(e,i)}
              onKeyDown={e=>{if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')) context(e,i);}}
              onDragStart={e=>{drag.current=i;e.dataTransfer.setData('text/plain',String(i));}}
              onDragEnd={()=>{drag.current=null;}}
              onDragOver={e=>e.preventDefault()}
              onDrop={e=>{
                e.preventDefault();
                if(drag.current!==null && drag.current!==i) edit('move',i,drag.current);
              }}>
              <em style={{background:l.visible?hex(l.appearance?.fill||[108,175,180]):'transparent'}}/>
              {l.name}{current?' (current)':''}
            </button>;
          })}
        </div>
        <small>Drag to reorder. Right-click a layer for options or press Shift + F10.</small>
        {menu && <LayerMenu {...{menu,source,link,edit}} layer={layers[menu.index]}
          picked={menu.index===active?selectionCount:link?count?.related:layer.selected}
          dismiss={()=>setMenu(null)} confirm={()=>{
            setRemove(true);
            requestAnimationFrame(()=>document.getElementById('layer-confirm-remove')?.focus());
          }}/>}
        {layer && <>
          <label>Select layer
            <select id="associate-layer" value={target} onChange={e=>choose(+e.target.value)}>
              {other.map(i=><option key={i} value={i}>{layers[i].name}</option>)}
            </select>
          </label>
          <div className="layer-buttons">
            <button type="button" disabled={target===layers.length-1} onClick={()=>edit('up')}>Move up</button>
            <button type="button" disabled={!target} onClick={()=>edit('down')}>Move down</button>
            <button type="button" onClick={()=>edit('visible',!layer.visible)}>{layer.visible?'Hide':'Show'}</button>
            <button type="button" onClick={()=>edit('activate')}>Make Current</button>
            <button type="button" id="layer-confirm-remove" onClick={()=>remove?edit('remove'):setRemove(true)}>{remove?'Confirm removal':'Remove'}</button>
          </div>
        </>}
      </div>
      {layer?.epsg>0 && <Appearance key={'appearance'+target} {...{layer,edit}}/>}
      {layer?.epsg>0 && source.epsg>0 && <Association key={'links'+target} {...{source,active,layer,link,count,edit}}/>}
    </div>
  </dialog>;
}
