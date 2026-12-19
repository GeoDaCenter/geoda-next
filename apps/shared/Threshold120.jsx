import React,{useLayoutEffect,useMemo,useRef,useState} from 'react';
import {components120,units120} from './components120.mjs';

export function Threshold120({warning,epsg,onClose,onCreate}){
  const ref=useRef();
  const {edit,summary,minimum}=warning;
  const empty=summary.links===0;
  useLayoutEffect(()=>{
    const dialog=ref.current;
    dialog.showModal();
    dialog.querySelector('#threshold120-no').focus();
    return ()=>dialog.close();
  },[]);
  const format=value=>Number(value).toLocaleString('en-US',{maximumSignificantDigits:10})+' '+units120(edit.params,epsg);
  return <dialog id="threshold120" aria-label="Distance threshold warning" ref={ref}
    onCancel={onClose} data-islands={summary.islands} data-minimum={minimum}
    style={{width:'min(440px,90vw)',color:'#213d58',border:'1px solid #b7cad7',borderRadius:10,padding:20}}>
    <style>{'#threshold120::backdrop{background:#142b4760}'}</style>
    <strong style={{fontSize:16}}>{empty?'No neighbors found':'Some observations have no neighbors'}</strong>
    <p>The threshold of <b>{format(edit.params.threshold)}</b> leaves {summary.islands} of {summary.n} observations without neighbors.</p>
    <p>Use at least <b>{format(minimum)}</b> to give every observation a neighbor.
      {empty?' No weights will be created.':' Create these weights anyway?'}</p>
    <div className="wm-row" style={{justifyContent:'end'}}>
      {!empty&&<button id="threshold120-yes" onClick={onCreate}>Yes</button>}
      <button id="threshold120-no" className="wm-primary" autoFocus onClick={onClose}>{empty?'OK':'No'}</button>
    </div>
  </dialog>;
}

export function Components120({result,selected,onSelect}){
  const {matrix,entry,ids}=result;
  const components=useMemo(()=>components120(matrix.neighbors),[matrix]);
  const [index,choose]=useState(0);
  const active=Math.min(index,components.length-1);
  const slots=components[active];
  const marked=new Set(selected);
  const title=entry.summary.symmetric?'Connected components':'Weakly connected components';
  if(!slots)return null;
  const count=slots.reduce((sum,slot)=>sum+Number(marked.has(slot)),0);
  return <div className="wm-row" data-components120={components.length}
    style={{background:'#edf6fa',borderRadius:6,padding:'5px 8px'}}>
    <b>{title} · {components.length}</b>
    {components.length>1&&<>
      {components.length<=1024?<select id="component120" value={active} aria-label="Connected component"
        onChange={e=>choose(+e.target.value)} style={{maxWidth:'44%'}}>
        {components.map((group,i)=><option key={i} value={i} data-size={group.length}>
          {i+1} · {group.length===1?'Isolate '+ids[group[0]]:group.length+' observations'}
        </option>)}
      </select>:<label>Component<input id="component120-index" type="number" min="1" max={components.length}
        value={active+1} onChange={e=>choose(Math.max(0,Math.min(components.length-1,+e.target.value-1|0)))}/></label>}
      <button id="component120-select" onClick={()=>onSelect(slots,'replace')}>Select component</button>
      <small data-component-count={count}>
        {count} of {slots.length} selected
      </small>
    </>}
  </div>;
}
