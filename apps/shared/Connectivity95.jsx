import React,{useLayoutEffect,useRef,useState} from 'react';
import {usePlotText} from './locale.jsx';
import {Regions} from './Advanced.jsx';
import {clusterSwatch} from './clusterViews.cjs';

const metrics={
  ratio:{title:'Join ratio',value:p=>p.ratio,note:'Higher means more neighboring pairs stay together.'},
  fit:{title:'BSS / TSS',value:p=>p.fit?.betweenRatio,note:'Higher means less variation within clusters.'},
  entropy:{title:'Std. entropy',value:p=>p.balance.stdEntropy,note:'Higher means a more even distribution of observations.'},
  simpson:{title:'Std. Simpson',value:p=>p.balance.stdSimpson,ascending:true,note:'Lower means more balanced cluster sizes.'}
};
const format=x=>x==null?'—':x.toFixed(4);
function Trace({path}){
  const host=useRef(null);
  const [points,set]=useState([]);
  useLayoutEffect(()=>{
    const svg=host.current.ownerSVGElement;
    const boxes=path.map(i=>svg.querySelector('[data-slot="'+i+'"]')?.getBBox());
    set(boxes.every(Boolean)?boxes.map(b=>[b.x+b.width/2,b.y+b.height/2]):[]);
  },[path]);
  return <g pointerEvents="none" ref={host}>
    {points.length>1&&<polyline points={points.map(p=>p.join(',')).join(' ')} fill="none" stroke="#192c42" strokeWidth={1.6}/>}
    {points.map(([cx,cy],i)=><circle data-stop={i} key={i} {...{cx,cy}} r={!i||i===points.length-1?4.5:2.5}
      stroke="#192c42" fill={!i||i===points.length-1?'#ffe76b':'#fff'}/>)}
  </g>;
}

export function Connectivity95({result,labels,mode,data,selected,onSelect,onPreview,onCancel,mapStyle,showMap,index}){
  const t=usePlotText();
  const parts=[result.origin,result.target,...(result.matrix?.additional||[])].filter(Boolean);
  const [metric,sort]=useState('ratio'),[group,pick]=useState(0);
  const idx=index,p=parts[idx],d=p.detail[group]??p.detail[0];
  const current=metrics[metric],order=parts.map((_,i)=>i).sort((i,j)=>
    (current.value(parts[i])-current.value(parts[j]))*(current.ascending?1:-1));
  const members=p.values.flatMap((v,i)=>v===group+1?[i]:[]);
  const active=new Set(selected);
  const select=slots=>onSelect(slots,'replace');
  return <section data-connectivity="" style={{marginBottom:18}}>
    <h3>{t('Internal validity · compare solutions')}</h3>
    <p>{t('Select a column to rank solutions, then choose a solution and a cluster to inspect the map.')}</p>
    <div style={{overflowX:'auto'}}>
      <table className="matrix22">
        <thead><tr><th>{t('Indicator')}</th><th>K</th>{Object.entries(metrics).map(([k,m])=>
          <th key={k}><button type="button" data-rank={k} disabled={m.value(p)==null} aria-pressed={metric===k}
            onClick={()=>sort(k)}>{t(m.title)} {metric===k?(m.ascending?'↑':'↓'):''}</button></th>)}</tr></thead>
        <tbody>{order.map(i=><tr key={i} data-rank-row={i} data-score={current.value(parts[i])}>
          <td><button type="button" data-inspect={i} aria-pressed={i===idx} onClick={()=>{showMap(i);pick(0)}}>{labels[i]}</button></td>
          <td>{parts[i].ids.length}</td>
          {Object.entries(metrics).map(([k,m])=><td key={k} style={{background:k===metric?'#d9f2ef':''}}>{format(m.value(parts[i]))}</td>)}
        </tr>)}</tbody>
      </table>
    </div>
    <p>{t(current.note)}</p>
    <div className="top21">
      <strong>{labels[idx]}</strong>
      <label>{t('Cluster')} <select data-connect-group="" value={group} onChange={e=>pick(+e.target.value)}>
        {p.ids.map((id,i)=><option value={i} key={i}>{id} ({p.sizes[i]})</option>)}
      </select></label>
      <button type="button" data-whole="" onClick={()=>select(members)}>{t('Select all')} {members.length}</button>
    </div>
    <div className="maps22" data-connect-map={idx}>
      <Regions pointColors={p.values.map(v=>clusterSwatch(v-1))} mapStyle={{...mapStyle,categoryLabels:[null,...p.ids]}} {...{data,values:p.values,mode,selected:active,onSelect,onPreview,onCancel}}>
        {d.path&&<Trace path={d.path}/>}
      </Regions>
      <section>
        <strong>{t('Joins')} · {d.joins} / {d.neighbors} = {format(d.ratio)}</strong>
        {d.path?<div data-route={d.path.join(',')} data-steps={d.stepsPerObservation}>
          <p>{t('Diameter')} · {d.diameter} {t('steps')}<br/>{t('Steps / N')} · {d.diameter} / {members.length} = {format(d.stepsPerObservation)}
            <br/>{t('Compactness (IPQ)')} · {format(d.ipq)}</p>
          <button type="button" data-trace="" onClick={()=>select(d.path)}>{t('Select path')} · {d.path.length} {t('observations')}</button>
          <p>{t('One longest shortest path in this cluster. Lines join map symbols. Distance counts neighbor steps.')}</p>
          <div className="legend22" style={{maxHeight:105,overflowY:'auto'}}>
            {d.path.map((i,j)=><button type="button" key={i} data-step={j} onClick={()=>select([i])}>{j} · {data.keys[i]}</button>)}
          </div>
        </div>:<div>
          <p>{d.components.length} {t('Connected parts')} · {t('Select a component to inspect fragmentation.')}</p>
          <div className="legend22" style={{maxHeight:180,overflowY:'auto'}}>
            {d.components.map((part,j)=><button key={j} type="button" data-fragment={j} data-size={part.length}
              onClick={()=>select(part)}>{t('Part')} {j+1} ({part.length})</button>)}
          </div>
        </div>}
      </section>
    </div>
  </section>;
}
