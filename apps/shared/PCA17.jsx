import {Loadings107} from './Loadings107.jsx';
import {Reconstruction62} from './Reconstruction62.jsx';
import React, {useMemo,useState} from 'react';
import {pc,number,scoreSteps,summarizeInput,reportText,reportTables} from './pca35.mjs';

const pct = n => (100*n).toFixed(2)+'%';


export function PcaSettings({fields,columns,change,solver,transform,onOptions}) {
  return <>
    <button data-add="" type="button" disabled={fields.length>=32 || columns.length<=fields.length}
      onClick={()=>change([...fields,columns.find(x=>!fields.includes(x))])}>+ Add Variable</button>
    <label style={{marginTop:12}}>Method
      <select data-pca-method="" value={solver} onChange={e=>onOptions({solver:e.target.value,transform})}>
        <option>SVD</option><option>Eigen</option>
      </select>
    </label>
    <label>Transformation
      <select data-pca-transform="" value={transform} onChange={e=>onOptions({solver,transform:e.target.value})}>
        <option value="z">Standardize (Z)</option><option value="center">Demean</option>
      </select>
    </label>
  </>;
}

export function PcaAxes({axes,setAxes,fields}) {
  return <div className="abar">
    {axes.map((selected,index)=><label key={index}>{index?'Y axis':'X axis'}
      <select data-pca-axis={index} value={selected} onChange={e=>setAxes(axes.map((a,i)=>index===i?+e.target.value:a))}>
        {fields.map((field,i)=><option key={field} value={i} disabled={i===axes[1-index]}>{pc(i)}</option>)}
      </select>
    </label>)}
  </div>
}

function ScoreWorksheet({data,fields,result,transform,onSelect}){
  const [component,pick]=useState(0);
  const [row,show]=useState(0);
  const [reverse,flip]=useState(false);
  const [rank,sort]=useState(false);
  const stats=useMemo(()=>summarizeInput(data.columns,fields),[data.columns,fields]);
  const {rows,sum,score}=scoreSteps(data.columns,stats,result,transform,component,row,reverse);
  if(rank)rows.sort((a,b)=>b.r2-a.r2);
  return <div data-score-worksheet="">
    <div className="abar">
      <label>Component<select data-score-pc="" value={component} onChange={e=>pick(+e.target.value)}>
        {fields.map((f,i)=><option value={i} key={f}>{pc(i)}</option>)}
      </select></label>
      <label>Row<input type="number" data-score-row="" min={1} max={data.keys.length} style={{width:84}}
        value={row+1} onChange={e=>{const i=+e.target.value-1;if(Number.isInteger(i)&&i>=0&&i<data.keys.length)show(i)}}/></label>
      <button type="button" data-score-link="" onClick={()=>onSelect([row],'replace')}>Select ID {data.keys[row]}</button>
    </div>
    <div className="abar">
      <label><input type="checkbox" data-score-rank="" style={{width:15,minHeight:15}}
        checked={rank} onChange={e=>sort(e.target.checked)}/> Rank by squared correlation</label>
      <label><input type="checkbox" data-score-sign="" style={{width:15,minHeight:15}}
        checked={reverse} onChange={e=>flip(e.target.checked)}/> Reverse sign in worksheet</label>
    </div>
    <p>Both solvers orient the first nonzero loading positively. Reversing all signs for a component
      changes its scores and leaves squared correlations unchanged.</p>
    <div style={{overflow:'auto'}}><table aria-label="Score calculation">
      <thead><tr><th>Variable</th><th>Value</th><th>{transform==='z'?'Z':'Centered'}</th>
        <th>Loading</th><th>Product</th><th>r²</th></tr></thead>
      <tbody>{rows.map(({field,value,input,loading,product,r2})=>
        <tr key={field} data-score-name={field} data-score-r2={r2} data-score-product={product}>
          <th scope="row">{field}</th>
          {[value,input,loading,product].map((v,i)=><td key={i} title={String(v)}>{number(v)}</td>)}
          <td title={String(r2)} style={{background:'linear-gradient(to right,#bfe6df '+pct(r2)+',transparent 0)'}}>{(100*r2).toFixed(1)}%</td>
        </tr>)}</tbody>
    </table></div>
    <p>Sum of products <b data-score-sum={sum}>{number(sum)}</b> · {pc(component)} score <b data-score-value={score}>{number(score)}</b></p>
  </div>
}

export function PcaResults({fields,options,run,fit,reversed,data,result,onSelect}){
  const [count,setCount]=useState(fit.recommended);
  const [names,setNames]=useState(null);
  const [mirror,setMirror]=useState(0);
  const [grid,expand]=useState(false);
  const [signs,setSigns]=useState([]);
  const [orient,setOrient]=useState(false);
  const effective=signs.filter(n=>n<=count);
  const [busy,wait]=useState(false);
  const [error,fail]=useState('');
  const [menu,showMenu]=useState(false);
  const [preview,showText]=useState(false);
  const [worksheet,showSheet]=useState(false);
  const matrices=reportTables(fields,fit);
  const text=reportText(fields,fit,options,matrices);
  function download() {
    const link=document.createElement('a');
    link.download='PCA-results.txt';
    link.href=URL.createObjectURL(new Blob([text],{type:'text/plain'}));
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
    showMenu(false);
  }
  async function save(){
    wait(true);
    fail('');
    try {
      await run({model:'save_pca',components:names.map(n=>n.trim()),x:fields,
        options:orient && effective.length ? {...options,reverseComponents:effective} :
          mirror && mirror===reversed && mirror<=names.length ? {...options,reverseComponent:mirror} : options});
      setNames(null);
    } catch(e) {fail(e.message)}
    finally {wait(false)}
  }
  return <section className="region-audit" data-pca-results="">
    <strong>PCA Results · {fit.solver}</strong>
    <p>GeoDa suggests <b>{fit.recommended}</b> ({pct(fit.cumulative[fit.recommended-1])}) ·
      First reaching 95%: <b>{fit.reaches95}</b> ({pct(fit.cumulative[fit.reaches95-1])})
      {options.transform==='z' && <> · Kaiser: <b>{fit.kaiser}</b></>}</p>
    <div className="abar">
      <label style={{margin:0}}>Components
        <select data-pca-count="" disabled={!!names} value={count} onChange={e=>setCount(+e.target.value)}>
          {fit.cumulative.map((v,i)=><option key={i} value={i+1}>{i+1} · {pct(v)}</option>)}
        </select>
      </label>
      <button data-pca-save="" disabled={!!names} onClick={()=>{setOrient(false);setMirror(0);setNames(Array.from({length:count},(_,i)=>pc(i)));fail('')}}>Save</button>
      <button type="button" onClick={download}>Save Summary</button>
    </div>
    {names && <fieldset disabled={busy}>
      <strong>Save Results to Table</strong>
      {effective.length>0&&<label>
        <input data-use-signs="" type="checkbox" style={{width:15,minHeight:15,verticalAlign:'middle'}}
          checked={orient} onChange={e=>{setOrient(e.target.checked);setMirror(0)}}/> Use worksheet signs · reverse {effective.map(i=>'PC'+i).join(', ')}
      </label>}
      {reversed>0 && reversed<=names.length && <label>
        <input data-pca-mirror="" type="checkbox" style={{width:15,minHeight:15,verticalAlign:'middle'}}
          checked={mirror===reversed} onChange={e=>{setMirror(e.target.checked?reversed:0);setOrient(false)}}/> Save PC{reversed} with the reversed sign shown in the plot
      </label>}
      <div className="alist">
        {names.map((name,i)=><label key={i}>{pc(i)} field name
          <input data-pca-field={i} value={name} maxLength={128}
            onChange={e=>setNames(names.map((v,j)=>i===j?e.target.value:v))}/>
        </label>)}
      </div>
      <div className="abar">
        <button data-pca-apply="" disabled={names.some(n=>!n.trim())} onClick={save}>{busy?'Saving…':'OK'}</button>
        <button onClick={()=>{setNames(null);fail('')}}>Cancel</button>
      </div>
      {error && <p role="alert">{error}</p>}
    </fieldset>}
    {data&&<details data-loadings-panel="" onToggle={e=>expand(e.currentTarget.open)}>
      <summary>Compare signed loadings and select high or low scores</summary>
      {grid&&<Loadings107 {...{result,fields,count,setCount,signs,setSigns,onSelect}} locked={!!names} standard={options.transform==='z'}/>}
    </details>}
    {data&&<details data-score-panel="" onToggle={e=>showSheet(e.currentTarget.open)}>
      <summary>Calculate a component score</summary>
      {worksheet&&<ScoreWorksheet key={JSON.stringify(fields)} {...{data,fields,result,onSelect}} transform={options.transform}/>}
    </details>}
    {data&&<Reconstruction62 {...{data,fields,result,onSelect}} transform={options.transform}/>}
    <div data-pca-summary="" onContextMenu={e=>{e.preventDefault();showMenu(true)}}>
      {menu && <div className="abar"><button onClick={download}>Save Results as Text</button>
        <button type="button" data-summary-preview="" onClick={()=>{showText(true);showMenu(false)}}>Preview Text</button>
        <button onClick={()=>showMenu(false)}>Cancel</button></div>}
      {preview&&<div><textarea aria-label="PCA text summary" readOnly value={text}
        style={{width:'100%',height:180,whiteSpace:'pre'}} onFocus={e=>e.target.select()}/>
        <button type="button" onClick={()=>showText(false)}>Close Preview</button></div>}
      {matrices.map(([label,rows])=><details key={label} open={label==='Variance decomposition' && fields.length>2}>
        <summary>{label}</summary>
        <div style={{overflow:'auto',marginBottom:10}}>
          <table aria-label={label}>
            <thead><tr><th scope="col">Variable</th>{fields.map((f,i)=><th key={f} scope="col">{pc(i)}</th>)}</tr></thead>
            <tbody>{rows.map(([name,...values])=><tr key={name}>
              <th scope="row" style={{textAlign:'left',whiteSpace:'nowrap'}}>{name}</th>
              {values.map((v,j)=><td key={j} title={String(v)}>{number(v)}</td>)}
            </tr>)}</tbody>
          </table>
        </div>
      </details>)}
    </div>
  </section>
}

export function reverseVertical(coords){
  return coords && coords.map(([a,b])=>[a,-b]);
}

export function contributors(data,fields,result,index=0) {
  const top=fields.map((name,i)=>({name,squared:result.pca.squared[index][i]}))
    .sort((a,b)=>b.squared-a.squared).slice(0,3);
  const scores=index<2 ? result.coordinates.map(pair=>pair[index]) : result.pca.remaining[index-2];
  const sorted=scores.map((_,i)=>i).sort((a,b)=>scores[a]-scores[b] || a-b);
  const bottom=sorted.slice(0,Math.max(1,Math.floor(sorted.length/10)));
  const columns=top.map(({name})=>{
    const input=data.columns[name];
    const mean=input[0]+input.reduce((s,v)=>s+(v-input[0]),0)/input.length;
    const sd=Math.sqrt(input.reduce((s,v)=>s+(v-mean)**2,0)/(input.length-1));
    return input.map(v=>(v-mean)/sd);
  });
  const extent=columns.reduce((m,c)=>c.reduce((prev,v)=>Math.max(prev,Math.abs(v)),m),1);
  return {top,bottom,columns,extent};
}

export function ContributionPlot({fields,data,result,selected,index,onSelect}) {
  const {top,bottom,columns,extent}=React.useMemo(()=>contributors(data,fields,result,index),[data,fields,result,index]);
  const x=i=>68+364*i/(columns.length-1);
  const y=z=>112-80*z/extent;
  const order=data.keys.map((_,i)=>i).sort((i,j)=>Number(selected.has(i))-Number(selected.has(j)));
  return <details className="region-audit">
    <summary>{pc(index)} · Parallel Coordinate Plot</summary>
    <p>Top contributors by squared correlation. Values are shown in sample standard deviations.</p>
    <button data-bottom-decile="" onClick={()=>onSelect(bottom,'replace')}>Select bottom 10% ({bottom.length})</button>
    <svg viewBox="0 0 500 220" aria-label="Standardized contributors">
      <path d="M68 112H432" stroke="#99afbd" strokeDasharray="3 4"/>
      {top.map(({name,squared},i)=><g key={name}>
        <line x1={x(i)} x2={x(i)} y1={30} y2={194} stroke="#7394a6"/>
        <text x={x(i)} y={18} fontSize={11} textAnchor="middle" fill="#193e58">{name}</text>
        <text x={x(i)} y={211} fontSize={11} textAnchor="middle" fill="#193e58">{pct(squared)}</text>
      </g>)}
      {order.map(i=><path key={i} data-contributor-slot={i}
        d={columns.map((col,j)=>(j?'L':'M')+x(j)+','+y(col[i])).join('')}
        stroke={selected.has(i)?'#ff6313':'#127780'} strokeWidth={selected.has(i)?1.5:.9}
        opacity={selected.has(i) ? .94 : selected.size ? .08 : .22} fill="none"
        onClick={e=>onSelect([i],e.shiftKey?'add':'replace')}>
        <title>{data.keys[i]+' · '+columns.map(col=>number(col[i])).join(', ')}</title>
      </path>)}
    </svg>
  </details>
}
