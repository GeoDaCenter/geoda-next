import React,{useMemo,useState} from 'react';
import {pairInspector} from './pairs66.mjs';
import {number} from './pca35.mjs';

const style=`
.fit66{margin:8px 0;padding:10px;border:1px solid #d3e1eb;border-radius:6px;background:#f7fafc;font-variant-numeric:tabular-nums}
.fit66 h4{margin:10px 0 5px}
.fit66 .stats66{display:grid;grid-template-columns:repeat(auto-fit,minmax(128px,1fr));gap:6px;margin:8px 0}
.fit66 .stats66 div{padding:7px 9px;background:white;border-left:3px solid #158383}
.fit66 .stats66 b{display:block;margin-top:4px;font-size:14px;color:#143f5c}
.fit66 .pick66{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.fit66 input[type=number]{width:78px}
.fit66 input,.fit66 select{padding:4px;font:inherit;color:inherit}
.fit66 input[type=range]{width:100%;margin:4px 0;accent-color:#057975;cursor:pointer}
.fit66 svg{display:block;width:100%;height:98px;background:white}
.fit66 p{margin:6px 0}
`;
function Numbers({items}){
  return <div className="stats66">{items.map(([name,value])=><div key={name}>{name}<b title={String(value)}>{number(value)}</b></div>)}</div>;
}
function Series({values,start,values2,objective}){
  const [at,setAt]=useState(values.length-1);
  const min=Math.min(...values),max=Math.max(...values);
  const x=i=>6+488*i/Math.max(1,values.length-1);
  const y=v=>88-78*(v-min)/(max-min||1);
  const name=objective?'Raw stress':'Rayleigh quotient';
  const trace={step:at+start,value:values[at],first:values[0],last:values.at(-1),movement:values2[at]??null};
  return <div data-trace66={JSON.stringify(trace)}>
    <div className="pick66"><b>{name}</b><span>Step {at+start} of {values.length-1+start}</span>
      <button type="button" data-first66="" onClick={()=>setAt(0)}>First</button>
      <button type="button" data-last66="" onClick={()=>setAt(values.length-1)}>Last</button></div>
    <svg role="img" aria-label={name+' by iteration'} viewBox="0 0 500 98" preserveAspectRatio="none">
      <path d="M6 10V88H494" fill="none" stroke="#d4e3eb"/>
      <polyline points={values.map((v,i)=>x(i)+','+y(v)).join(' ')} fill="none" stroke="#007b7a" strokeWidth="2"/>
      <path d={'M'+x(at)+' 6V92'} stroke="#e58239" strokeDasharray="3 3"/>
      <circle cx={x(at)} cy={y(values[at])} r="4" fill="#db5b00"/>
    </svg>
    <input type="range" data-step66="" min={start} max={values.length-1+start} value={at+start}
      aria-label="Iteration" onChange={e=>setAt(+e.target.value-start)}/>
    <Numbers items={[[name,values[at]],...(at?[['Change',values[at]-values[at-1]]]:[]),
      ...(trace.movement!=null?[[objective?'Max coordinate shift':'Max vector shift',trace.movement]]:[])]}/>
  </div>;
}

function Convergence({result}){
  const {objective,power,movement,scoresSquared,total,target}=result.mds.history;
  const [axis,choose]=useState(0);
  if(objective.length)return <>
    <h4>SMACOF · majorization</h4>
    <p>Minimize Σ(δ − d)² using target δ = {target} and Euclidean separation d. Step 0 is the starting configuration. The report uses standardized final axes.</p>
    <Series values={objective} values2={[null,...movement]} start={0} objective/>
  </>;
  const eigen=scoresSquared[axis],n=result.coordinates.length;
  return <>
    <div className="pick66"><h4>{power.length?'Power iteration':'Classic metric scaling'} · principal axes</h4>
      <select aria-label="Axis" data-axis66="" value={axis} onChange={e=>choose(+e.target.value)}>
        {scoresSquared.map((_,i)=><option value={i} key={i}>V{i+1}</option>)}
      </select></div>
    <Numbers items={[[result.mds.converged?'Gram eigenvalue':'Squared score norm',eigen],['PC variance',eigen/(n-1)],['Share (%)',100*eigen/total]]}/>
    {power.length>0&&<Series key={axis} start={1} values={power[axis].map(r=>r[0])} values2={power[axis].map(r=>r[1])}/>}
  </>;
}

export function InspectFit({data,result,fields,transform,onSelect,selected}){
  const n=data.keys.length;
  const [i,setI]=useState(1),[k,setK]=useState(2);
  const inspect=useMemo(()=>pairInspector(data,fields,transform,result),[data,fields,transform,result]);
  const pair=inspect(i-1,k-1);
  const id=r=>data.columns.ID?.[r-1]??data.keys[r-1];
  return <details open className="fit66"><style>{style}</style>
    <summary>Fit diagnostics · {transform==='z'?'Standardized':'Centered'} input</summary>
    <Convergence result={result}/>
    <h4>Gram matrix from squared Euclidean distances</h4>
    <div className="pick66">
      {[[i,setI],[k,setK]].map(([v,update],j)=><label key={j}>Row {j?'j':'i'} <input data-row66={j}
        type="number" value={v} min={1} max={n} onChange={e=>update(e.target.value)}/></label>)}
      <button data-pick66="" type="button" disabled={!pair} onClick={()=>onSelect([...new Set([i-1,k-1])],'replace')}>Select pair</button>
      <button data-read66="" type="button" disabled={selected.size!==2}
        onClick={()=>{const [a,b]=[...selected];setI(a+1);setK(b+1)}}>Use selection</button>
    </div>
    {pair?<section data-pair66={JSON.stringify(pair)}>
      <p>ID {id(i)} × {id(k)} · Gᵢⱼ = −½ (D²ᵢⱼ − row mean − column mean + grand mean)</p>
      <Numbers items={[['D²ᵢⱼ',pair.squared],['Row mean',pair.row],['Column mean',pair.col],['Grand mean',pair.grand],
        ['Double-centered Gᵢⱼ',pair.centered],['Dot product xᵢ · xⱼ',pair.gram],['Target ('+result.mds.history.target+')',pair.target],
        ['Final distance',pair.projected]]}/>
    </section>:<p role="alert">Choose whole row numbers from 1 to {n}.</p>}
  </details>;
}
