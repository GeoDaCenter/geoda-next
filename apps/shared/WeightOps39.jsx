import {usePlotText} from './locale.jsx';
import React,{useState} from 'react';

const names={intersection:'Intersection',union:'Union',inclusive:'Make Symmetric',mutual:'Make Symmetric'};

// Mirror Weights Manager's selected-row operations without changing the
// active weights when a second (or subsequent) matrix is checked.
export function WeightOperations({entry,entries,busy,create}){
  const [marked,setMarked]=useState([]),[mutual,setMutual]=useState(false),[name,setName]=useState('');
  const extra=entries.filter(m=>m.name!==entry.name);
  const selected=extra.filter(m=>marked.includes(m.name));
  const multiple=selected.length>0;
  const method=mutual?'mutual':'inclusive';
  const suggested=operation=>{
    const stem=entry.name+'_'+operation;
    let title=stem;
    for(let i=2;entries.some(m=>m.name===title);i++)title=stem+'_'+i;
    return title;
  };
  function derive(operation){
    const params={method:operation,left:entry.name};
    if(multiple){
      params.right=selected[0].name;
      params.additional=selected.slice(1).map(m=>m.name);
    }
    create({action:'create',name:name.trim()||suggested(operation),id:entry.id,kind:'distance',params});
  }
  const action=(id,disabled)=><button id={'ops39-'+id} type="button" disabled={disabled}
      onClick={()=>derive(id)}>{names[id]}</button>;
  return <fieldset data-weightops39="" disabled={busy}>
    <legend>Weights operations</legend>
    <small>Active · {entry.name}　{entry.id==='__geoda_id'?'Record key':entry.id}</small>
    {extra.length>0&&<details>
      <summary style={{cursor:'pointer'}}>Select additional weights ({selected.length})</summary>
      <div style={{maxHeight:128,overflow:'auto',marginTop:6}}>
        {extra.map(m=><label key={m.name} style={{padding:'3px 0',overflowWrap:'anywhere'}}>
          <input type="checkbox" data-ops39-name={m.name} disabled={m.id!==entry.id}
            checked={marked.includes(m.name)} onChange={e=>setMarked(e.target.checked?
              [...marked,m.name]:marked.filter(n=>n!==m.name))}/>
          {m.name}{m.id!==entry.id&&<small> ID differs</small>}
        </label>)}
      </div>
    </details>}
    <label className="wm-pick">Save as
      <input type="text" value={name} placeholder="Automatic name" id="ops39-name"
        onChange={e=>setName(e.target.value)}/>
    </label>
    <div className="wm-row">{action('intersection',!multiple)}{action('union',!multiple)}</div>
    <div className="wm-row">
      {action(method,multiple)}
      <label><input type="checkbox" id="ops39-mutual" disabled={multiple}
        checked={mutual} onChange={e=>setMutual(e.target.checked)}/>mutual</label>
    </div>
    <small>{multiple?'Use links shared by every matrix, or all links from any selected matrix.':
      mutual?'Keep only reciprocal links. Some observations may become isolated.':
      'A link in either direction creates a pair of reciprocal links.'} Saves a new binary matrix.</small>
  </fieldset>;
}

export function TieSettings({params,edit}){
  const t=usePlotText();
  return <>
    <label>{t('Ties at k')}<select id="ties39" value={params.ties||'source'} onChange={e=>edit({ties:e.target.value})}>
      <option value="random">{t('Random · fixed seed')}</option>
      <option value="source">{t('Source order')}</option>
      <option value="all">{t('Include all ties')}</option>
    </select></label>
    {params.ties==='random'&&<label>{t('Seed')}
      <input id="ties39-seed" type="number" min="0" step="1" max="4294967295"
        value={params.tieSeed??123456789} onChange={e=>edit({tieSeed:+e.target.value})}/>
    </label>}
    {params.ties==='all'&&<small>{t('Exactly tied neighbors at the cutoff may increase the number of links beyond k.')}</small>}
  </>;
}
