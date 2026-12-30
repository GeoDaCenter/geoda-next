import type {PcaResult} from './modelResults.ts';
import type {StudyData, SelectSlots} from './types.ts';
import React,{useId,useMemo,useState} from 'react';
import {symmetric2,transform2,factors} from './matrix-factors.ts';
import {number} from './pca-report.ts';

const style=`
.factors62{padding:10px;border:1px solid #d5e3eb;border-radius:6px;background:#f9fbfd;margin:6px 0}
.factors62 .controls62{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
.factors62 select,.factors62 input{font:inherit;padding:3px;max-width:132px;color:inherit}
.factors62 input[type=number]{width:76px}
.factors62 .scroll62{max-height:236px;overflow:auto}
.factors62 .scroll62 table{width:100%;border-collapse:collapse;text-align:right;white-space:nowrap;font-size:12px;font-variant-numeric:tabular-nums}
.factors62 table th,.factors62 table td{padding:5px;border-bottom:1px solid #dee9ef}
.factors62 .scroll62 thead th{position:sticky;background:#e9f3f6;top:0}
.factors62 .scroll62 tr[data-kept=false]{color:#647581;background:#f1f4f6}
.factors62 .summary62{display:flex;flex-wrap:wrap;gap:9px;margin:10px 0}
.factors62 .summary62 div{flex:1;min-width:155px;padding:8px 10px;background:white;border-left:3px solid #0a8081}
.factors62 strong{display:block;font-size:15px;font-weight:600;margin:4px 0;color:#173f5a}
.factors62 .example62{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.factors62 .example62 svg{width:210px;max-width:100%;background:white;border:1px solid #d5e3eb;border-radius:6px}
.factors62 .example62 article{flex:1;min-width:180px}
.factors62 .example62 button{margin:3px}
.factors62 .example62 button[aria-pressed=true]{background:#006f72;color:white}
.factors62 p{margin:8px 0}
`;
const pair=(v: number[])=>v.map((x)=>number(x)).join(', ');
import {usePlotText} from "./locale.tsx";

function Example(){
  const t=usePlotText();
  const id=useId();
  const [mode,pick]=useState(0);
  const fit=symmetric2(1,3,2);
  const v=mode?fit.basis[mode-1]:[1,2];
  const {product,spectral}=transform2(fit,v);
  const scale=78/Math.max(...product.map(Math.abs),...v.map(Math.abs));
  function arrow(x: number[],key: string,color: string){
    return <g stroke={color}>
      <marker id={id+key} markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto">
        <path fill={color} stroke="none" d="M0,0 L5,2.5 L0,5 Z"/>
      </marker>
      <line x1="102" y1="102" x2={102+x[0]*scale} y2={102-x[1]*scale}
        strokeWidth="2.6" markerEnd={'url(#'+id+key+')'}/>
    </g>;
  }
  return <div className="example62" data-matrix62={JSON.stringify({v,product,spectral,values:fit.lambda})}>
    <svg role="img" aria-label={t('Input {v} and product {product}').replace('{v}',pair(v)).replace('{product}',pair(product))} viewBox="0 0 204 204">
      <path d="M12 102H192 M102 12V192" stroke="#9fb6c6"/>
      {arrow(product,'p','#cb580a')}{arrow(v,'v','#006f72')}
      <text x="184" y="116" fontSize="11">x</text><text x="88" y="17" fontSize="11">y</text>
      <circle cx="102" cy="102" r="2.5" fill="#173f5a"/>
    </svg>
    <article>
      <strong>{t('Symmetric matrix')} A = [[1, 3], [3, 2]]</strong>
      {['Vector (1, 2)','Eigenvector 1','Eigenvector 2'].map((title,i)=>
        <button type="button" key={title} data-vector62={i} aria-pressed={mode===i} onClick={()=>pick(i)}>{t(title)}</button>)}
      <p style={{color:'light-dark(#006f72,#74d9ce)'}}>v = ({pair(v)})</p>
      <p style={{color:'light-dark(#ad4902,#ffb580)'}}>Av = ({pair(product)})</p>
      <p>VΛVᵀv = ({pair(spectral)})</p>
      {mode>0?<p>Av = λv · λ = {number(fit.lambda[mode-1])}. {t(mode===2?'A negative eigenvalue reverses the direction.':'The transformed vector keeps its direction.')}</p>:
        <p>{t('Switch to either eigenvector and compare its direction before and after multiplication.')}</p>}
    </article>
  </div>;
}

function Worksheet({data,fields,labelFor=f=>f,result,transform,onSelect}: {
  data: StudyData;
  fields: string[];
  labelFor?: (field: string) => string;
  result: PcaResult;
  transform: string;
  onSelect: SelectSlots;
}){
  const t=usePlotText();
  const [keep,take]=useState(result.pca.reaches95);
  const [index,pick]=useState(0),[second,compare]=useState(1);
  const [record,seek]=useState('1');
  const model=useMemo(()=>factors(data,fields,result,transform),[data,fields,result,transform]);
  const cov=useMemo(()=>model.covariance(index,second),[model,index,second]);
  const at=Number(record)-1,n=data.keys.length;
  const valid=record.trim()!==''&&Number.isInteger(at)&&at>=0&&at<n;
  const view=valid?model.inspect(at,index,second,keep):null;
  const options=fields.map((f,i)=><option key={f} value={i}>{labelFor(f)}</option>);
  const label=transform==='z'?'Correlation':transform==='center'&&result.pca.solver==='SVD'?'Covariance':'Scaled cross-product';
  const divisor=result.pca.divisor??(n-1);
  return <div className="factors62"><style>{style}</style>
    <details data-example62=""><summary>{t('Textbook example · matrix and eigenvectors')}</summary><Example/></details>
    <p>{t(transform==='z'?'Standardized matrix':'Transformed matrix')} X · n = {n} · λ = σ² / {divisor}.
      {' '}{t('Each row represents one component.')} X = UΣVᵀ · XᵀX / {divisor} = VΛVᵀ.</p>
    <div className="controls62">
      <label>{t('Variable i')} <select data-i62="" value={index} onChange={e=>pick(+e.target.value)}>{options}</select></label>
      <label>{t('Variable j')} <select data-j62="" value={second} onChange={e=>compare(+e.target.value)}>{options}</select></label>
      <label>{t('Record')} <input type="number" min="1" max={n} value={record} data-record62="" onChange={e=>seek(e.target.value)}/></label>
      <button type="button" data-link62="" disabled={!valid} onClick={()=>onSelect([at],'replace')}>
        {valid?t('Select ID')+' '+data.keys[at]:t('Select record')}</button>
    </div>
    <div className="controls62">
      <label>{t('Keep')} {keep} / {fields.length} <input type="range" min="1" max={fields.length} value={keep}
        data-keep62="" onChange={e=>take(+e.target.value)}/></label>
      <button type="button" data-limit62="" onClick={()=>take(result.pca.reaches95)}>{t('Reach 95%')}</button>
      <button type="button" data-all62="" onClick={()=>take(fields.length)}>{t('All components')}</button>
      <span>{number(100*result.pca.cumulative[keep-1])}{t('% of variance')}</span>
    </div>
    {view?<div data-summary62={JSON.stringify({cov,estimate:view.estimate,input:view.input,spectral:view.spectral,restored:view.restored,share:view.share})}>
      <div className="summary62">
        <div>{t('Input X')} · {labelFor(fields[index])}<strong>{number(view.input)} → {number(view.estimate)}</strong>
          {t('Residual')} {number(view.input-view.estimate)}</div>
        <div>{t('Original units')}<strong>{number(view.original)} → {number(view.restored)}</strong>
          {t('Residual')} {number(view.original-view.restored)}</div>
        <div>{t(label)} · i, j<strong>{number(cov)} → {number(view.spectral)}</strong>
          {t('Residual')} {number(cov-view.spectral)}</div>
      </div>
      <div className="scroll62"><table aria-label={t('Contributions to reconstruction')}>
        <thead><tr>{['PC','λ','σ','U','Vᵢ','Vⱼ','UσVᵢ','VᵢλVⱼ'].map(k=><th key={k}>{k}</th>)}</tr></thead>
        <tbody>{view.terms.map((term: Record<string, number | null>,k: number)=><tr key={k} data-kept={k<keep}>
          <th>{k+1}</th>{Object.entries(term).map(([key,value])=>
            <td key={key} title={value==null?t('Zero singular value'):String(value)}>{value==null?'—':number(value)}</td>)}
        </tr>)}</tbody>
      </table></div>
      <small>{t('Values on the right use only the retained components. A zero singular value contributes zero.')}</small>
    </div>:<p role="alert">Choose a record from 1 to {n}.</p>}
  </div>;
}
export function MatrixReconstruction(props: React.ComponentProps<typeof Worksheet>){
  const t=usePlotText();
  const [opened,show]=useState(false);
  return <details data-decompose62="" onToggle={event=>show(event.currentTarget.open)}>
    <summary>{t('Reconstruct values from principal components')}</summary>
    {opened&&<Worksheet key={JSON.stringify([props.fields,props.transform,props.result.pca.solver])} {...props}/>}
  </details>;
}
