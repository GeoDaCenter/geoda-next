import type {LegacyRecord, SelectSlots} from './types.ts';
import {usePlotText} from './locale.tsx';
import React,{useEffect,useRef,useState} from 'react';

export type NeighborSelectionProject = {
  neighbors?: {fill: number[]; outline: number[]};
  activeWeights: string;
};

type NeighborSelectionResult = {
  isolates: number[];
  ids: string[];
};


// On the map this is an overlay. Only Add Neighbors to Selection in the
// table promotes the neighbors to actual selected observations.
const initial={fill:[47,189,177],outline:[13,73,104]};
const color=(rgb: number[])=>'#'+rgb.map((c: number)=>c.toString(16).padStart(2,'0')).join('');
const read=(hex: string)=>hex.slice(1).match(/../g)!.map((v)=>parseInt(v,16));

export function NeighborControls({project,count,change}: { project: NeighborSelectionProject; count: number; change: (name: string, value: LegacyRecord | null) => void }){
  const {activeWeights:name,neighbors}=project;
  const [draft,setDraft]=useState<Record<string, number[]> | null>(null);
  const box=useRef<HTMLDialogElement>(null);
  const apply=(value: LegacyRecord | null)=>change('neighbors',value);
  const toggle=()=>apply(neighbors?null:initial);
  useEffect(()=>{
    function invoke({detail}: CustomEvent<string>){
      if(detail==='neighbors')toggle();
      if(detail==='neighborColors'&&neighbors)setDraft(neighbors);
    }
    window.addEventListener('geoda-map-options',invoke);
    return ()=>window.removeEventListener('geoda-map-options',invoke);
  });
  useEffect(()=>{if(draft&&!box.current?.open)box.current?.showModal();},[draft]);
  return <>
    <button type="button" id="neighbors32-toggle" aria-pressed={!!neighbors}
      aria-label="Show Selection and Neighbors" title={'Show Selection and Neighbors · '+name}
      data-weights={name} data-count={neighbors?count:undefined} onClick={toggle}
      onContextMenu={e=>{if(neighbors){e.preventDefault();setDraft(neighbors)}}}>
      <svg aria-hidden width="18" height="18" viewBox="0 0 18 18">
        <path d="M4 4L9 10L15 5M9 10L5 15" fill="none" stroke="currentColor"/>
        <g fill={neighbors?color(neighbors.fill):'currentColor'}>
          <circle cx="4" cy="4" r="2.4"/><circle cx="15" cy="5" r="2.4"/><circle cx="5" cy="15" r="2.4"/>
        </g>
        <circle cx="9" cy="10" r="3" fill={neighbors?'#fc681b':'currentColor'}/>
      </svg>
      {neighbors&&(' '+(count||0))}
    </button>
    {draft&&<dialog id="neighbors32-colors" ref={box} onClose={()=>setDraft(null)}
      aria-label="Change neighbor colors" style={{padding:'13px 18px',background:'#fff',color:'#193f59',
        border:'1px solid #a8c0d1',borderRadius:10,boxShadow:'0 10px 38px #112e4840'}}>
      <form onSubmit={e=>{e.preventDefault();apply(draft);box.current?.close()}}
        style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10}}>
        <b style={{gridColumn:'span 2'}}>Connectivity · {name}</b>
        {['fill','outline'].map(k=><label key={k}>
          <input type="color" id={'neighbors32-'+k} value={color(draft[k])}
            style={{width:36,height:26}} onChange={e=>setDraft({...draft,[k]:read(e.target.value)})}/>
          {k==='fill'?'Fill':'Outline'}
        </label>)}
        <button type="button" onClick={()=>box.current?.close()}>Cancel</button>
        <button id="neighbors32-apply">Apply</button>
      </form>
    </dialog>}
  </>;
}

export function Isolates({result,onSelect}: { result: NeighborSelectionResult; onSelect: SelectSlots }){
  const t=usePlotText();
  const isolated=result.isolates;
  if(!isolated?.length)return null;
  const excluded=new Set(isolated);
  const connected=result.ids.flatMap((_: unknown,i: number)=>excluded.has(i)?[]:[i]);
  return <aside className="wm-row" style={{padding:7,borderRadius:6,background:'color-mix(in srgb, #e6a24a 15%, transparent)'}}
    data-isolates={isolated.length}>
    <b>{isolated.length} {t('without neighbors')}</b>
    <button id="weights32-isolates" onClick={()=>onSelect(isolated,'replace')}>{t('Select Isolates')}</button>
    <button id="weights32-connected" disabled={!connected.length}
      onClick={()=>onSelect(connected,'replace')}>{t('Select Connected')} ({connected.length})</button>
    <small>{t('Isolates have no spatial lag. Save the connected selection for spatial analysis.')}</small>
    <small title={isolated.map((i: number)=>result.ids[i]).join(', ')}>
      IDs · {isolated.slice(0,8).map((i: number)=>result.ids[i]).join(', ')}{isolated.length>8?' …':''}
    </small>
  </aside>;
}
