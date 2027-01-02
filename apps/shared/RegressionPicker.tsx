import React,{useEffect,useRef,useState} from 'react';
import {matchingModels,modelGroups,modelNames,modelNote,type RegressionModel} from './regressionCatalog.ts';
import {usePlotText} from './locale.tsx';

const paths={
  search:'M16 16l5 5 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0',
  chart:'M3 3v18h18 M6 16l14-11 M6 11h1 M11 15h1 M15 5h1 M18 12h1',
  down:'M6 9l6 6 6-6',
  close:'M6 6l12 12M6 18L18 6',
  sliders:'M3 6h6m4 0h8M3 12h12m4 0h2M3 18h3m4 0h11M9 4v4h4V4ZM15 10v4h4v-4ZM6 16v4h4v-4Z',
  run:'M6 4l13 8-13 8Z',
  check:'M4 12l5 5L20 6',
  grid:'M3 3h18v18H3zM3 9h18M9 3v18M15 3v18M3 15h18'
};
export function RegIcon({name,size=16}:{name:keyof typeof paths;size?:number}){
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill={name==='run'?'currentColor':'none'}
    stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>;
}
export function RegressionPicker({current,choose,close}:{
  current:string;choose:(model:RegressionModel)=>void;close:()=>void;
}){
  const t=usePlotText();
  const [query,search]=useState(''),[group,filter]=useState('');
  const dialog=useRef<HTMLDialogElement>(null),results=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    el.querySelector('input')?.focus();
    return ()=>el.close();
  },[]);
  useEffect(()=>{results.current?.scrollTo(0,0)},[query,group]);
  const groups=matchingModels(query,group,t);
  return <dialog className="reg-picker" ref={dialog} aria-labelledby="reg-picker-title" onCancel={close}
    onClick={e=>{if(e.target===dialog.current)close()}}>
    <div className="reg-picker-content">
      <div className="reg-line"><strong id="reg-picker-title">{t('Choose a model')}</strong>
        <button className="reg-icon" aria-label={t('Close')} onClick={close}><RegIcon name="close"/></button></div>
      <label className="reg-search"><RegIcon name="search"/>
        <input type="search" aria-label={t('Search models')} placeholder={t('Search models')+' · OLS, SLX, GMM…'} value={query}
          onChange={e=>{search(e.target.value);filter('')}}
          onKeyDown={e=>{
            if(e.key==='Enter'&&groups[0]){e.preventDefault();choose(groups[0].models[0]!)}
            if(e.key==='ArrowDown')results.current?.querySelector('button')?.focus();
          }}/></label>
      <div className="reg-library">
        <nav aria-label={t('Models')}>{['',...modelGroups.map(g=>g.title)].map(name=>
          <button key={name} aria-pressed={name===group} onClick={()=>{filter(name);search('')}}>{t(name||'All models')}</button>)}
        </nav>
        <div className="reg-matches" ref={results}>
          {!groups.length&&<p>{t('No matching models')}</p>}
          {groups.map(g=><section key={g.title}><h3>{t(g.title)}</h3>
            {g.models.map(id=><button data-reg-model={id} key={id} aria-pressed={current===id} onClick={()=>choose(id)}>
              <span>{t(modelNames[id])}{['ols','slx'].includes(id)&&' ('+id.toUpperCase()+')'}
                {modelNote(id)&&<small>{t(modelNote(id))}</small>}</span>
              {current===id&&<RegIcon name="check"/>}
            </button>)}
          </section>)}
        </div>
      </div>
    </div>
  </dialog>;
}
