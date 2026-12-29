import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord} from './types.ts';
import React,{useState} from 'react';
import {usePlotText} from './locale.tsx';

type TextReportMenu = {
  top: number;
  left: number;
  value: string;
};


// CJK labels occupy two cells in the monospace text export.
export const pad=(s:string,width:number,right=false)=>{
  const cells=Array.from(s).reduce((n,c)=>n+(/[\u2e80-\u9fff\uf900-\ufaff\uff01-\uff60]/.test(c)?2:1),0);
  const spaces=' '.repeat(Math.max(0,width-cells));
  return right?spaces+s:s+spaces;
};

export async function saveReport(text: string,epoch: number|string,name: string,t: (text: string) => string){
  if(window.study?.saveReport){
    const result=await window.study.saveReport({epoch,name,bytes:new TextEncoder().encode(text),extension:'txt'});
    if(result==='Canceled')return '';
  }else{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
    a.download=name+'.txt';
    try{a.click()}finally{setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
  }
  return t(window.study?'Saved':'Download requested for')+' '+name+'.txt';
}

export function ReportTextArea({title,name,text,epoch,height=175,selectAttrs,saveRef}: {
  title: string;
  name: string;
  text: string;
  epoch: number|string;
  height?: number | string;
  selectAttrs?: LegacyRecord;
  saveRef?: React.RefObject<HTMLButtonElement | null>;
}){
  const t=usePlotText(),area=React.useRef<HTMLTextAreaElement>(null);
  const [menu,show]=useState(false),[busy,wait]=useState(false),[notice,message]=useState('');
  const select=()=>{area.current?.focus();area.current?.select();show(false)};
  async function copy(){
    const {selectionStart:a,selectionEnd:b}=area.current!;
    try{await navigator.clipboard.writeText(text.slice(a,b)||text);show(false);message(t('Copied'))}
    catch{select()}
  }
  async function save(){
    if(saveRef?.current)saveRef.current.closest('details')!.open=true;
    show(false);wait(true);message('');
    try{message(await saveReport(text,epoch,name,t))}
    catch(e){message(t(errorMessage(e)))}
    finally{wait(false)}
  }
  return <div data-text-log="" onKeyDown={e=>{if(e.key==='Escape'&&menu){e.stopPropagation();show(false)}}}>
    <div className="abar" role="group" aria-label={t('Report')}>
      <button type="button" ref={saveRef} data-save-report="" disabled={busy} onClick={save}>{t('Save Results as Text')}</button>
      <button type="button" onClick={copy}>{t('Copy')}</button>
      {menu&&<><button type="button" data-select-report="" {...selectAttrs} onClick={select}>{t('Select All')}</button>
        <button type="button" onClick={()=>show(false)}>{t('Cancel')}</button></>}
      <span role="status">{notice}</span>
    </div>
    <textarea ref={area} aria-label={title} readOnly value={text}
      onContextMenu={e=>{e.preventDefault();e.stopPropagation();show(true)}}
      style={{width:'100%',height,whiteSpace:'pre',fontFamily:'ui-monospace,monospace',tabSize:14}}/>
  </div>;
}

export function TextReport({text,epoch,name,saveAttrs,...attrs}: {
  text: string;
  epoch: number|string;
  name: string;
  saveAttrs?: LegacyRecord;
  [prop: string]: unknown;
}){
  const t=usePlotText();
  const [notice,message]=useState(''),[busy,setBusy]=useState(false),[menu,place]=useState<TextReportMenu | null>(null);
  async function save(){
    setBusy(true);message('');
    try{
      message(await saveReport(text,epoch,name,t));
    }catch(e){message(t(errorMessage(e)))}finally{setBusy(false)}
  }
  async function copy(value: string){
    place(null);
    try{await navigator.clipboard.writeText(value);message(t('Copied'))}catch(e){message(errorMessage(e))}
  }
  function context(e: React.MouseEvent<HTMLElement | SVGElement>){
    e.preventDefault();e.stopPropagation();
    const node=e.currentTarget,box=node.parentElement,rect=box!.getBoundingClientRect();
    const selection=window.getSelection();
    const part=selection&&node.contains(selection.anchorNode)&&node.contains(selection.focusNode)&&selection.toString();
    place({value:part||text,
      top:box!.scrollTop+Math.max(0,Math.min(e.clientY-rect.top,rect.height-42)),
      left:box!.scrollLeft+Math.max(0,Math.min(e.clientX-rect.left,rect.width-104))});
  }
  return <article {...attrs} className="xp-root" style={{height:'100%',overflow:'auto',position:'relative'}}
    onClick={()=>place(null)} onKeyDown={e=>{if(e.key==='Escape')place(null)}}>
    <div className="xp-row" style={{display:'flex',gap:8,padding:10,position:'sticky',top:0,background:'Canvas',color:'CanvasText'}}>
      <button data-copy-report="" onClick={()=>copy(text)}>{t('Copy report')}</button>
      <button {...saveAttrs} data-save-report="" onClick={save} disabled={busy}>{t('Save Regression Results')}</button>
      <span role="status">{notice}</span>
    </div>
    <pre style={{userSelect:'text',font:'13px/1.5 ui-monospace,monospace',margin:14}} onContextMenu={context}>{text}</pre>
    {menu&&<button data-copy-selection="" autoFocus style={{position:'absolute',top:menu.top,left:menu.left,minWidth:92,padding:6}}
      onClick={()=>copy(menu.value)} onBlur={()=>place(null)}>{t('Copy')}</button>}
  </article>;
}
