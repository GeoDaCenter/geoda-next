import React, {useRef,useState} from 'react';
import icon1 from '../../assets/icons/32x32/01.png';
import icon2 from '../../assets/icons/32x32/02.png';
import icon3 from '../../assets/icons/32x32/03.png';
import icon4 from '../../assets/icons/32x32/04.png';
import icon41 from '../../assets/icons/32x32/41.png';
import icon5 from '../../assets/icons/32x32/05.png';
import icon9 from '../../assets/icons/32x32/09.png';
import icon10 from '../../assets/icons/32x32/10.png';
import icon11 from '../../assets/icons/32x32/11.png';
import icon12 from '../../assets/icons/32x32/12.png';
import icon13 from '../../assets/icons/32x32/13.png';
import icon14 from '../../assets/icons/32x32/14.png';
import icon15 from '../../assets/icons/32x32/15.png';
import icon16 from '../../assets/icons/32x32/16.png';
import icon17 from '../../assets/icons/32x32/17.png';
import icon18 from '../../assets/icons/32x32/18.png';
import icon19 from '../../assets/icons/32x32/19.png';
import icon20 from '../../assets/icons/32x32/20.png';
import icon38 from '../../assets/icons/32x32/38.png';
import icon21 from '../../assets/icons/32x32/21.png';
import icon22 from '../../assets/icons/32x32/22.png';
import icon23 from '../../assets/icons/32x32/23.png';
import icon25 from '../../assets/icons/32x32/25.png';
import icon26 from '../../assets/icons/32x32/26.png';
import icon27 from '../../assets/icons/32x32/27.png';

// Display order from the original GeoDa main toolbar, kept on both hosts.
// The tests use an independent XRC export and hashes of the actual images.
const icons=[
  ['OPEN','Open',icon1],
  ['CLOSE','Close',icon2],
  ['SAVE','Save',icon3],
  ['TABLE','Table',icon4,true],
  ['tools-menu','Tools',icon41,false,true],
  ['weights22','Weights Manager',icon5],
  ['MAP','Maps and Rates',icon9,true,true],
  ['cartogram','Cartogram',icon10],
  ['movie','Map Movie',icon11],
  ['categories','Category Editor',icon12],
  ['HISTOGRAM','Histogram',icon13,true],
  ['box','Box Plot',icon14],
  ['SCATTER','Scatter Plot',icon15],
  ['matrix','Scatter Plot Matrix',icon16],
  ['bubble','Bubble Chart',icon17],
  ['3d','3D Scatter Plot',icon18],
  ['pcp','Parallel Coordinate Plot',icon19],
  ['conditional','Conditional Plot',icon20,false,true],
  ['clusters','Clusters',icon38,true,true],
  ['moran-menu','Moran Scatter Plot',icon21,true,true],
  ['pair-menu','Spatial Correlogram',icon22,false,true],
  ['lisa-menu','Cluster Maps',icon23,false,true],
  ['time','Time',icon25,true,true],
  ['averages','Averages Chart',icon26],
  ['regression','Regression',icon27,true],
];

function navigate(e) {
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  const root=e.target.closest('[data-classic]');
  const all=Array.from(root.querySelectorAll('button[data-tool]:enabled'));
  const index=all.indexOf(e.target);
  if(index<0)return;
  const offset=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;
  if(offset||e.key==='Home'||e.key==='End'){
    e.preventDefault();
    all[e.key==='Home'?0:e.key==='End'?all.length-1:(index+offset+all.length)%all.length].focus();
  }else if(e.key==='ArrowDown' && e.target.hasAttribute('aria-haspopup')){
    e.preventDefault();
    e.target.click();
  }
}

export function ClassicTools({disabled,web=false,name,run,saved=false,saving=false,popup,children}){
  const [active,focus]=useState('OPEN');
  const close=useRef();
  return <>
    <style>{css}</style>
    <nav role="toolbar" aria-label="GeoDa" data-classic={web?'web':'desktop'} onKeyDown={navigate}>
      {icons.map(([id,title,icon,divider,menu])=>
        <button type="button" id={web?(id==='OPEN'?id:id==='SAVE'?'project-save':'quick-'+id):id}
          key={id} data-tool={id} data-divider={divider||undefined} disabled={disabled||(saving&&id==='SAVE')}
          aria-label={title} title={title} tabIndex={active===id?0:-1}
          aria-haspopup={menu?'menu':undefined} aria-expanded={web&&menu?popup===id:undefined}
          onFocus={()=>focus(id)}
          onClick={e=>id==='CLOSE'?close.current.showModal():run(id,e.currentTarget)}
          onContextMenu={e=>{
            if(!['SAVE','TABLE'].includes(id))return;
            e.preventDefault();
            run(id==='SAVE'?'file-menu':'table-menu',e.currentTarget);
          }}>
          <img width="26" height="26" src={icon} alt="" draggable={false}/>
          {id==='SAVE'&&(saving||saved)&&<span role="status">{saving?'Saving…':'Saved'}</span>}
        </button>)}
      {children}
    </nav>
    <dialog ref={close} className="close-workspace" aria-labelledby="close-workspace-title">
      <form method="dialog">
        <h2 id="close-workspace-title">Close {name||'this workspace'}?</h2>
        <p>Unsaved changes will be lost. {web?'The browser will return to the initial sample.':'All GeoDa windows in this workspace will close.'}</p>
        <div>
          <button value="cancel" data-stay="">Cancel</button>
          <button value="close" onClick={()=>web?window.location.reload():window.close()}>Close workspace</button>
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
[data-classic] > button[data-tool] img {width:26px;height:26px;object-fit:contain}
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
  [data-classic]>button[data-tool] img{width:24px;height:24px}
}
`;
