import React,{useRef,useState} from 'react';

// The active layer and matrix names are managed by the same Weights Manager
// as a .gal import. Use the current iteration and all unprojected MDS axes.
import {Distance22} from './Distance22.jsx';
import {kernelOptions} from './kernel22.mjs';
import {embeddingRequest} from './embeddingWeights.mjs';
import {usePlotText} from './locale.jsx';
export function EmbeddingWeights({children,run,keys,points,third,iteration,pause,openWeights,data}){
  const t=usePlotText();
  const modal=useRef();
  const [k,neighbors]=useState(Math.min(6,keys.length-1));
  const [graph,choose]=useState('band');
  const [settings,configure]=useState({method:'band'});
  const [power,setPower]=useState(1);
  const [inverse,toggle]=useState(false);
  const [idField,identify]=useState('__geoda_id');
  const [editing,edit]=useState(false);
  const [ties,priority]=useState('first');
  const [custom,rename]=useState(null);
  const [busy,working]=useState(false);
  const [error,warn]=useState('');
  const [saved,report]=useState(null);
  const source=iteration==null?'MDS':'t-SNE '+iteration;
  const dims=third?3:2;
  const distance=graph==='band'||graph==='kernel';
  const kernel=graph==='kernel';
  const name=custom??source+(distance?kernel?' '+settings.kernel:' band':' K'+k+(graph==='intersection'?' intersection':''));
  const snapshot=React.useMemo(()=>({keys,points:third?points.map((p,i)=>[...p,third[i]]):points}),[keys,points,third]);
  const valid=distance?(settings.method==='band'?(settings.threshold??0)>=0:
    Number.isInteger(settings.k)&&settings.k>=1&&settings.k<keys.length)&&
    (kernel||!inverse||Number.isInteger(power)&&power>=1&&power<=10):
    Number.isInteger(+k)&&k>=1&&k<=32&&k<keys.length;
  function open(){
    pause?.();
    warn('');
    edit(true);
    modal.current.showModal();
  }
  React.useImperativeHandle(openWeights,()=>open);
  async function create(){
    working(true);
    warn('');
    try{
      if(distance){
        const request=embeddingRequest({...snapshot,source},{...settings,kind:graph,idField,name,
          ...(!kernel&&inverse?{power}:{})});
        await run({model:'weights_edit',edit:{action:'create',...request}});
        const {entries}=await run({model:'weights22',options:{action:'catalog'}});
        const entry=entries.find(e=>e.name===name.trim());
        report({name:name.trim(),...entry.summary});
      }else{
        const result=await run({model:'cluster_tool',method:'embedding_weights',x:[],
          options:{...snapshot,neighbors:Number(k),graph,ties}});
        await run({model:'weights_edit',edit:{action:'create',kind:'gal',id:'__geoda_id',
          name:name.trim(),params:{text:result.gal}}});
        report({name:name.trim(),links:result.links,islands:result.islands});
      }
      rename(null);
      modal.current?.close();
    }catch(e){warn(e.message)}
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
    <dialog ref={modal} onClose={()=>edit(false)} data-embedding-modal="" aria-label={t('Create Weights')} onCancel={e=>{if(busy)e.preventDefault()}}
      style={{border:'1px solid #b8cbd8',borderRadius:10,color:'inherit',width:445,maxWidth:'94%',maxHeight:'90vh',overflow:'auto',boxShadow:'0 10px 35px #112d4840'}}>
      <h2>{t('Create Weights')}</h2>
      <p>{source} · {keys.length} {t('observations')} · {dims} {t('dimensions')}</p>
      <p>{t('Euclidean distance uses the original coordinates before rotation and display scaling.')}</p>
      <fieldset disabled={busy}>
        <label>{t('Distance Weight')}
          <select data-embedding-graph="" value={graph} onChange={e=>{
            const next=e.target.value;
            choose(next);warn('');
            configure(next==='kernel'?kernelOptions(keys.length):{method:'band'});
          }}>
            <option value="band">{t('Distance Band')}</option>
            <option value="knn">{t('K-Nearest Neighbors')}</option>
            <option value="kernel">{t('Kernel')}</option>
            <option value="intersection">{t('Intersection with geographic KNN (arc)')}</option>
          </select>
        </label>
        {distance?<><label>{t('Select ID Variable')}
          <select data-embedding-id="" value={idField} onChange={e=>identify(e.target.value)}>
            <option value="__geoda_id">{t('Record key')}</option>
            {(data?.fields??Object.keys(data?.columns??{})).map(f=><option key={f}>{f}</option>)}
          </select>
        </label>
        {editing&&<Distance22 data={{keys}} embedding={snapshot} run={run} params={settings}
          onChange={next=>configure(next.method==='band'?{...next,k:undefined}:{...next,threshold:undefined})}/>}
        {!kernel&&<div className="abar">
          <label><input type="checkbox" data-embedding-inverse="" checked={inverse} onChange={e=>toggle(e.target.checked)}/>{t('Use inverse distance')}</label>
          <label>{t('Power')}<input type="number" min="1" max="10" style={{width:64}} value={power} disabled={!inverse}
            onChange={e=>setPower(+e.target.value)}/></label>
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
          <button type="button" onClick={()=>modal.current.close()}>{t('Cancel')}</button>
        </div>
      </fieldset>
    </dialog>
  </>;
}
