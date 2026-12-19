import React,{useEffect,useRef,useState} from 'react';
import {fresh,existing,palette,request,rows,saveRequest,seed,traditional,equalRange} from './Category18.mjs';
import {groupedFields} from './time20.mjs';
import {Project118} from './Project118.jsx';
import {Projects98} from './Projects98.jsx';
import {CategoryStyle} from './CategoryStyle18.jsx';
import methods18 from './category18.json';

const compact=x=>String(Number(x.toPrecision(6)));
const replace=(a,i,v)=>a.map((x,j)=>i===j?v:x);

function SaveCategories({state,query,onClose}){
  const [name,rename]=useState('CATEGORIES');
  const [busy,setBusy]=useState(false);
  const [error,report]=useState('');
  const theme=state.theme;
  async function save(e){
    e.preventDefault();
    if(busy)return;
    try{
      setBusy(true);
      await query(saveRequest(theme,name));
      onClose?.();
    }catch(e){report(e.message);setBusy(false);}
  }
  return <div className="category-editor" data-study="categories">
    <CategoryStyle/>
    <form onSubmit={save}>
      <h2>Save Categories</h2>
      <p>{theme.field} · {theme.breaks.length+1} categories, numbered from 1. Missing values stay undefined.</p>
      <label>New field<input id="categories-name" value={name} onChange={e=>rename(e.target.value)}/></label>
      {error&&<p role="alert">{error}</p>}
      <div className="cat-actions">
        <button type="button" onClick={onClose}>Cancel</button>
        <button id="categories-save" className="main-action" disabled={busy||!name.trim()}>OK</button>
      </div>
    </form>
  </div>;
}

function Distribution({preview,selected,choose,enabled}){
  if(!preview)return <div className="cat-chart" role="status">Preparing histogram…</div>;
  const {theme:{legend,field},range,classes}=preview;
  const counts=legend.map(()=>0);
  for(const slot of selected||[])counts[classes[slot]]++;
  const max=Math.max(1,...legend.map(l=>l.count));
  return <div className="cat-chart">
    <h3>{field}</h3>
    <small>Click a bar to select its observations.</small>
    <div className="cat-bars" data-counts={JSON.stringify(legend.map(c=>c.count))}>
      {legend.map(({color,label,count},i)=>(
        <button key={i} title={label+' · '+counts[i]+' of '+count+' selected'} data-category={i+1}
          aria-label={label+', '+count+' observations'} disabled={!count||!enabled}
          onClick={e=>choose(e,classes,i)}>
          <b>{count}</b>
          <span style={{height:count/max*85+'%',background:color}}>
            {!!counts[i]&&<i style={{height:counts[i]/count*100+'%'}}/>}
          </span>
        </button>
      ))}
    </div>
    <div className="cat-range"><span>{compact(range[0])}</span><span>{compact(range[1])}</span></div>
    <div className="cat-legend">
      {legend.map(({color,label,count},i)=><div key={i} title={label}>
        <i style={{background:color}}/><span>{label}</span><strong>{counts[i]?counts[i]+' / ':''}{count}</strong>
      </div>)}
    </div>
  </div>;
}

function Editor({state,query,owner,send,onClose}){
  const live=state.theme;
  const [draft,setDraft]=useState(()=>fresh(live,state.facet));
  const [preview,setPreview]=useState(null);
  const [notice,info]=useState('');
  const [error,report]=useState('');
  const [busy,setBusy]=useState(false);
  const [remove,confirm]=useState(false);
  const [loading,setLoading]=useState(true);
  const current=useRef(query),queue=useRef(Promise.resolve());
  current.current=query;
  const standard=draft.standard;
  const [candidates,setCandidates]=useState(null);
  const unique=standard && draft.method==='unique';
  const fixed=standard && !draft.method.startsWith('geo');
  const edit=patch=>{setLoading(true);setDraft(d=>({...d,...patch}));confirm(false);info('');};
  // Desktop studies allow one calculation at a time. Discard obsolete
  // previews before the next request, even during continuous slider input.
  useEffect(()=>{
    let stale=false;
    setLoading(true);report('');
    const timer=setTimeout(()=>{
      queue.current=queue.current.then(async()=>{
        if(stale)return;
        try{
          if(unique) {
            const values=candidates??(await current.current({model:'category_sources'})).filter(v=>v.integer);
            if(stale)return;
            if(!candidates)setCandidates(values);
            if(!values.length)throw Error('Unique Values Map requires an integer field with up to 64 values.');
            if(!values.some(v=>v.field===draft.field)){
              setDraft({...draft,field:values[0].field});
              return;
            }
          }
          const options=request(draft);
          if(!standard&&draft.source==='geoequal'&&!draft.breaks){
            const group=live.time?.groups.find(g=>g.fields.includes(draft.field));
            if(group)options.periods=group.fields;
          }
          const result=await current.current({model:'category_preview',options});
          if(stale)return;
          if(!standard&&!draft.breaks){
            setDraft(seed(draft,result));
            return;
          }
          setPreview({...result,options,draft});
          setLoading(false);
        }catch(e){if(!stale){report(e.message);setLoading(false);}}
      });
    },65);
    return ()=>{stale=true;clearTimeout(timer);};
  },[draft]);
  const ready=!busy&&!loading&&preview?.draft===draft&&!error;
  const profiles=live.profiles||[];
  const {range=[0,1]}=preview||{};
  async function apply(deleting=false) {
    if(!deleting && !ready)return;
    setBusy(true);
    try {
      const {field,definition,method,k}=preview?.options||{};
      const update=deleting?{action:'remove',title:draft.prior}:standard?{action:'set',field,method,k}:
        {action:'put',field,definition,prior:draft.prior};
      const result=await query({model:'category_edit',edit:update});
      if(standard){onClose?.();return;}
      if(deleting)setDraft(fresh(result,'new'));
      else setDraft(existing(definition,field));
      info(deleting?'Classification removed.':'Applied to map. Save the project to keep these categories.');
      confirm(false);
    }catch(e){report(e.message);}
    finally{setBusy(false);}
  }
  function choose(e,classes,index){
    const slots=[];
    classes.forEach((c,i)=>{if(c===index)slots.push(i);});
    const mode=e.altKey?'subtract':e.shiftKey?'add':e.ctrlKey||e.metaKey?'toggle':'replace';
    send({owner,phase:'select',base:state.rev,mode,slots});
  }
  function cut(i,value){
    edit({breaks:replace(draft.breaks,i,value),source:'manual',boundary:'mixed'});
  }
  const variables=<label>Assoc. Var.
    <select id="category-variable" value={draft.field}
      onChange={e=>edit({field:e.target.value,...(draft.source&&draft.source!=='manual'?{breaks:null}:{})})}>
      {unique&&candidates?candidates.map(({field,count,integer})=>
        <option key={field} value={field}>{field} · {integer?'Integer':'Real'} ({count})</option>):
        groupedFields(live.columns,live.time).map(([key,label])=><option key={key} value={key}>{label}</option>)}
    </select>
  </label>;
  const classes=<label>Categories
    <select id="category-k" value={draft.k} disabled={draft.source==='unique'}
      onChange={e=>edit({k:Number(e.target.value),breaks:null,labels:null})}>
      {rows.map(n=><option key={n}>{n}</option>)}
    </select>
  </label>;
  return <div className="category-editor" data-study="categories" data-count={state.selectedSlots?.length||0} data-revision={state.rev}>
    <CategoryStyle/>
    <header><h2>{standard?methods18[draft.method]:'Category Editor'}</h2>
      <span>{state.name} · {state.selectedSlots?.length||0} selected</span>
    </header>
    <div className="cat-body">
      <fieldset disabled={busy}>
        {standard?<div className="cat-pair">
          <label>Map Type<select id="category-method" value={draft.method}
              onChange={e=>edit({method:e.target.value,k:e.target.value==='unique'?5:
                e.target.value.startsWith('geo')?draft.k:6})}>
            {Object.entries(methods18).map(([id,name])=><option key={id} value={id}>{name}</option>)}
          </select></label>
          {variables}
          {!fixed&&classes}
          {draft.method==='percentile' && preview && preview.classes.length<=100 &&
            <small>Percentile maps work best with more than 100 observations.</small>}
        </div>:<>
          <h3>Create Custom Breaks</h3>
          <div className="cat-actions">
            <select id="category-profile" aria-label="Custom Breaks" value={draft.prior||''}
              onChange={e=>{
                const profile=profiles.find(p=>p.title===e.target.value);
                setDraft(profile?existing(profile,draft.field):fresh(live,'new'));
                confirm(false);info('');
              }}>
              <option value="">Create New Custom</option>
              {profiles.map(p=><option key={p.title}>{p.title}</option>)}
            </select>
            <button id="category-new" onClick={()=>{setDraft(fresh(live,'new'));confirm(false);info('');}}>New</button>
            <button id="category-delete" disabled={!draft.prior} onClick={()=>confirm(!remove)}>Delete</button>
          </div>
          <Projects98 {...{state,draft,ready,preview,edit}}/>
          {remove&&<div className="cat-actions">Remove “{draft.prior}”?
            <button onClick={()=>confirm(false)}>Cancel</button>
            <button className="danger" onClick={()=>apply(true)}>Delete classification</button>
          </div>}
          <div className="cat-pair">
            <label>New Categories Title
              <input id="category-title" value={draft.title} onChange={e=>edit({title:e.target.value})}/>
            </label>
            {variables}
            <label>Breaks
              <select id="category-source" value={draft.source}
                onChange={e=>edit({source:e.target.value,breaks:e.target.value==='manual'?draft.breaks:null,
                  labels:null,boundary:'mixed'})}>
                <option value="manual">User Defined</option>
                {Object.entries(traditional).map(([id,name])=><option value={id} key={id}>{name}</option>)}
              </select>
            </label>
            {classes}
            <label>Color Scheme
              <select id="category-scheme" value={draft.scheme}
                onChange={e=>edit({scheme:e.target.value,colors:e.target.value==='custom'?draft.colors:
                  palette(e.target.value,draft.k)})}>
                <option value="diverging">Diverging</option>
                <option value="sequential">Sequential</option>
                <option value="thematic">Thematic</option>
                <option value="custom">Custom</option>
              </select>
            </label>
            <label className="cat-check">
              <input type="checkbox" id="category-auto" checked={!draft.labels}
                disabled={!preview||(!draft.labels&&!ready)}
                onChange={e=>edit({labels:e.target.checked?null:preview.theme.legend.slice(0,draft.k).map(v=>v.label)})}/>
              Automatic Labels
            </label>
          </div>
          {draft.source==='geoequal'&&draft.breaks&&draft.fixedRange&&<div>
            <h3>Equal Intervals · Fixed Range</h3>
            <div className="cat-pair">
              {['Minimum','Maximum'].map((label,i)=><label key={label}>{label}
                <input id={'category-limit-'+i} inputMode="decimal" value={draft.fixedRange[i]}
                  onChange={e=>edit(equalRange(draft,replace(draft.fixedRange,i,e.target.value)))}/>
              </label>)}
            </div>
            {draft.periodRange&&<div className="cat-actions">
              <button type="button" id="category-all-periods"
                onClick={()=>edit(equalRange(draft,draft.periodRange.map(String)))}>Use All Time Periods</button>
              <small>All periods · {draft.periodRange.map(compact).join(' – ')}</small>
            </div>}
            <small>These breaks stay fixed when the Time Player advances.</small>
          </div>}
          <h3>Edit Custom Breaks</h3>
          {draft.colors.map((color,i)=>{
            const labels=draft.labels;
            const inputs=draft.breaks;
            const value=Number(inputs?.[i]);
            const min=Math.min(range[0],...(inputs||[]).map(Number).filter(Number.isFinite));
            const max=Math.max(range[1],...(inputs||[]).map(Number).filter(Number.isFinite));
            return <div key={i} className="cat-row">
              <input type="color" aria-label={'Fill color '+(i+1)} value={color}
                onChange={e=>edit({colors:replace(draft.colors,i,e.target.value),scheme:'custom'})}/>
              <input aria-label={'Category label '+(i+1)} disabled={!labels}
                value={labels?.[i]??preview?.theme.legend[i]?.label??''}
                onChange={e=>edit({labels:replace(labels,i,e.target.value)})}/>
              {inputs&&i<inputs.length&&<>
                <input id={'category-break-'+i} aria-label={'Break '+(i+1)} inputMode="decimal"
                  value={inputs[i]} onChange={e=>cut(i,e.target.value)}/>
                <input type="range" aria-label={'Adjust break '+(i+1)} min={min} max={max} step="any"
                  value={Number.isFinite(value)?value:min} onChange={e=>cut(i,compact(Number(e.target.value)))}/>
              </>}
            </div>;
          })}
        </>}
        <p role="status">{loading?'Updating histogram…':notice}</p>
        {error&&<p role="alert">{error}</p>}
        <div className="cat-actions">
          <button id="category-close" onClick={onClose}>Close</button>
          <button id="category-apply" className="main-action" disabled={!ready} onClick={()=>apply()}>
            {standard?'OK':'Apply to Map'}
          </button>
        </div>
      </fieldset>
      <Distribution {...{preview,choose}} selected={state.selectedSlots} enabled={ready}/>
    </div>
  </div>;
}

export function Categories(props){
  if(props.state.facet==='classic')return <Project118 {...props}/>;
  return props.state.facet==='save'?<SaveCategories {...props}/>:<Editor {...props}/>;
}
