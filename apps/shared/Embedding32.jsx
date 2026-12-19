import React,{useRef,useState} from 'react';

// The active layer and matrix names are managed by the same Weights Manager
// as a .gal import. Use the current iteration and all unprojected MDS axes.
export function EmbeddingWeights({children,run,keys,points,third,iteration,pause}){
  const modal=useRef();
  const [k,neighbors]=useState(Math.min(6,keys.length-1));
  const [graph,choose]=useState('knn');
  const [ties,priority]=useState('first');
  const [custom,rename]=useState(null);
  const [busy,working]=useState(false);
  const [error,warn]=useState('');
  const [saved,report]=useState(null);
  const source=iteration==null?'MDS':'t-SNE '+iteration;
  const dims=third?3:2;
  const name=custom??(source+' K'+k+(graph==='intersection'?' intersection':''));
  function open(){
    pause?.();
    warn('');
    modal.current.showModal();
  }
  async function create(){
    working(true);
    warn('');
    try{
      const coords=third?points.map((p,i)=>[p[0],p[1],third[i]]):points;
      const result=await run({model:'cluster_tool',method:'embedding_weights',x:[],
        options:{keys,points:coords,neighbors:Number(k),graph,ties}});
      await run({model:'weights_edit',edit:{action:'create',kind:'gal',id:'__geoda_id',
        name:name.trim(),params:{text:result.gal}}});
      report({name:name.trim(),links:result.links,islands:result.islands});
      rename(null);
      modal.current?.close();
    }catch(e){warn(e.message)}
    finally{working(false)}
  }
  return <>
    <div onContextMenu={e=>{e.preventDefault();open()}}>{children}</div>
    <div className="abar">
      <button data-embedding-create="" type="button" onClick={open}>Create Weights…</button>
      {saved&&<span role="status" data-embedding-saved={saved.name} data-links={saved.links} data-islands={saved.islands}>
        Weights Manager · {saved.name} · {saved.links} links · {saved.islands} isolates
      </span>}
    </div>
    <dialog ref={modal} data-embedding-modal="" aria-label="Create Weights" onCancel={e=>{if(busy)e.preventDefault()}}
      style={{border:'1px solid #b8cbd8',borderRadius:10,color:'#17354d',width:380,maxWidth:'94%',boxShadow:'0 10px 35px #112d4840'}}>
      <h2>Create Weights</h2>
      <p>{source} · {keys.length} observations · {dims} dimensions</p>
      <p>Euclidean distance uses the original coordinates before rotation and display scaling.</p>
      <fieldset disabled={busy}>
        <label>Distance Weight
          <select data-embedding-graph="" value={graph} onChange={e=>choose(e.target.value)}>
            <option value="knn">K-Nearest Neighbors</option>
            <option value="intersection">Intersection with geographic KNN (arc)</option>
          </select>
        </label>
        <label>Number of neighbors
          <input type="number" data-embedding-k="" value={k} min={1} max={Math.min(32,keys.length-1)}
            onChange={e=>neighbors(e.target.value)}/>
        </label>
        <label>Equal attribute distances
          <select value={ties} onChange={e=>priority(e.target.value)}>
            <option value="first">Earlier row first</option><option value="last">Later row first</option>
          </select>
        </label>
        <label>Weights name<input data-embedding-name="" value={name} onChange={e=>rename(e.target.value)}/></label>
        {error&&<p role="alert" style={{color:'#a63321'}}>{error}</p>}
        <div className="abar">
          <button type="button" data-embedding-confirm="" disabled={!name.trim()||!Number.isInteger(+k)||k<1||k>32||k>=keys.length}
            onClick={create}>{busy?'Creating…':'Create'}</button>
          <button type="button" onClick={()=>modal.current.close()}>Cancel</button>
        </div>
      </fieldset>
    </dialog>
  </>;
}
