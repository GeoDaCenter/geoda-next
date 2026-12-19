import React, {useMemo,useState} from 'react';
import {InspectFit} from './InspectFit66.jsx';
import {neighborsOf} from './mds36.mjs';

export const mdsDefaults={algorithm:'classic',distance:'euclidean',dimensions:2,transform:'z',power:false,neighbors:6,ties:'first',iterations:1000,epsilon:1e-6};

export function MdsSettings({options,onOptions,fields,columns,change}){
  const modify=patch=>onOptions({...options,...patch});
  const metric=options.algorithm==='classic';
  return <>
    <button data-add="" type="button" disabled={fields.length>=32 || columns.length<=fields.length}
      onClick={()=>change([...fields,columns.find(c=>!fields.includes(c))])}>+ Add Variable</button>
    <label style={{marginTop:12}}>Method
      <select data-mds-method="" value={options.algorithm} onChange={e=>modify({algorithm:e.target.value,power:false,distance:'euclidean'})}>
        <option value="classic">classic metric</option><option value="smacof">smacof</option>
      </select>
    </label>
    <label>Distance Function
      <select data-mds-distance="" value={options.distance} disabled={metric}
        onChange={e=>modify({distance:e.target.value})}>
        <option value="euclidean">Euclidean</option><option value="manhattan">Manhattan block</option>
      </select>
    </label>
    <label># of Dimensions
      <select data-mds-dimensions="" value={options.dimensions} onChange={e=>modify({dimensions:+e.target.value})}>
        <option>2</option><option disabled={fields.length<3}>3</option>
      </select>
    </label>
    <label>Transformation
      <select data-mds-transform="" value={options.transform} onChange={e=>modify({transform:e.target.value})}>
        <option value="z">Standardize (Z)</option><option value="center">Demean</option>
      </select>
    </label>
    <label><input style={{width:15,minHeight:15,verticalAlign:'middle'}} type="checkbox"
      data-mds-power="" checked={options.power} disabled={!metric} onChange={e=>modify({power:e.target.checked})}/> Power Iteration</label>
    <label>Maximum # of iterations
      <input data-mds-iterations="" type="number" min={1} max={10000} disabled={metric && !options.power} required
        value={options.iterations} onChange={e=>modify({iterations:e.target.value})}/>
    </label>
    <label>Convergence Criterion
      <input data-mds-epsilon="" type="number" step="any" min={0} disabled={metric} required
        value={options.epsilon} onChange={e=>modify({epsilon:e.target.value})}/>
    </label>
    <label><input type="checkbox" style={{width:15,minHeight:15,verticalAlign:'middle'}}
      data-fit66="" checked={!!options.inspectFit} onChange={e=>modify({inspectFit:e.target.checked})}/> Inspect fit and iterations</label>
    <NeighborSettings {...{columns,options,modify}} label="MDS"/>
    <p>{metric?'Principal coordinates for Euclidean distances.':'GeoDa distance conventions. Up to 512 rows and 200 million pair updates.'}</p>
  </>
}

export function NeighborSettings({columns,options,modify,label}){
  return <>
    <label>
      <input style={{width:15,minHeight:15,verticalAlign:'middle'}} data-local-fit="" type="checkbox"
        checked={!!options.localFit} onChange={e=>modify({localFit:e.target.checked})}/>
      Common Coverage Percentage
    </label>
    <label>Local Neighbor Match Test
      <select data-mds-match="" value={options.match||''} onChange={e=>modify({match:e.target.value||undefined})}>
        <option value="">Off</option>
        <option value="dimensions">{label} coordinates</option>
        <option value="variables">Input variables</option>
      </select>
    </label>
    {options.match && <>
      <label>Number of neighbors
        <input data-mds-k="" type="number" min={1} max={32} required value={options.neighbors} onChange={e=>modify({neighbors:e.target.value})}/>
      </label>
      <label>Equal attribute distances
        <select data-mds-ties="" value={options.ties} onChange={e=>modify({ties:e.target.value})}>
          <option value="first">Earlier row first</option><option value="last">Later row first</option>
        </select>
      </label>
      <label>Intersect with
        <select value={options.compare?'saved':'geo'} onChange={e=>modify({compare:e.target.value==='geo'?null:columns.slice(0,2)})}>
          <option value="geo">Geographic KNN (arc)</option>
          <option value="saved">Saved coordinates</option>
        </select>
      </label>
      {options.compare?.map((name,i)=><label key={i}>Saved {i?'Y':'X'}
        <select value={name} onChange={e=>modify({compare:options.compare.map((v,j)=>i===j?e.target.value:v)})}>
          {columns.map(c=><option key={c}>{c}</option>)}
        </select>
      </label>)}
    </>}
    {(options.localFit || options.match) && <p>Up to 5,000 rows. Neighbor comparisons use Euclidean distance.</p>}
  </>
}

// Vol. 2 Fig. 4.11 uses densities printed to two decimal places in
// Weights Manager. Keep that display calculation separate from raw counts.
export function printedCoverage(density,k,n){
  return +(Number(density.toFixed(2))*n/k).toFixed(2);
}

export function LocalFit({rows,n}){
  return <section data-coverage="">
    <strong>Local Fit · Common Coverage Percentage</strong>
    <p>Shared directed neighbors between the input variables and embedded coordinates. Equal distances favor earlier rows.</p>
    <table style={{width:'100%',textAlign:'right',fontVariantNumeric:'tabular-nums'}}>
      <thead><tr><th>k</th><th>Shared links</th><th>Non-zero</th><th>Coverage</th><th>Textbook</th></tr></thead>
      <tbody>{rows.map(({k,links,density,coverage})=><tr key={k} data-fit-k={k}>
        <th scope="row">{k}</th><td>{links}</td><td>{density.toFixed(2)}%</td><td>{coverage.toFixed(2)}%</td>
        <td>{printedCoverage(density,k,n).toFixed(2)}%</td>
      </tr>)}</tbody>
    </table>
    <p>Coverage uses exact link counts. The textbook column divides the displayed non-zero percentage by k / n. Rounding matters most for small k.</p>
  </section>
}

function InspectNeighborhood({result,data,coords,onSelect,selected}){
  const [name,setName]=useState(String(data.keys[0]));
  const [count,pickCount]=useState(result.mds.third?Math.min(3,data.keys.length-1):1);
  const anchor=data.keys.findIndex(key=>String(key)===name.trim());
  const nearest=useMemo(()=>anchor<0?[]:neighborsOf(result,anchor,count),[result,anchor,count]);
  const slots=[anchor,...nearest.map(({slot})=>slot)];
  const focus=selected.values().next().value;
  const third=!!result.mds.third;
  return <section>
    <p>Find neighbors in V1 × V2. {third&&'Rotate the plot to compare the same rows in the current projection.'}</p>
    <div className="abar">
      <label>ID<input type="text" data-mds-anchor="" style={{width:110}} value={name}
        onChange={e=>setName(e.target.value)}/></label>
      <button type="button" disabled={focus==null} onClick={()=>setName(String(data.keys[focus]))}>Use selected ID</button>
      <label>Neighbors<select data-mds-count="" value={count} onChange={e=>pickCount(+e.target.value)}>
        {Array.from({length:Math.min(12,data.keys.length-1)},(_,i)=><option key={i}>{i+1}</option>)}
      </select></label>
      <button type="button" data-mds-near-select="" disabled={anchor<0} onClick={()=>onSelect(slots,'replace')}>Select group</button>
    </div>
    {anchor<0?<p>Enter a row ID from the table.</p>:<table>
      <thead><tr><th>ID</th><th>V1 × V2</th>{third&&<><th>Current projection</th><th>3D distance</th></>}</tr></thead>
      <tbody>{nearest.map(({slot,d,full})=>{
        const current=Math.hypot(coords[anchor][0]-coords[slot][0],coords[anchor][1]-coords[slot][1]);
        return <tr data-near-id={data.keys[slot]} data-near-d={d} data-near-current={current} data-near-full={full} key={slot}>
          <td><button type="button" onClick={()=>onSelect([anchor,slot],'replace')}>{data.keys[slot]}</button></td>
          <td>{d.toFixed(4)}</td>{third&&<><td>{current.toFixed(4)}</td><td>{full.toFixed(4)}</td></>}
        </tr>;
      })}</tbody>
    </table>}
  </section>
}

export function MdsResults({result,fields,transform,coords,selected,run,data,category,setCategory,axes,chooseAxes,onSelect,showMap,angles,setAngles}) {
  const [names,setNames]=useState(null);
  const [busy,wait]=useState(false),[error,fail]=useState('');
  const [inspect,showInspector]=useState(false);
  const [mirror,setMirror]=useState(false);
  const mds=result.mds || {dimensions:2,intersection:result.intersection,localFit:result.localFit};
  const points=result.coordinates || result.points;
  const intFields=Object.keys(data.columns).filter(c=>data.columns[c].every(Number.isInteger));
  async function save(){
    wait(true); fail('');
    try {
      const fields=names.map((name,i)=>({field:name.trim(),
        values:i<2?points.map(pair=>i===0&&mirror?-pair[i]:pair[i]):mds.third}));
      await run({model:'save_mds',keys:data.keys,fields});
      setNames(null);
    } catch(e){fail(e.message)}
    finally{wait(false)}
  }
  return <section className="region-audit">
    {mds.history && <InspectFit {...{data,result,fields,transform,onSelect,selected}}/>}
    {mds.localFit && <LocalFit rows={mds.localFit} n={data.keys.length}/>}
    {result.mds && !mds.diagnostic && <p>Exact fit diagnostics require at most one million pairs.</p>}
    {result.mds && !mds.converged && <p>Iteration limit reached. Increase the maximum to check convergence.</p>}
    <div className="abar">
      {mds.third && <label>Dimension pair
        <select value={axes.join(',')} onChange={e=>{chooseAxes(e.target.value.split(',').map(Number));setAngles([0,0]);}}>
          <option value="0,1">V1 × V2</option><option value="0,2">V1 × V3</option><option value="1,2">V2 × V3</option>
        </select></label>}
      <label>Category Variable
        <select data-mds-category="" value={category?.name||''} onChange={e=>setCategory(e.target.value)}>
          <option value="">None</option>
          {intFields.map(c=><option key={c}>{c}</option>)}
        </select>
      </label>
      <button data-mds-save="" disabled={!!names} onClick={()=>{setMirror(false);setNames(Array.from({length:mds.dimensions},(_,i)=>'V'+(i+1)))}}>Save Results</button>
    </div>
    {mds.third && <div className="abar">
      {['Rotate horizontally','Rotate vertically'].map((label,i)=><label key={i}>
        {label} · {angles[i]}°
        <input type="range" data-mds-rotation={i} min={-180} max={180} value={angles[i]}
          onChange={e=>{chooseAxes([0,1]);setAngles(angles.map((v,j)=>i===j?+e.target.value:v))}}/>
      </label>)}
      <button onClick={()=>setAngles([0,0])}>Reset Rotation</button>
    </div>}
    {result.mds&&coords&&<details data-near-panel="" onToggle={e=>showInspector(e.currentTarget.open)}>
      <summary>Inspect neighbors</summary>
      {inspect&&<InspectNeighborhood key={mds.dimensions} {...{result,data,coords,onSelect,selected}}/>}
    </details>}
    {mds.intersection && <NeighborResults fit={mds.intersection} {...{data,run,onSelect,showMap}}/>}
    {category && <div className="abar">
      {category.groups.map(({label,color,slots})=><button data-mds-group={label} key={label} onClick={()=>onSelect(slots,'replace')}>
        <i className="akey" style={{'--swatch':color}}/>{label} ({slots.length})
      </button>)}
    </div>}
    {names && <fieldset disabled={busy}>
      <strong>Save Results to Table</strong>
      {result.mds&&<label>
        <input type="checkbox" style={{width:15,minHeight:15}} data-mds-mirror=""
          checked={mirror} onChange={e=>setMirror(e.target.checked)}/>
        Reverse V1 sign when saving
        <small>Reflect the first axis to compare orientations. Pairwise distances are preserved.</small>
      </label>}
      <div className="alist">
        {names.map((v,i)=><label key={i}>Dimension {i+1}
          <input data-mds-field={i} value={v} onChange={e=>setNames(names.map((x,j)=>j===i?e.target.value:x))}/>
        </label>)}
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="abar"><button data-mds-apply="" disabled={names.some(x=>!x.trim())} onClick={save}>OK</button>
        <button onClick={()=>{setNames(null);fail('')}}>Cancel</button></div>
    </fieldset>}
  </section>
}

export function grouped(data,name){
  if (!name) return null;
  const bins=new Map();
  const colors=data.columns[name].map((label,i)=>{
    if (!bins.has(label)) bins.set(label,{label,color:'hsl('+Math.round((bins.size*137.508+182)%360)+' 57% 43%)',slots:[]});
    const g=bins.get(label);
    g.slots.push(i);
    return g.color;
  });
  return {name,groups:[...bins.values()],colors};
}

function saveGal(filename,body) {
  const el=document.createElement('a');
  el.download=filename;
  el.href=URL.createObjectURL(new Blob([body],{type:'text/plain'}));
  el.click();
  setTimeout(()=>URL.revokeObjectURL(el.href),1000);
}

function NeighborResults({fit,data,run,onSelect,showMap}){
  const [names,setNames]=useState(null);
  const [busy,wait]=useState(false);
  const [error,fail]=useState('');
  async function save(){
    wait(true);
    fail('');
    try {
      await run({model:'save_mds',keys:data.keys,fields:names.map((v,i)=>({field:v.trim(),values:i?fit.cpval:fit.card}))});
      setNames(null);
    }catch(e){fail(e.message)}
    finally{wait(false)}
  }
  const levels=[...new Set(fit.card)].sort((a,b)=>a-b);
  return <>
    <strong>Local Neighbor Match Test · {fit.k} nearest neighbors</strong>
    <p>{fit.links} shared directed links · {fit.density.toFixed(3)}% non-zero · {fit.coverage.toFixed(2)}% overlap</p>
    <p>Select a match count to highlight the corresponding observations. Probabilities are for exactly that number of matches.</p>
    <div className="abar">
      {levels.map(m=>{
        const slots=fit.card.flatMap((v,i)=>v===m?[i]:[]);
        const p=fit.cpval[slots[0]];
        return <button data-match-count={m} key={m} onClick={()=>onSelect(slots,'replace')}>
          {m} ({slots.length}) {p!=null && ' · p = '+p.toPrecision(4)}
        </button>
      })}
    </div>
    <div className="abar">
      {data.geometry?.some(g=>g) && <button onClick={showMap}>Connectivity Map</button>}
      <button onClick={()=>saveGal('attribute-k'+fit.k+'.gal',fit.attribute)}>Save KNN</button>
      <button onClick={()=>saveGal('common-k'+fit.k+'.gal',fit.intersection)}>Save Intersection</button>
      <button onClick={()=>setNames(['card','cpval'])}>Save Connectivity to Table</button>
    </div>
    {names && <fieldset disabled={busy}>
      <div className="alist">{names.map((name,i)=><label key={i}>{i?'Probability':'Cardinality'}
        <input value={name} onChange={e=>setNames(names.map((v,j)=>i===j?e.target.value:v))}/>
      </label>)}</div>
      <div className="abar">
        <button disabled={names.some(n=>!n.trim())} onClick={save}>OK</button>
        <button onClick={()=>{setNames(null);fail('')}}>Cancel</button>
      </div>
      {error && <p role="alert">{error}</p>}
    </fieldset>}
  </>;
}

export function project3D(result,angles) {
  const [yaw,pitch]=angles.map(v=>v*Math.PI/180);
  return result.coordinates.map(([x,y],i)=>{
    const z=result.mds.third[i];
    const u=x*Math.cos(yaw)-z*Math.sin(yaw);
    const w=z*Math.cos(yaw)+x*Math.sin(yaw);
    return [u,y*Math.cos(pitch)-w*Math.sin(pitch)];
  });
}
