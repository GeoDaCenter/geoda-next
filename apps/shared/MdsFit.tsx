import type {StudyData, SelectSlots} from './types.ts';
import React,{useMemo,useState} from 'react';
import {pairInspector} from './pair-inspector.ts';
import {usePlotText} from './locale.tsx';
import {transformLabels,number} from './pca-report.ts';

type MdsFitResult = {
  mds: {
    scales?:number[];
    third?:number[]|null;
    history: {
      norms:number[];
      objective: number[];
      scoresSquared: number[];
      power: number[][][];
      movement: number[];
      total: number;
      target: string;
    };
    converged: boolean;
  };
  coordinates: number[][];
};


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
function Numbers({items}: { items: [string,number][] }){
  const t=usePlotText();
  return <div className="stats66">{items.map(([name,value]: [string, number])=><div key={name}>{t(name)}<b title={String(value)}>{number(value)}</b></div>)}</div>;
}
function Series({values,start,movements,objective}: {
  values: number[];
  start: number;
  movements: (number|null)[];
  objective?: boolean;
}){
  const t=usePlotText();
  const [at,setAt]=useState(values.length-1);
  const min=Math.min(...values),max=Math.max(...values);
  const x=(i: number)=>6+488*i/Math.max(1,values.length-1);
  const y=(v: number)=>88-78*(v-min)/(max-min||1);
  const name=objective?'Raw stress':'Rayleigh quotient';
  const trace={step:at+start,value:values[at],first:values[0],last:values.at(-1),movement:movements[at]??null};
  return <div data-trace66={JSON.stringify(trace)}>
    <div className="pick66"><b>{t(name)}</b><span>{t('Step')} {at+start} / {values.length-1+start}</span>
      <button type="button" data-first66="" onClick={()=>setAt(0)}>{t('First')}</button>
      <button type="button" data-last66="" onClick={()=>setAt(values.length-1)}>{t('Last')}</button></div>
    <svg role="img" aria-label={t(name)+' · '+t('Iteration')} viewBox="0 0 500 98" preserveAspectRatio="none">
      <path d="M6 10V88H494" fill="none" stroke="#d4e3eb"/>
      <polyline points={values.map((v: number,i: number)=>x(i)+','+y(v)).join(' ')} fill="none" stroke="#007b7a" strokeWidth="2"/>
      <path d={'M'+x(at)+' 6V92'} stroke="#e58239" strokeDasharray="3 3"/>
      <circle cx={x(at)} cy={y(values[at])} r="4" fill="#db5b00"/>
    </svg>
    <input type="range" data-step66="" min={start} max={values.length-1+start} value={at+start}
      aria-label={t('Iteration')} onChange={e=>setAt(+e.target.value-start)}/>
    <Numbers items={[[name,values[at]],...(at?[['Change',values[at]-values[at-1]] as [string,number]]:[]),
      ...(trace.movement!=null?[[objective?'Max coordinate shift':'Max vector shift',trace.movement] as [string,number]]:[])]}/>
  </div>;
}

function Convergence({result}: { result: MdsFitResult }){
  const t=usePlotText();
  const {objective,power,movement,scoresSquared,total,target}=result.mds.history;
  const [axis,choose]=useState(0);
  if(objective.length)return <>
    <h4>SMACOF · {t('majorization')}</h4>
    <p>{t('Minimize')} Σ(δ − d)² · {t('Target')} δ = {t(target)} · {t('Euclidean separation')} d. {t('Step 0 is the starting configuration. The report uses standardized final axes.')}</p>
    <Series values={objective} movements={[null,...movement]} start={0} objective/>
  </>;
  const eigen=scoresSquared[axis],n=result.coordinates.length;
  return <>
    <div className="pick66"><h4>{t(power.length?'Power iteration':'Classic metric scaling')} · {t('principal axes')}</h4>
      <select aria-label={t('Axis')} data-axis66="" value={axis} onChange={e=>choose(+e.target.value)}>
        {scoresSquared.map((_: unknown,i: number)=><option value={i} key={i}>V{i+1}</option>)}
      </select></div>
    <Numbers items={[[result.mds.converged?'Gram eigenvalue':'Squared score norm',eigen],['PC variance',eigen/(n-1)],['Share (%)',100*eigen/total]]}/>
    {power.length>0&&<Series key={axis} start={1} values={power[axis].map((r: number[])=>r[0])} movements={power[axis].map((r: number[])=>r[1])}/>}
  </>;
}

export function InspectFit({data,result,fields,transform,onSelect,selected}: {
  data: StudyData;
  result: MdsFitResult;
  fields: string[];
  transform: string;
  onSelect: SelectSlots;
  selected: Set<number>;
}){
  const t=usePlotText();
  const n=data.keys.length;
  const [i,setI]=useState<number|string>(1),[k,setK]=useState<number|string>(2);
  const inspect=useMemo(()=>pairInspector(data,fields,transform,result),[data,fields,transform,result]);
  const pair=inspect(Number(i)-1,Number(k)-1);
  const id=(r: number | string)=>data.columns.ID?.[+r-1]??data.keys[+r-1];
  return <details open className="fit66"><style>{style}</style>
    <summary>{t('Fit diagnostics')} · {t(transformLabels[transform as keyof typeof transformLabels]??transform)}</summary>
    <Convergence result={result}/>
    <h4>{t('Gram matrix from squared Euclidean distances')}</h4>
    <div className="pick66">
      {([[i,setI],[k,setK]] as const).map(([v,update],j)=><label key={j}>{t('Row')} {j?'j':'i'} <input data-row66={j}
        type="number" value={v} min={1} max={n} onChange={e=>update(e.target.value)}/></label>)}
      <button data-pick66="" type="button" disabled={!pair} onClick={()=>onSelect([...new Set([Number(i)-1,Number(k)-1])],'replace')}>{t('Select pair')}</button>
      <button data-read66="" type="button" disabled={selected.size!==2}
        onClick={()=>{const [a,b]=[...selected];setI(a+1);setK(b+1)}}>{t('Use selection')}</button>
    </div>
    {pair?<section data-pair66={JSON.stringify(pair)}>
      <p>ID {id(i)} × {id(k)} · Gᵢⱼ = −½ (D²ᵢⱼ − {t('Row mean')} − {t('Column mean')} + {t('Grand mean')})</p>
      <Numbers items={[['D²ᵢⱼ',pair.squared],['Row mean',pair.row],['Column mean',pair.col],['Grand mean',pair.grand],
        [t('Double-centered')+' Gᵢⱼ',pair.centered],[t('Dot product')+' xᵢ · xⱼ',pair.gram],[t('Target')+' ('+result.mds.history.target+')',pair.target],
        ['Final distance',pair.projected]]}/>
    </section>:<p role="alert">{t('Choose whole row numbers from 1 to')} {n}.</p>}
  </details>;
}
