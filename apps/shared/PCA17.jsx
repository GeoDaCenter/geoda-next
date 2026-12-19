import React, {useState} from 'react';

const pct = n => (100*n).toFixed(2)+'%';
const number = n => +n.toPrecision(7);
const pc = i => 'PC'+(i+1);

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

export function PcaResults({fields,options,run,fit,reversed}){
  const [count,setCount]=useState(fit.recommended);
  const [names,setNames]=useState(null);
  const [mirror,setMirror]=useState(0);
  const [busy,wait]=useState(false);
  const [error,fail]=useState('');
  const [menu,showMenu]=useState(false);
  const matrices = [
    ['Variance decomposition',[
      ['Standard deviation',...fit.eigenvalues.map(Math.sqrt)],
      ['Eigenvalues',...fit.eigenvalues],
      ['Proportion',...fit.proportion],
      ['Cumulative proportion',...fit.cumulative]
    ]],
    ...[['Variable Loadings',fit.loadings],['Squared correlations',fit.squared]]
      .map(([label,values])=>[label,fields.map((f,i)=>[f,...values.map(col=>col[i])])])
  ];
  function download() {
    const text = ['PCA · '+fit.solver+' · '+(options.transform==='z'?'Standardize (Z)':'Demean'),
      'GeoDa suggested count: '+fit.recommended,'First count reaching 95%: '+fit.reaches95,
      ...(options.transform==='z'?['Kaiser criterion: '+fit.kaiser]:[]),
      ...matrices.flatMap(([label,rows])=>[label,['Variable',...fields.map((_,i)=>pc(i))].join('\t'),
        ...rows.map(([name,...values])=>[name,...values.map(number)].join('\t'))])].join('\n');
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
        options:mirror && mirror===reversed && mirror<=names.length ? {...options,reverseComponent:mirror} : options});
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
      <button data-pca-save="" disabled={!!names} onClick={()=>{setMirror(0);setNames(Array.from({length:count},(_,i)=>pc(i)));fail('')}}>Save</button>
      <button type="button" onClick={download}>Save Summary</button>
    </div>
    {names && <fieldset disabled={busy}>
      <strong>Save Results to Table</strong>
      {reversed>0 && reversed<=names.length && <label>
        <input data-pca-mirror="" type="checkbox" style={{width:15,minHeight:15,verticalAlign:'middle'}}
          checked={mirror===reversed} onChange={e=>setMirror(e.target.checked?reversed:0)}/> Save PC{reversed} with the reversed sign shown in the plot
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
    <div onContextMenu={e=>{e.preventDefault();showMenu(true)}}>
      {menu && <div className="abar"><button onClick={download}>Save Results as Text</button>
        <button onClick={()=>showMenu(false)}>Cancel</button></div>}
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
