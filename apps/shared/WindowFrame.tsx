import type {MapMenuEvent} from './LisaOptions.tsx';
import type {LegacyRecord, SelectSlots} from './types.ts';
import React,{useEffect,useState} from 'react';
import {useWindowMenu,WindowMenu,menuStyle} from './LisaOptions.tsx';

type WindowFrameFloating = {
  drag: LegacyRecord;
  minimize: () => void;
  close: () => void;
};


// Floating Web results reuse the study bar for dragging and window controls.
export const FloatingControls=React.createContext<WindowFrameFloating | null>(null);
const css=`
.study-frame{position:relative;min-width:0}
.study-frame>.study-tools{display:contents;color:#173f60;text-align:left;font:13px/1.35 system-ui,sans-serif}
.study-frame>.study-tools *{box-sizing:border-box}
.study-frame>.study-tools>.lisa-bar{grid-column:1/-1;min-width:0;flex-wrap:nowrap;min-height:40px;gap:6px;padding:6px 10px 6px 13px}
.study-frame>.study-tools>.lisa-bar h3{color:#173f60;min-width:0;flex:1;font-weight:650}
.study-frame>.study-tools>.lisa-bar small{color:#526e83;white-space:nowrap}
.study-frame>.study-tools>.lisa-bar label{display:flex;align-items:center;gap:5px;font-size:12px;white-space:nowrap}
.study-frame>.study-tools>.lisa-bar :is(button,select){max-width:154px;min-height:27px;cursor:pointer;white-space:nowrap;background:#fff;border:1px solid #bdcfdd;border-radius:5px;color:#173f60;font:500 12px system-ui;padding:4px 8px}
.study-frame>.study-tools>.lisa-bar button:is(:hover,[aria-expanded=true]){background:#eaf6f3;border-color:#61a59f;color:#075951}
.study-frame>.study-tools>.lisa-actions{font:13px/1.4 system-ui;min-width:0;color:#173f60}
.study-frame>.study-tools>.lisa-actions button{cursor:pointer;background:white;color:#173f60}
.study-frame>.study-tools>.lisa-actions button[aria-pressed=true]{background:#edf8f6;color:#08675c}
.study-frame>.study-tools>.lisa-actions label{flex-wrap:wrap;min-width:0}
.study-frame>.study-tools>.lisa-actions :is(select,input:not([type=checkbox],[type=radio],[type=color])){font:12px system-ui;min-width:0;max-width:100%;border:1px solid #b6cddd;border-radius:5px;background:white;padding:4px;color:#17405f}
.study-frame>.study-tools>.lisa-actions input:is([type=radio],[type=checkbox]){width:auto;accent-color:#00756e}
.study-frame>.study-tools>.lisa-actions label input:not([type=checkbox],[type=radio]){margin-left:auto;max-width:98px}
.study-frame>.study-tools>.lisa-actions .xp-row{display:grid;gap:3px;min-width:0;padding:4px 0;border:0;background:white}
.study-frame>.study-tools>.lisa-actions :is(fieldset,details){min-width:0;margin:0;padding:4px;border:0}
.study-frame>.study-tools>.lisa-actions summary{cursor:pointer;padding:5px 6px}
.study-frame>.study-tools>.lisa-actions legend{padding:3px 7px;font-weight:600;color:#35637d}
.study-frame>.study-tools>.lisa-actions output{display:block;padding:6px 9px;font-size:12px}
.study-frame .study-tools [hidden]{display:none!important}
.study-frame[data-folded]{grid-template-rows:auto minmax(0,1fr)}
.study-frame[data-folded=true]{grid-template-columns:minmax(0,1fr)!important}
.study-frame[data-folded=true]>form{display:none}
.study-frame[data-folded]>.study-tools~article>.top21:first-child{display:none}
.gdn-models:has(.study-frame[data-folded])>header{display:none}
.study-frame[data-folded]>.study-tools~article{min-width:0}
.study-frame>.study-tools .study-close{font-size:16px;padding:1px 7px}
.floating[data-minimized=false]:has(.study-tools>.lisa-bar[data-draggable])>.handle{display:none}
.floating .study-frame>.study-tools>.lisa-bar[data-draggable]{position:sticky;top:0;z-index:3;cursor:move;touch-action:none;user-select:none;background:#f4f8fb;gap:5px;padding:5px 7px 5px 13px}
.floating .study-frame>.study-tools>.lisa-bar[data-draggable] h3{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.floating .study-frame>.study-tools>.lisa-bar[data-draggable] .study-close{border:none;background:transparent;padding:1px 5px;min-width:23px;font-size:17px}
.floating .study-frame>.study-tools>.lisa-bar[data-draggable] .study-close:hover{background:#d9e5ea}
.floating .wm22.study-frame{padding-top:0}
.floating .wm22.study-frame>.study-tools>.lisa-bar[data-draggable]{margin-inline:-12px}
`;

// Keep controls mounted in the owning window. Changing a menu page must
// not reset a picker draft, change the brush owner or re-run an analysis.
export function WindowFrame({as:Tag='div',className='',heading,active=true,locked=false,shortcuts,
  actions,pages={},pageLabel=(name: string)=>name,count,onClose,optionId,optionProps,onContextMenu,onKeyDown,children,...attrs}: {
  as?: React.ElementType;
  className?: string;
  heading?: string;
  active?: boolean;
  locked?: boolean;
  shortcuts?: React.ReactNode;
  actions: React.ReactNode;
  pages?: Record<string,React.ReactNode>;
  pageLabel?: (label: string) => string;
  count?: number | null;
  onClose?: () => void;
  optionId?: string;
  optionProps?: LegacyRecord;
  onContextMenu?: (value: React.MouseEvent) => void;
  onKeyDown?: (value: React.KeyboardEvent) => void;
  children?: React.ReactNode;
  [prop: string]: unknown;
}){
  const {menu,setMenu,dismiss,trigger,openMapMenu}=useWindowMenu(!active||locked,optionId,optionProps,pageLabel);
  const floating=React.useContext(FloatingControls);
  const page=menu?.page;
  useEffect(()=>{if(locked||!active)setMenu(null)},[active,locked]);
  function handle(e: MapMenuEvent){
    if(!active||locked||!(e.target instanceof Element)||e.target.closest('form,[role=dialog],dialog,.study-tools .lisa-actions,[contenteditable=true]'))return;
    openMapMenu(e);
  }
  return <Tag {...attrs} className={className+' study-frame'}
    onContextMenu={(e: React.MouseEvent)=>{onContextMenu?.(e);if(!e.isPropagationStopped())handle(e)}}
    onKeyDown={(e: React.KeyboardEvent)=>{onKeyDown?.(e);if(!e.isPropagationStopped())handle(e)}}>
    <style>{menuStyle+css}</style>
    {active&&<div className="study-tools">
      <div className="lisa-bar" data-result-bar="" data-draggable={floating?true:undefined} {...floating?.drag}>
        <h3 title={typeof heading==='string'?heading:undefined}>{heading}</h3>
        {count!=null&&<small className="study-count">{count} {pageLabel('selected')}</small>}
        {shortcuts}{trigger}
        {floating&&<button type="button" className="study-close" title={pageLabel('Minimize')} aria-label={pageLabel('Minimize')} onClick={floating.minimize}>−</button>}
        {(onClose||floating)&&<button type="button" title={pageLabel('Close window')} aria-label={pageLabel('Close window')} className="study-close" onClick={onClose??floating?.close}>×</button>}
      </div>
      <WindowMenu anchor={menu} close={dismiss}>
        {page&&page!=='main'&&<><button data-back="" data-submenu="main" onClick={()=>setMenu({...menu,page:'main'})}>‹　{pageLabel(page)}</button><hr/></>}
        <div hidden={page!=='main'}>
          {actions}
          {Object.entries(pages).map(([name,content])=>content&&<button key={name} data-submenu={name}
            onClick={()=>setMenu({...menu,page:name})}>{pageLabel(name)}</button>)}
        </div>
        {Object.entries(pages).map(([name,content])=>content&&<div key={name} hidden={page!==name}>{content}</div>)}
      </WindowMenu>
    </div>}
    {children}
  </Tag>;
}

// Settings and the report keep their original parent grid. A fresh result
// gets the full width, while a failed run leaves its form accessible.
export function AnalysisFrame({keepSettings=false,result,busy,error,settingsLabel='Parameters',rows,selected,onSelect,actions,shortcuts,...props}: {
  keepSettings?: boolean;
  result: LegacyRecord | null;
  busy: boolean;
  error: string;
  settingsLabel?: string;
  rows: number;
  selected: number[];
  onSelect: SelectSlots;
  actions?: React.ReactNode | ((expand:()=>void)=>React.ReactNode);
  shortcuts?: React.ReactNode;
  pageLabel?: (label: string) => string;
  [prop: string]: unknown;
}){
  const t=props.pageLabel??((s: string)=>s);
  const [expanded,setExpanded]=useState(false);
  const [status,showStatus]=useState(true);
  const fitted=!!result;
  useEffect(()=>{setExpanded(keepSettings&&fitted)},[keepSettings,fitted,keepSettings?null:result]);
  const editing=expanded||!!error;
  const toggle=()=>setExpanded(!editing);
  return <WindowFrame {...props} active={!!result} locked={busy} count={status?selected.length:null}
    data-folded={result?!editing:undefined}
    shortcuts={<>{shortcuts}<button aria-expanded={editing} data-parameters="" onClick={toggle}>
      {editing?t('Hide')+' '+t(settingsLabel):t(settingsLabel)+'…'}</button></>}
    actions={<>
      <button onClick={toggle}>{editing?t('Hide')+' '+t(settingsLabel):t('Change')+' '+t(settingsLabel)+'…'}</button>
      {typeof actions==='function'?actions(()=>setExpanded(true)):actions}
      <hr/>
      <button disabled={!selected.length} onClick={()=>onSelect([],'replace')}>{t('Clear Selection')}</button>
      <button onClick={()=>{
        const picked=new Set(selected);
        onSelect(Array.from({length:rows},(_,i)=>i).filter(i=>!picked.has(i)),'replace');
      }}>{t('Invert Selection')}</button>
      <label><input type="checkbox" checked={status} onChange={e=>showStatus(e.target.checked)}/>{t('Show Selection Count')}</label>
    </>}/>;
}
