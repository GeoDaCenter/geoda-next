import React,{useState} from 'react';

const format=n=>n.toLocaleString('en-US');
const operations={sum:'Sum',avg:'Mean',median:'Median',stddev:'Standard Deviation'};

export function invalidNames(metrics,columns){
  const used=new Set(columns.map(c=>c.name.toLowerCase()));
  return metrics.map(({field})=>{
    const key=field.trim().toLowerCase();
    if(!key||new TextEncoder().encode(key).length>128||/[\x00-\x1f\x7f-\x9f]/.test(key))
      return 'Enter 1–128 bytes without control characters.';
    if(used.has(key)||/^__geoda_ids?$/.test(key))return 'Choose a unique field name.';
    used.add(key);
    return '';
  });
}

export function JoinStyles(){
  return <style>{`
      .tool-grid .join61-modes {display:flex;flex-wrap:wrap;gap:9px;background:#edf5f7;padding:7px;border-radius:6px}
      .tool-grid .join61-modes label,.tool-grid label.join61-check{display:flex;align-items:center;gap:5px}
      .tool-grid .join61-modes input[type=radio],.tool-grid input#join61-order{width:14px;height:14px;margin:0;accent-color:#00746e}
      .tool-grid .join61-item {display:grid;align-items:center;grid-template-columns:minmax(82px,.9fr) minmax(66px,1.2fr) auto;gap:7px;margin:5px 0}
      .tool-grid .join61-item span{overflow-wrap:anywhere}
      .join61-item button,.join61-preview button{border:1px solid #bccede;color:#174475;background:white;min-height:24px;border-radius:5px}
      .join61-item input[aria-invalid=true]{border:1px solid #ab5536}
      .join61-preview {margin:2px 10px 8px;padding:7px 10px;border-radius:7px;background:#eff8f7;color:#21465c;font-size:12px;line-height:1.5}
      .join61-preview button{margin:4px 6px 0 0}
      .join61-preview b {display:block;color:#8b4216}
    `}</style>;
}
export function JoinModes({aggregate,choose}){
  return <div className="tool-wide join61-modes" role="radiogroup" aria-label="Spatial join method">
    {Object.entries({count:'Spatial Count',mixed:'Spatial Join',single:'Quick summary'}).map(([id,text])=>
      <label key={id}><input type="radio" name="join61-mode" id={'join61-'+id}
        checked={id==='single'?!['count','mixed'].includes(aggregate):aggregate===id}
        onChange={()=>choose(id==='single'?'sum':id)}/>{text}</label>)}
  </div>;
}

export function JoinList({metrics,change,numeric,problems}){
  const [field,setField]=useState('');
  const [aggregate,setOperation]=useState('sum');
  const column=numeric.find(c=>c.name===field)?.name||numeric[0]?.name;
  const exists=metrics.some(m=>m.column===column&&m.aggregate===aggregate);
  function add(){
    let n=metrics.length+1;
    while(metrics.some(m=>m.field.trim().toLowerCase()==='sj_'+n))n++;
    change([...metrics,{column,aggregate,field:'SJ_'+n}]);
  }
  return <>
    <label>Join Variable
      <select id="join61-variable" value={column??''} onChange={e=>setField(e.target.value)}>
        {numeric.map(c=><option key={c.name}>{c.name}</option>)}
      </select>
    </label>
    <label>Join Operation
      <select id="join61-operation" value={aggregate} onChange={e=>setOperation(e.target.value)}>
        {Object.entries(operations).map(([id,caption])=><option key={id} value={id}>{caption}</option>)}
      </select>
    </label>
    <div className="tool-wide">
      <button type="button" id="join61-add" disabled={!column||exists||metrics.length>=32} onClick={add}>
        {exists?'Already added':'+ Add operation'}
      </button>
      <small> {metrics.length} / 32 · Add several operations, even for the same variable.</small>
      {metrics.map((m,i)=><div key={i}>
        <div className="join61-item">
          <span>{operations[m.aggregate]} · {m.column}</span>
          <input id={'join61-field-'+i} value={m.field} aria-label={'Output field '+(i+1)}
            aria-invalid={!!problems[i]} onChange={e=>change(metrics.map((item,j)=>
              j===i?{...m,field:e.target.value}:item))}/>
          <button type="button" id={'join61-remove-'+i} aria-label={'Remove operation '+(i+1)}
            onClick={()=>change(metrics.filter((_,j)=>i!==j))}>Remove</button>
        </div>
        {problems[i]&&<small style={{color:'#91380e'}}>{problems[i]}</small>}
      </div>)}
      <small>Missing values are skipped. Empty groups return 0. A group with only missing values stays undefined. Standard deviation uses N.</small>
    </div>
  </>;
}

// The list is deliberately keyed against the full result, not its 100-row
// preview. Reject unknown, duplicate or missing IDs before enabling Apply.
export function reviewJoin(result){
  const lookup=new Map(result.sourceKeys.map((key,i)=>[key,i]));
  if(lookup.size!==result.keys.length||new Set(result.keys).size!==result.keys.length||
      !result.keys.every(k=>lookup.has(k)))throw Error('The source row keys changed.');
  const positions=keys=>keys.map(k=>lookup.get(k)).sort((a,b)=>a-b);
  const unmatched=result.coverage?.unmatched||result.keys.filter((_,i)=>result.values[i]===-1);
  const undefinedFields=(result.fields||[result]).flatMap(({field,values})=>{
    const keys=result.keys.filter((_,i)=>values[i]==null);
    return keys.length?[{field,slots:positions(keys)}]:[];
  });
  return {summary:result.coverage,unmatched:positions(unmatched),undefinedFields};
}

export function MatchReport({report,select,ready}){
  const {summary:s,unmatched,undefinedFields}=report;
  return <div className="join61-preview" id="join61-review"
    data-unmatched={unmatched.length} data-unused={s?.unused} data-used={s?.used}
    data-repeated={s?.repeated} data-pairs={s?.pairs}>
    {s&&<div>{format(s.pairs)} matches · {format(unmatched.length)} current records without matches
      <br/>{format(s.used)} join records used · {format(s.unused)} unused
      {!!s.repeated&&<b id="join61-warning">{format(s.repeated)} join records counted more than once. Review overlapping areas before saving.</b>}
    </div>}
    {!!unmatched.length&&<button id="join61-empty" type="button" disabled={!ready}
      onClick={()=>select(unmatched)}>Select Unmatched ({format(unmatched.length)})</button>}
    {undefinedFields.map(({field,slots})=><button type="button" key={field} data-join61-missing={field}
      disabled={!ready} onClick={()=>select(slots)}>Select undefined · {field} ({format(slots.length)})</button>)}
  </div>;
}
