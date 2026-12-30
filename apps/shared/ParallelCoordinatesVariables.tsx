import type {LegacyRecord, StudyData} from './types.ts';
import {periodLabel,expandedColumns} from './periods.ts';
import React,{useLayoutEffect,useMemo,useRef,useState} from 'react';

import {usePlotText} from './locale.tsx';

const css=`
.m20 .pcp68{width:min(565px,94vw);max-width:95vw;max-height:92vh;overflow:auto;
  border:1px solid #bfd2db;border-radius:11px;box-shadow:0 12px 50px #1234;
  padding:18px;font:13px system-ui;color:#173f60}
.m20 .pcp68::backdrop{background:#142e4642}
.m20 .pcp68 h2{margin:0;font:650 18px system-ui}
.m20 .pcp68 p{margin:7px 0 13px;color:#536f85;font-size:12px}
.m20 .pcp68 section{display:grid;grid-template-columns:1fr 40px 1fr;align-items:center;gap:10px}
.m20 .pcp68 label,.m20 .pcp68 section div{display:grid;gap:6px;font-weight:600;min-width:0}
.m20 .pcp68 select{max-width:none;width:100%;height:clamp(116px,44vh,260px);
  font:13px system-ui;border:1px solid #bccfdd;border-radius:6px;padding:3px;background:#f9fcff}
.m20 .pcp68 option{padding:3px 6px;border-radius:3px}
.m20 .pcp68 option:checked{background:#137974;color:white}
.m20 .pcp68 button{padding:5px 8px}
.m20 .pcp68 button:disabled{opacity:.45;cursor:default}
.m20 .pcp68 footer{display:flex;align-items:center;gap:6px;margin-top:12px}
.m20 .pcp68 footer output{margin-right:auto;font-size:12px;color:#4e657e}
.m20 .pcp68 footer button{min-width:66px}
.m20 .pcp68 button[type=submit]{border-color:#077672;background:#077672;color:white}
`;
import {pcpLimit} from './view-state.ts';
export function ParallelCoordinatesVariables({time,data,columns,initial,cancel,apply}: {
  time: LegacyRecord;
  data: StudyData;
  columns: string[];
  initial: string[];
  cancel: () => void;
  apply: (fields: string[]) => void;
}){
  const t=usePlotText();
  const modal=useRef<HTMLDialogElement>(null);
  const [sides,update]=useState<string[][]>(()=>[expandedColumns(columns,time).filter((c: string)=>!initial.includes(c)),initial]);
  const [marked,mark]=useState<string[][]>([[],[]]);
  const chosen=sides[1];
  const valid=useMemo(()=>{
    if(chosen.length<2||chosen.length>pcpLimit)return 0;
    const cols=chosen.map((f: string)=>data.columns[f]);
    let n=0;
    for(let i=0;i<data.keys.length;i++)if(cols.every((col)=>Number.isFinite(col[i])))n++;
    return n;
  },[chosen,data]);
  useLayoutEffect(()=>{
    const node=modal.current!;
    node.showModal();
    return ()=>node.close();
  },[]);
  function transfer(from: number,items=marked[from]){
    if(!items.length)return;
    const rest=sides[from].filter((f: string)=>!items.includes(f));
    const added=sides[1-from].concat(items);
    update(from?[added,rest]:[rest,added]);
    mark([[],[]]);
  }
  function list(index: number,label: string){
    return <label>{t(label)} · {sides[index].length}
      <select multiple size={10} data-pcp-list={index} aria-label={t(label)} value={marked[index]} autoFocus={!index}
        onChange={e=>{
          const next=marked.slice();
          next[index]=Array.from(e.target.selectedOptions,o=>o.value);
          mark(next);
        }}
        onDoubleClick={e=>transfer(index,(e.target as HTMLOptionElement).tagName==='OPTION'?[(e.target as HTMLOptionElement).value]:marked[index])}
        onKeyDown={e=>{
          if(e.key==='Enter'||e.key===(index?'ArrowLeft':'ArrowRight')){
            e.preventDefault();transfer(index);
          }
        }}>
        {sides[index].map((f: string)=><option key={f} value={f}>{periodLabel(time,f)}</option>)}
      </select>
    </label>;
  }
  return <dialog className="pcp68" data-variables40="pcp" ref={modal} aria-label={t('Parallel Coordinate Plot')}
    onCancel={e=>{e.preventDefault();cancel()}} onContextMenu={e=>e.stopPropagation()}>
    <style>{css}</style>
    <form onSubmit={e=>{e.preventDefault();if(valid)apply(chosen)}}>
      <h2>{t('Parallel Coordinate Plot')}</h2>
      <p>{data.name} · {t('Double-click or use the arrows to include at least two numeric variables.')}</p>
      <section>
        {list(0,'Exclude')}
        <div>{([['Include all',0,true,'»'],['Include selected',0,false,'›'],['Exclude selected',1,false,'‹'],['Exclude all',1,true,'«']] as const)
          .map(([label,from,all,icon])=>{
            const items=all?sides[from]:marked[from];
            return <button key={label} type="button" data-transfer={label} aria-label={t(label)} title={t(label)} disabled={!items.length}
              onClick={()=>transfer(from,items)}>{icon}</button>;
          })}</div>
        {list(1,'Include')}
      </section>
      <footer>
        <output data-usable={valid}>{chosen.length<2?t('Select at least two variables.'):
          chosen.length>pcpLimit?t('Maximum number of axes')+' '+pcpLimit:valid?valid.toLocaleString()+' '+t('complete observations'):t('No complete observations.')}</output>
        <button type="button" data-variable-cancel="" onClick={cancel}>{t('Close')}</button>
        <button type="submit" data-variable-ok="" disabled={!valid}>{t('OK')}</button>
      </footer>
    </form>
  </dialog>
}
