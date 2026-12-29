import {usePlotText} from './locale.tsx';
import React, {useRef,useState} from 'react';
import {icons,ToolbarIcon,useToolbarIcons} from './ToolbarIcons.tsx';

function navigate(e: React.KeyboardEvent) {
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  const root=(e.target as HTMLElement).closest('[data-classic]');
  if (!root) return;
  const all=Array.from<HTMLElement>(root.querySelectorAll('button[data-tool]:enabled'));
  const index=all.indexOf(e.target as HTMLElement);
  if(index<0)return;
  const offset=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;
  if(offset||e.key==='Home'||e.key==='End'){
    e.preventDefault();
    all[e.key==='Home'?0:e.key==='End'?all.length-1:(index+offset+all.length)%all.length].focus();
  }else if(e.key==='ArrowDown' && (e.target as HTMLElement).hasAttribute('aria-haspopup')){
    e.preventDefault();
    (e.target as HTMLElement).click();
  }
}

export function ClassicTools({disabled,web=false,name,run,empty=false,demo=false,timeReady=false,onCloseProject,saved=false,saving=false,popup,children}: {
  disabled: boolean;
  web?: boolean;
  name?: string;
  run: (name: string, value: EventTarget & HTMLButtonElement) => void;
  empty?: boolean;
  demo?: boolean;
  timeReady?: boolean;
  onCloseProject?: () => void;
  saved?: boolean;
  saving?: boolean;
  popup?: string;
  children?: React.ReactNode;
}){
  const style=useToolbarIcons(),t=usePlotText();
  const [active,focus]=useState('OPEN');
  const close=useRef<HTMLDialogElement>(null);
  const unavailable=(id: string)=>disabled||(saving&&['SAVE','CLOSE'].includes(id))||
    (empty?id!=='OPEN':(!demo&&id==='OPEN')||(!timeReady&&id==='time'));
  const current=unavailable(active)?icons.find(([id])=>!unavailable(id))?.[0]:active;
  return <>
    <style>{css}</style>
    <nav role="toolbar" aria-label="GeoDa" data-icons={style} data-classic={web?'web':'desktop'} onKeyDown={navigate}>
      {icons.map(([id,title,bitmap,divider,menu])=>
        <button type="button" id={web?(id==='OPEN'?id:id==='SAVE'?'project-save':'quick-'+id):id}
          key={id} data-tool={id} data-divider={divider||undefined} disabled={unavailable(id)}
          aria-label={t(title)} title={t(title)} tabIndex={current===id?0:-1}
          aria-haspopup={menu?'menu':undefined} aria-expanded={web&&menu?popup===id:undefined}
          onFocus={()=>focus(id)}
          onClick={e=>id==='CLOSE'?close.current?.showModal():run(id==='time'?'timePlayer':id,e.currentTarget)}
          onContextMenu={e=>{
            if(empty||!['SAVE','TABLE'].includes(id))return;
            e.preventDefault();
            run(id==='SAVE'?'file-menu':'table-menu',e.currentTarget);
          }}>
          <ToolbarIcon id={id} bitmap={bitmap} style={style}/>
          {id==='SAVE'&&(saving||saved)&&<span role="status">{t(saving?'Saving…':'Saved')}</span>}
        </button>)}
      {children}
    </nav>
    <dialog ref={close} className="close-workspace" aria-labelledby="close-workspace-title">
      <form method="dialog">
        <h2 id="close-workspace-title">{t('Close {project}?').replace('{project}',()=>name||t('this workspace'))}</h2>
        <p>{t('Unsaved changes will be lost. All maps, tables and analyses in this project will close.')}</p>
        <div>
          <button value="cancel" autoFocus data-stay="">{t('Cancel')}</button>
          <button value="close" disabled={disabled||saving} onClick={onCloseProject}>{t('Close Project')}</button>
        </div>
      </form>
    </dialog>
  </>;
}

const css=`
[data-classic] {
  display:flex;align-items:center;gap:1px;min-width:0;overflow-x:auto;
  scrollbar-width:thin;scroll-padding:6px;-webkit-app-region:no-drag;
}
[data-classic] > button[data-tool] {
  display:grid;position:relative;place-items:center;box-sizing:border-box;
  flex-shrink:0;width:36px;height:40px;cursor:pointer;color:#173d58;
  border:1px solid transparent;border-radius:6px;background:transparent;padding:3px;
}
[data-classic] > button[data-tool] :is(img,svg) {width:26px;height:26px;object-fit:contain;pointer-events:none;display:block}
[data-classic] > button[data-tool][aria-haspopup] {padding-right:8px;width:39px}
[data-classic] > button[data-tool][aria-haspopup]::after {
  content:"";position:absolute;right:3px;bottom:6px;top:auto;border:3.5px solid transparent;border-top-color:#315875
}
[data-classic] > button[data-divider]{margin-inline-start:9px}
[data-classic] > button[data-divider]::before {
  content:"";position:absolute;left:-6px;height:26px;border-left:1px solid #d4dfe6
}
[data-classic] > button[data-tool]:enabled:hover,[data-classic] > button[data-tool][aria-expanded=true]{
  background:#e9f4fa;border-color:#c6deed
}
[data-classic] > button[data-tool]:enabled:active{background:#d6eaf4}
[data-classic] > button:focus-visible{outline:2px solid #006e72;outline-offset:-2px}
[data-classic] [role=status]{position:absolute;bottom:0;background:#006e72;color:white;padding:2px;font:600 10px system-ui;border-radius:4px}
.close-workspace {padding:15px 18px;color:#16364a;max-width:min(430px,85vw);border-radius:12px;border:1px solid #b6cbd6;
  box-shadow:0 10px 50px #102b4733;-webkit-app-region:no-drag}
.close-workspace::backdrop{background:#112d4447}
.close-workspace h2{font:650 16px system-ui;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.close-workspace p{margin:6px 0 12px;font:13px/1.4 system-ui}
.close-workspace form div{display:flex;justify-content:flex-end;gap:8px}
.close-workspace form button{display:inline-block;cursor:pointer;width:auto;border:1px solid #bed0da;border-radius:6px;padding:6px 13px;color:#20445b;background:white}
.close-workspace form button[value=close]{background:#8d3025;color:white;border-color:transparent}
@media(max-width:1250px){
  [data-classic]>button[data-tool]{width:32px}
  [data-classic]>button[data-tool][aria-haspopup]{width:36px}
  [data-classic]>button[data-tool] :is(img,svg){width:24px;height:24px}
}
`;
