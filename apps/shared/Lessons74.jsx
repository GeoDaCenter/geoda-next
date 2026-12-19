import React,{useMemo,useState} from 'react';
import samples from './samples.json';
import entries from './textbook.json';
import inputs from './practice.json';

const normalize=v=>v.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const chapterSort=(a,b)=>a.split('/')[0]-b.split('/')[0]||a.split('/')[1]-b.split('/')[1];
const chapters=[...new Set(entries.map(([key])=>key))].sort(chapterSort);
const exercises=entries.map(([key,id,title,menu,steps,answer,caveat,files,ref],index)=>{
  const bundle=(files||[]).map(name=>inputs.find(([file])=>file===name));
  const search=normalize([key,id,samples[id],title,menu,steps,...bundle.map(([name])=>name)].join(' '));
  return {index,key,id,title,menu,steps,answer,caveat,files:bundle,search,sections:ref.sections};
});
const css=`
#connect-source .lessons74{padding:0 18px 14px}
#connect-source .lessons74 .co-find{padding-inline:0}
#connect-source .lessons74 .co-grid{margin:0;grid-template-columns:minmax(190px,.95fr) minmax(236px,1.2fr);gap:14px}
#connect-source .lessons74 .co-items{padding:0 2px;max-height:332px}
#connect-source .lessons74 .co-items button{display:block;text-align:left;padding:8px 9px}
#connect-source .lessons74 .co-items small{display:block;font-size:11.5px;overflow-wrap:anywhere}
#connect-source .lessons74 .co-items span{display:block;margin-top:4px}
#connect-source .lessons74 .co-detail{box-sizing:border-box;padding:11px 13px;background:#f3f8fb;border:1px solid #d8e4ec;border-radius:8px;font:13px/1.5 system-ui}
#connect-source .lessons74 .co-detail strong{font-size:16px}
#connect-source .lessons74 p{margin:0}
#connect-source .lessons74 .heading74{color:#006a70;font-size:12px;font-weight:650}
#connect-source .lessons74 summary{cursor:pointer;font-size:12px;font-weight:600;color:#12659a;margin-bottom:4px}
#connect-source .lessons74 small{display:block}
#connect-source .lessons74 .route74{color:#115673;font-weight:600}
#connect-source .lessons74 .files74{display:grid;gap:5px;border-top:1px solid #cedce5;padding-top:8px}
#connect-source .lessons74 .files74 button{justify-content:start;text-align:left;overflow-wrap:anywhere;white-space:normal;padding:6px 9px}
#connect-source .lessons74 .files74 button:first-of-type{background:#076e72;color:#fff;border-color:#076e72}
@media(max-width:560px){#connect-source .lessons74 .co-grid{grid-template-columns:1fr}#connect-source .lessons74 .co-items{max-height:150px}}
`;

// Remember the exercise only inside this toolbar session. Do not persist
// data filenames, search terms, active projects or inferred completion.
let lastOpened=null;
export function Lessons74({onSample,onPractice,onClose}){
  const [search,update]=useState('');
  const [chapter,filter]=useState('');
  const [choice,select]=useState(-1);
  const found=useMemo(()=>{
    const terms=normalize(search).trim().split(/\s+/);
    return exercises.filter(r=>(!chapter||chapter===r.key)&&terms.every(term=>{
      const section=/^§?(\d+\.\d+(?:\.\d+)*)$/.exec(term);
      if(section)return r.sections.some(n=>n===section[1]||n.startsWith(section[1]+'.'));
      return r.search.includes(term);
    }));
  },[chapter,search]);
  const active=found.find(r=>r.index===choice)||found[0];
  function open(fn,arg,close=true){
    lastOpened=active;
    if(close)onClose();
    fn(arg);
  }
  function resume(){
    update('');filter(lastOpened.key);select(lastOpened.index);
    requestAnimationFrame(()=>document.querySelector('[data-key74][aria-pressed=true]')?.scrollIntoView({block:'nearest'}));
  }
  function advance(delta){
    const index=chapters.indexOf(active.key)+delta;
    if(!chapters[index])return;
    update('');filter(chapters[index]);select(-1);
  }
  return <>
    <style>{css}</style>
    <div className="lessons74">
      <div className="co-find">
        <input type="search" autoFocus placeholder="Section, menu, sample or variable" aria-label="Find a textbook exercise"
          value={search} onChange={e=>{update(e.target.value);select(-1)}}/>
        <select aria-label="Textbook chapter" value={chapter} onChange={e=>{filter(e.target.value);select(-1)}}>
          <option value="">Both volumes</option>
          {[1,2].map(v=><optgroup key={v} label={'Volume '+v}>
            {chapters.filter(key=>key.startsWith(v+'/')).map(key=>
              <option key={key} value={key}>Vol. {v} · Chapter {key.split('/')[1]}</option>)}
          </optgroup>)}
        </select>
      </div>
      <div className="co-grid">
        <div className="co-items" aria-label="Matching exercises" key={chapter+':'+search}>
          {found.map(r=><button type="button" key={r.index} data-key74={r.key} data-file74={r.id}
            aria-pressed={r===active} onClick={()=>select(r.index)}>
            <small>{r.key} · {samples[r.id]}</small>
            <span>{r.title}</span>
          </button>)}
          {!active&&<p role="status">No exercise found. Try another chapter or a shorter search.</p>}
        </div>
        {active&&<div className="co-detail" data-lesson74={active.key} key={active.index}>
          <div className="heading74">Vol. {active.key.split('/')[0]} · Chapter {active.key.split('/')[1]}</div>
          <strong>{active.title}</strong>
          <p className="route74">{active.menu}</p>
          <div className="files74">
            {active.files.length?active.files.map(([name,,,menu,notes])=>
              <button type="button" key={name} data-practice74={name} title={menu+' · '+notes}
                onClick={()=>open(onPractice,name,false)}>Open {name}</button>):
              <button type="button" data-sample74={active.id} onClick={()=>open(onSample,active.id)}>
                Open {samples[active.id]}
              </button>}
          </div>
          <p>{active.steps}</p>
          <small data-sections126="" style={{color:'#43677a',lineHeight:1.4}}>
            Related sections · {active.sections.map(s=>'§'+s).join(' · ')}
          </small>
          <details><summary>Check your result</summary>
            <p>{active.answer}</p>
            {active.caveat&&<small>{active.caveat}</small>}
          </details>
        </div>}
      </div>
    </div>
    <div className="co-bottom" style={{gap:6,display:'flex',flexWrap:'wrap'}}>
      {lastOpened&&<button type="button" data-resume126 title={lastOpened.title} onClick={resume}>Resume · {lastOpened.key}</button>}
      {active&&<><button type="button" disabled={active.key===chapters[0]} data-prev126 onClick={()=>advance(-1)}>‹ Chapter</button>
        <button type="button" disabled={active.key===chapters.at(-1)} data-next126 onClick={()=>advance(1)}>Chapter ›</button></>}
      <div role="status">{found.length} of {exercises.length} exercises · Available offline</div>
      <button type="button" onClick={onClose}>Cancel</button>
    </div>
  </>;
}
