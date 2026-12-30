import {errorMessage} from './errorMessage.ts';
import type {StudyData, LegacyRecord, RunModel} from './types.ts';
import React,{useRef,useState} from 'react';

// The active layer and matrix names are managed by the same Weights Manager
// as a .gal import. Use the current iteration and all unprojected MDS axes.
import {DistanceWeights} from './DistanceWeights.tsx';
import {kernelOptions} from './kernel-weights.ts';
import {embeddingRequest} from './embeddingWeights.ts';
import {usePlotText} from './locale.tsx';

export type EmbeddingWeightsData = StudyData & {
  fields: string[];
};

type EmbeddingWeightsSaved = {
  name: string;
  links: number;
  islands: number;
};

type EmbeddingWeightsEntryItem = {
  name: string;
  summary: {links: number; islands: number};
};

type EmbeddingWeightsResult = {
  gal: number;
  links: number;
  islands: number;
};

export function EmbeddingWeights({children,run,keys,points,third,iteration,pause,openWeights,data}: {
  children: React.ReactNode;
  run?: RunModel;
  keys: string[];
  points?: number[][];
  third?: number[];
  iteration?: number;
  pause?: () => void;
  openWeights?: React.Ref<() => void>;
  data?: EmbeddingWeightsData;
}){
  const t=usePlotText();
  const modal=useRef<HTMLDialogElement>(null);
  const [k,neighbors]=useState<number | string>(Math.min(6,keys.length-1));
  const [graph,choose]=useState('band');
  const [methods,setMethods]=useState<Record<string,import('./DistanceWeights.tsx').DistanceWeightsParams>>(()=>({
    band:{method:'band'},knn:{method:'knn',k:Math.min(4,keys.length-1)},kernel:kernelOptions(keys.length)
  }));
  const [inverseByMethod,saveInverse]=useState<Record<string, { inverse: boolean; power: number }>>({});
  const settings=methods[graph as keyof typeof methods];
  const {inverse=false,power=1}=inverseByMethod[graph]??{};
  const changeInverse=(patch: LegacyRecord)=>saveInverse({...inverseByMethod,[graph]:{inverse,power,...patch}});
  const configure=(next: LegacyRecord)=>setMethods({...methods,[graph]:next});
  const [idField,identify]=useState('__geoda_id');
  const [editing,edit]=useState(false);
  const [ties,priority]=useState('first');
  const [custom,rename]=useState<string | null>(null);
  const [busy,working]=useState(false);
  const [error,warn]=useState('');
  const [saved,report]=useState<EmbeddingWeightsSaved | null>(null);
  const source=iteration==null?'MDS':'t-SNE '+iteration;
  const dims=third?3:2;
  const distance=!!settings;
  const kernel=graph==='kernel';
  const name=custom??source+(kernel?' '+settings.kernel:graph==='knn'?' K'+settings.k+' distance':graph==='band'?' band':
    ' K'+k+(graph==='intersection'?' intersection':''));
  const snapshot=React.useMemo(()=>({keys,points:third?points!.map((p: number[],i: number)=>[...p,third[i]]):points!}),[keys,points,third]);
  const valid=distance?(settings.method==='band'?(settings.threshold??0)>=0:
    Number.isInteger(settings.k)&&settings.k!>=1&&settings.k!<keys.length)&&
    (kernel||!inverse||Number.isInteger(power)&&power>=1&&power<=10):
    Number.isInteger(+k)&&+k>=1&&+k<=32&&+k<keys.length;
  function open(){
    pause?.();
    warn('');
    edit(true);
    modal.current?.showModal();
    modal.current!.querySelector<HTMLElement>('[aria-pressed=true]')?.focus({preventScroll:true});
  }
  React.useImperativeHandle(openWeights,()=>open);
  async function create(){
    working(true);
    warn('');
    try{
      if(distance){
        const request=embeddingRequest({...snapshot,source},{...settings,kind:graph,idField,name,
          ...(!kernel&&inverse?{power}:{})});
        await run!({model:'weights_edit',edit:{action:'create',...request}});
        const {entries}=await run!({model:'weights22',options:{action:'catalog'}}) as {entries:EmbeddingWeightsEntryItem[]};
        const entry=entries.find((e: EmbeddingWeightsEntryItem)=>e.name===name.trim());
        report({name:name.trim(),...entry!.summary});
      }else{
        const result=await run!({model:'cluster_tool',method:'embedding_weights',x:[],
          options:{...snapshot,neighbors:Number(k),graph:graph==='binary'?'knn':graph,ties}}) as EmbeddingWeightsResult;
        await run!({model:'weights_edit',edit:{action:'create',kind:'gal',id:'__geoda_id',
          name:name.trim(),params:{text:result.gal}}});
        report({name:name.trim(),links:result.links,islands:result.islands});
      }
      rename(null);
      modal.current?.close();
    }catch(e){warn(errorMessage(e))}
    finally{working(false)}
  }
  return <>
    <div onContextMenu={openWeights?undefined:e=>{e.preventDefault();e.stopPropagation();open()}}>{children}</div>
    <div className="abar">
      <button data-embedding-create="" type="button" onClick={open}>{t('Create Weights')}…</button>
      {saved&&<span role="status" data-embedding-saved={saved.name} data-links={saved.links} data-islands={saved.islands}>
        {t('Weights Manager')} · {saved.name} · {saved.links} {t('links')} · {saved.islands} {t('isolates')}
      </span>}
    </div>
    <dialog ref={modal} onClose={e=>{if(!e.currentTarget.open)edit(false)}} data-embedding-modal="" aria-label={t('Create Weights')} onCancel={e=>{if(busy)e.preventDefault()}}
      style={{border:'1px solid #b8cbd8',borderRadius:10,color:'inherit',width:445,maxWidth:'94%',maxHeight:'90vh',overflow:'auto',boxShadow:'0 10px 35px #112d4840'}}>
      <h2>{t('Create Weights')}</h2>
      <p>{source} · {keys.length} {t('observations')} · {dims} {t('dimensions')}</p>
      <p>{t('Euclidean distance uses the original coordinates before rotation and display scaling.')}</p>
      <style>{`
        .atool [data-embedding-modal] fieldset{display:grid;grid-template-columns:minmax(0,1fr);gap:10px}
        .atool [data-embedding-modal] label{width:100%;max-width:none;min-width:0;margin:0;display:flex;align-items:center;gap:8px;text-align:left}
        .atool [data-embedding-modal] :is(select,input){margin:0;min-width:0;flex:1}
        .atool [data-embedding-modal] :is(input[type=radio],input[type=checkbox]){flex:none;width:16px;height:16px;min-height:16px;accent-color:#08776e}
        .atool [data-embedding-modal] input[type=range]{flex:none;width:100%}
        .atool [data-embedding-modal] .abar{margin:0;gap:12px}
        .atool [data-embedding-modal] .abar label{width:auto}
        .atool [data-embedding-modal] label :is(input,select){max-width:100%}
        .atool [data-embedding-modal] .abar:last-child{justify-content:flex-end}
        .atool [data-embedding-modal] .method-row{display:flex;gap:4px;flex-wrap:wrap}
        .atool [data-embedding-modal] .method-row button{font-size:12px;flex:auto}
        .atool [data-embedding-modal] button[aria-pressed=true]{background:#d4efeb;color:#115b56;border-color:#329891}
      `}</style>
      <fieldset disabled={busy}>
        <div className="method-row" role="group" aria-label={t('Distance Weight')}>
          {Object.entries({band:'Distance Band',knn:'K-Nearest Neighbors',kernel:'Kernel'}).map(([key,label])=>
            <button type="button" key={key} data-embedding-method={key}
              aria-pressed={graph===key||key==='knn'&&!distance} onClick={()=>{choose(key);warn('')}}>{t(label)}</button>)}
        </div>
        {(graph==='knn'||!distance)&&<label>{t('Weight type')}
          <select data-embedding-graph="" value={graph} onChange={e=>{choose(e.target.value);warn('')}}>
            <option value="knn">{t('Distance values')}</option>
            <option value="binary">{t('Binary KNN')}</option>
            <option value="intersection">{t('Intersection with geographic KNN (arc)')}</option>
          </select>
        </label>}
        {distance?<><label>{t('Select ID Variable')}
          <select data-embedding-id="" value={idField} onChange={e=>identify(e.target.value)}>
            <option value="__geoda_id">{t('Record key')}</option>
            {(data?.fields??Object.keys(data?.columns??{})).map((f: string)=><option key={f}>{f}</option>)}
          </select>
        </label>
        {editing&&<DistanceWeights data={{keys}} embedding={snapshot} run={run!} params={settings}
          onChange={next=>configure(next.method==='band'?{...next,k:undefined}:{...next,threshold:undefined})}/>}
        {!kernel&&<div className="abar">
          <label><input type="checkbox" data-embedding-inverse="" checked={inverse} onChange={e=>changeInverse({inverse:e.target.checked})}/>{t('Use inverse distance')}</label>
          <label>{t('Power')}<input type="number" min="1" max="10" style={{width:64,flex:'none'}} value={power} disabled={!inverse}
            onChange={e=>changeInverse({power:+e.target.value})}/></label>
        </div>}</>:<>
        <label>{t('Number of neighbors')}
          <input type="number" data-embedding-k="" value={k} min={1} max={Math.min(32,keys.length-1)}
            onChange={e=>neighbors(e.target.value)}/>
        </label>
        <label>{t('Equal attribute distances')}
          <select value={ties} onChange={e=>priority(e.target.value)}>
            <option value="first">{t('Earlier row first')}</option><option value="last">{t('Later row first')}</option>
          </select>
        </label>
        </>}
        <label>{t('Weights name')}<input data-embedding-name="" value={name} onChange={e=>rename(e.target.value)}/></label>
        {error&&<p role="alert" style={{color:'#a63321'}}>{error}</p>}
        <div className="abar">
          <button type="button" data-embedding-confirm="" disabled={!name.trim()||!valid}
            onClick={create}>{t(busy?'Creating…':'Create')}</button>
          <button type="button" onClick={()=>modal.current?.close()}>{t('Cancel')}</button>
        </div>
      </fieldset>
    </dialog>
  </>;
}
