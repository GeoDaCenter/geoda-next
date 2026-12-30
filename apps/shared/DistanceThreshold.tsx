import type {SelectSlots} from './types.ts';
import React,{useLayoutEffect,useMemo,useRef,useState} from 'react';
import {usePlotText} from './locale.tsx';
import {connectedComponents,distanceUnits} from './weights-components.ts';

type DistanceThresholdWarning = {
  summary: {links: number; islands: number; n: number};
  edit: {params: Parameters<typeof distanceUnits>[0] & {threshold: number}};
  minimum: number;
};

type DistanceThresholdResult = import('./WeightsManager.tsx').WeightsManagerResult;


export function DistanceThreshold({warning,epsg,onClose,onCreate}: {
  warning: DistanceThresholdWarning;
  epsg: number;
  onClose: () => void;
  onCreate: () => void;
}){
  const t=usePlotText(),ref=useRef<HTMLDialogElement>(null);
  const {edit,summary,minimum}=warning;
  const empty=summary.links===0;
  useLayoutEffect(()=>{
    const dialog=ref.current!;
    dialog.showModal();
    dialog.querySelector<HTMLElement>('#threshold120-no')!.focus()!;
    return ()=>dialog.close();
  },[]);
  const format=(value: number)=>Number(value).toLocaleString('en-US',{maximumSignificantDigits:10})+' '+t(distanceUnits(edit.params,epsg));
  return <dialog id="threshold120" aria-label={t('Distance threshold warning')} ref={ref}
    onCancel={onClose} data-islands={summary.islands} data-minimum={minimum}
    style={{width:'min(440px,90vw)',color:'#213d58',border:'1px solid #b7cad7',borderRadius:10,padding:20}}>
    <style>{'#threshold120::backdrop{background:#142b4760}'}</style>
    <strong style={{fontSize:16}}>{t(empty?'No neighbors found':'Some observations have no neighbors')}</strong>
    <p>{t('Threshold')} <b>{format(edit.params.threshold)}</b> · {summary.islands} / {summary.n} {t('without neighbors')}</p>
    <p>{t('Minimum distance for every observation to have a neighbor')} <b>{format(minimum)}</b></p>
    <p>{t(empty?'No weights will be created.':'Create these weights anyway?')}</p>
    <div className="wm-row" style={{justifyContent:'end'}}>
      {!empty&&<button id="threshold120-yes" onClick={onCreate}>{t('Yes')}</button>}
      <button id="threshold120-no" className="wm-primary" autoFocus onClick={onClose}>{t(empty?'OK':'No')}</button>
    </div>
  </dialog>;
}

export function WeightsComponents({result,selected,onSelect}: { result: DistanceThresholdResult; selected: number[]; onSelect: SelectSlots }){
  const t=usePlotText();
  const {matrix,entry,ids}=result;
  const components=useMemo(()=>connectedComponents(matrix.neighbors),[matrix]);
  const [index,choose]=useState(0);
  const active=Math.min(index,components.length-1);
  const slots=components[active];
  const marked=new Set(selected);
  const title=entry.summary.symmetric?'Connected components':'Weakly connected components';
  if(!slots)return null;
  const count=slots.reduce((sum: number,slot: number)=>sum+Number(marked.has(slot)),0);
  return <div className="wm-row" data-components120={components.length}
    style={{background:'#edf6fa',borderRadius:6,padding:'5px 8px'}}>
    <b>{t(title)} · {components.length}</b>
    {components.length>1&&<>
      {components.length<=1024?<select id="component120" value={active} aria-label={t('Connected component')}
        onChange={e=>choose(+e.target.value)} style={{maxWidth:'44%'}}>
        {components.map((group,i)=><option key={i} value={i} data-size={group.length}>
          {i+1} · {group.length===1?t('Isolate')+' '+ids[group[0]]:group.length+' '+t('observations')}
        </option>)}
      </select>:<label>{t('Component')}<input id="component120-index" type="number" min="1" max={components.length}
        value={active+1} onChange={e=>choose(Math.max(0,Math.min(components.length-1,+e.target.value-1|0)))}/></label>}
      <button id="component120-select" onClick={()=>onSelect(slots,'replace')}>{t('Select component')}</button>
      <small data-component-count={count}>
        {count} / {slots.length} {t('selected')}
      </small>
    </>}
  </div>;
}
