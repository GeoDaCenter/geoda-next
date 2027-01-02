import React,{useEffect,useMemo,useState} from 'react';
import samples from './samples.json';
import textbook from './textbook.json';
import practice from './practice.json';
import english from './textbook.en.json';
import {languages,setLanguage,useLanguage,usePlotText} from './locale.tsx';

type Lesson = [string,string,string,string,string,string,string,string[],{batch:number; sections:string[]}];
const inputs = practice as [string,number,string[],string,string][];
const entries = textbook as Lesson[];

const heading=(key: string,t:(label:string)=>string)=>{
  const [v,ch]=key.split('/');
  return t('Vol. {v} · Chapter {ch}').replace('{v}',v).replace('{ch}',ch);
};

const normalize=(v: string)=>v.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const chapterSort=(a: string,b: string)=>+a.split('/')[0]-Number(b.split('/')[0])||+a.split('/')[1]-Number(b.split('/')[1]);
const chapters=[...new Set(entries.map(([key])=>key))].sort(chapterSort);
function catalog(language: string){
  const edition=(language==='zh'?undefined:english);
  return entries.map(([key,id,msg,route,zhSteps,zhAnswer,zhNote,files,ref],index)=>{
    const [title,steps,answer,caveat]=edition?.lessons[msg as keyof typeof english.lessons]??[msg,zhSteps,zhAnswer,zhNote];
    const menu=language==='zh'?route:route.replace(' 与 ',' and ');
    const bundle=(files||[]).map(name=>inputs.find(([file])=>file===name)).filter(file=>file!==undefined);
    const search=normalize([key,id,samples[id as keyof typeof samples],msg,route,zhSteps,...(english.lessons[msg as keyof typeof english.lessons]??[]).slice(0,2),...files].join(' '));
    return {index,key,id,title,menu,steps,answer,caveat,files:bundle,search,sections:ref.sections};
  });
}
const css=`
#connect-source .lessons74{padding:0 18px 14px}
#connect-source .lessons74 .co-find{padding-inline:0;display:flex;flex-wrap:wrap}
#connect-source .lessons74 .co-find input{min-width:130px;flex:1}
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
let lastIndex:number|undefined;
export function ClassroomExercises({onSample,onPractice,onClose}: { onSample: (name: string) => void; onPractice: (name: string) => Promise<void>; onClose: () => void }){
  const language=useLanguage(),t=usePlotText();
  const exercises=useMemo(()=>catalog(language),[language]);
  const [opened,remember]=useState(lastIndex);
  const lastOpened=opened===undefined?undefined:exercises[opened];
  useEffect(()=>{
    let current=true;
    window.geo?.resumeLesson?.().then((index:number|undefined)=>{
      if(current&&index!==undefined)remember(index);
    });
    return ()=>{current=false};
  },[]);
  const [search,update]=useState('');
  const [chapter,filter]=useState('');
  const [choice,select]=useState(-1);
  const found=useMemo(()=>{
    const terms=normalize(search).trim().split(/\s+/);
    return exercises.filter(r=>(!chapter||chapter===r.key)&&terms.every((term)=>{
      const section=/^§?(\d+\.\d+(?:\.\d+)*)$/.exec(term);
      if(section)return r.sections.some(n=>n===section[1]||n.startsWith(section[1]+'.'));
      return r.search.includes(term);
    }));
  },[chapter,search,exercises]);
  const active=found.find(r=>r.index===choice)||found[0];
  function open(fn: (name: string) => void,arg: string,close=true){
    if(!active)return;
    lastIndex=active.index;
    remember(active.index);
    window.geo?.rememberLesson?.(active.index);
    if(close)onClose();
    fn(arg);
  }
  function resume(){if(!lastOpened)return;
    update('');filter(lastOpened.key);select(lastOpened.index);
    requestAnimationFrame(()=>document.querySelector('[data-key74][aria-pressed=true]')?.scrollIntoView({block:'nearest'}));
  }
  function advance(delta: number){
    const index=chapters.indexOf(active.key)+delta;
    if(!chapters[index])return;
    update('');filter(chapters[index]);select(-1);
  }
  return <>
    <style>{css}</style>
    <div className="lessons74" lang={language}>
      <div className="co-find">
        <input type="search" autoFocus placeholder={t('Section, menu, sample or variable')} aria-label={t('Find a textbook exercise')}
          value={search} onChange={e=>{update(e.target.value);select(-1)}}/>
        <select aria-label={t('Textbook chapter')} value={chapter} onChange={e=>{filter(e.target.value);select(-1)}}>
          <option value="">{t('Both volumes')}</option>
          {[1,2].map(v=><optgroup key={v} label={t('Volume {v}').replace('{v}',String(v))}>
            {chapters.filter(key=>key.startsWith(v+'/')).map(key=>
              <option key={key} value={key}>{heading(key,t)}</option>)}
          </optgroup>)}
        </select>
        <select aria-label="Language / 语言" value={language} onChange={e=>setLanguage(e.target.value)}>
          {Object.entries(languages).map(([code,label])=><option key={code} value={code}>{label}</option>)}
        </select>
      </div>
      <div className="co-grid">
        <div className="co-items" aria-label={t('Matching exercises')} key={chapter+':'+search}>
          {found.map(r=><button type="button" key={r.index} data-key74={r.key} data-file74={r.id}
            aria-pressed={r===active} onClick={()=>select(r.index)}>
            <small>{r.key} · {samples[r.id as keyof typeof samples]}</small>
            <span>{r.title}</span>
          </button>)}
          {!active&&<p role="status">{t('No exercise found. Try another chapter or a shorter search.')}</p>}
        </div>
        {active&&<div className="co-detail" data-lesson74={active.key} key={active.index}>
          <div className="heading74">{heading(active.key,t)}</div>
          <strong>{active.title}</strong>
          <p className="route74">{active.menu}</p>
          <div className="files74">
            {active.files.length?active.files.map(([name,,,menu,notes])=>
              <button type="button" key={name} data-practice74={name} title={menu+' · '+((language==='zh'?undefined:english)?.files[name as keyof typeof english.files]??notes)}
                onClick={()=>open(onPractice,name,false)}>{t('Open')} {name}</button>):
              <button type="button" data-sample74={active.id} onClick={()=>open(onSample,active.id)}>
                {t('Open')} {samples[active.id as keyof typeof samples]}
              </button>}
          </div>
          <p>{active.steps}</p>
          <small data-sections126="" style={{color:'#43677a',lineHeight:1.4}}>
            {t('Related sections')} · {active.sections.map(s=>'§'+s).join(' · ')}
          </small>
          <details><summary>{t('Check your result')}</summary>
            <p>{active.answer}</p>
            {active.caveat&&<small>{active.caveat}</small>}
          </details>
        </div>}
      </div>
    </div>
    <div className="co-bottom" style={{gap:6,display:'flex',flexWrap:'wrap'}}>
      {lastOpened&&<button type="button" data-resume126 title={exercises[lastOpened.index].title} onClick={resume}>{t('Resume')} · {lastOpened.key}</button>}
      {active&&<><button type="button" disabled={active.key===chapters[0]} data-prev126 onClick={()=>advance(-1)}>‹ {t('Previous chapter')}</button>
        <button type="button" disabled={active.key===chapters.at(-1)} data-next126 onClick={()=>advance(1)}>{t('Next chapter')} ›</button></>}
      <div role="status">{t('{count} of {total} exercises · Available offline').replace('{count}',String(found.length)).replace('{total}',String(exercises.length))}</div>
      <button type="button" onClick={onClose}>{t('Cancel')}</button>
    </div>
  </>;
}
