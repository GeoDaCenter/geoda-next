import type {LegacyRecord} from './types.ts';
import React,{useLayoutEffect,useRef,useState} from 'react';
import {usePlotText} from './locale.tsx';
import {registerLisaMap} from './lisa-image.ts';
import {copyPng} from './MapLegend.tsx';

type PlotSettingsSettings = {
  span: number;
  iterations: number;
  delta: number;
};


export const smoothDefaults={span:.2,iterations:5,delta:.02};

export function PlotDialog({title,close,children,className=''}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  const ref=useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{
    const d=ref.current!;
    d.showModal();
    d.querySelector<HTMLElement>('input,select')?.focus();
    return ()=>d.close();
  },[]);
  return <dialog ref={ref} className={'plot-settings '+className} aria-label={title}
    onCancel={e=>{e.preventDefault();close()}} onContextMenu={e=>e.stopPropagation()}
    onKeyDown={e=>e.stopPropagation()}>
    <style>{`
      .xp-root dialog.plot-settings{position:fixed;inset:0;margin:auto;border:none;padding:0;border-radius:10px;
        background:#fff;color:#173a55;width:min(335px,92vw);max-height:92vh;overflow:auto;
        box-shadow:0 10px 42px #18364f35;font:13px system-ui}
      .xp-root dialog.plot-settings::backdrop{background:#19334c30}
      .xp-root .plot-settings form{display:grid;gap:13px;padding:18px;background:white}
      .xp-root .plot-settings strong{font-size:16px}
      .xp-root .plot-settings label{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
      .xp-root .plot-settings label:has(input[type=checkbox]){justify-content:start}
      .xp-root .plot-settings select{max-width:none;width:100%;height:auto;padding:4px}
      .xp-root .plot-settings input[type=number]{width:100px;border:1px solid #bfd1df;border-radius:5px;padding:6px}
      .xp-root .plot-settings footer{display:flex;justify-content:flex-end;flex-wrap:wrap;gap:6px}
      .xp-root .plot-settings button[type=submit]{background:#047568;border-color:#047568;color:white}
      .xp-root .plot-settings p{margin:0;font-size:12px;line-height:1.45}
    `}</style>
    {children}
  </dialog>;
}

export function PrecisionDialog({axes,digits,fixed,max=9,apply,close}: {
  axes?: boolean;
  digits: number;
  fixed: boolean;
  max?: number;
  apply: (digits: number, fixed: boolean) => void;
  close: () => void;
}){
  const t=usePlotText();
  const title=t(axes?'Set Display Precision on Axes':'Set Display Precision');
  return <PlotDialog title={title} close={close}>
    <form onSubmit={e=>{
      e.preventDefault();
      const fields=e.currentTarget.elements;
      apply((fields.namedItem('digits') as HTMLInputElement).valueAsNumber,
        (fields.namedItem('fixedPoint') as HTMLInputElement).checked);
      close();
    }}>
      <strong>{title}</strong>
      <label>{t('Decimal places')}<input aria-label={title} name="digits" defaultValue={digits}
        type="number" min={0} max={max} step={1} required/></label>
      <label><input name="fixedPoint" type="checkbox" defaultChecked={fixed}/>{t('Always using fixed-point notation')}</label>
      <footer><button type="button" onClick={close}>{t('Close')}</button><button type="submit">{t('OK')}</button></footer>
    </form>
  </PlotDialog>;
}

export function LowessDialog({settings,apply,close}: { settings: PlotSettingsSettings; apply: (patch: typeof smoothDefaults) => void; close: () => void }){
  const t=usePlotText(),[help,show]=useState(false);
  const title=t('LOWESS Smoother Parameters');
  const [draft,edit]=useState(settings);
  return <PlotDialog title={title} close={close}>
    <form onSubmit={e=>{
      e.preventDefault();
      apply({span:+draft.span,iterations:+draft.iterations,delta:+draft.delta});
      close();
    }}>
      <strong>{title}</strong>
      {([['span','Bandwidth',.01,1,'any'],['iterations','Iterations',0,10,1],['delta','Delta Factor',.01,1,'any']] as const).map(
        ([id,label,min,max,step])=><label key={id}>{t(label)}
          <input type="number" name={id} aria-label={t(label)} required value={draft[id]} {...{min,max,step}}
            onChange={e=>edit({...draft,[id]:e.target.value})}/>
        </label>)}
      {help&&<p>{t('Bandwidth sets the fraction of neighbors. Iterations reduce the influence of outliers. Delta controls interpolation between fits.')}</p>}
      <footer>
        <button type="button" aria-expanded={help} onClick={()=>show(!help)}>{t('Help')}</button>
        <button type="button" data-lowess-reset="" onClick={()=>edit(smoothDefaults)}>{t('Reset')}</button>
        <button type="button" onClick={close}>{t('Cancel')}</button>
        <button type="submit">{t('Apply')}</button>
      </footer>
    </form>
  </PlotDialog>;
}

// Use the same PNG encoder as Copy and Save. Tools return image data,
// never write the system clipboard. Scope reads to a live study window.
type RenderPlot = (part: string, size: {width: number; height: number; dpi: number}, layout?: LegacyRecord) => Blob | Promise<Blob> | undefined;

export function usePlotPng(epoch: number|string,owner: number,ready: boolean,render: RenderPlot,renderBmp?: RenderPlot,renderSvg?: RenderPlot){
  useLayoutEffect(()=>{
    if(!ready||owner==null)return;
    return registerLisaMap(epoch+'/'+owner,'plot',{
      async read({part,size,format,layout}: { part: string; size: {width: number; height: number; dpi: number}; format: string; layout: LegacyRecord }){
        const bmp=format==='bmp',svg=format==='svg';
        const draw=svg?renderSvg:bmp?renderBmp:render;
        const blob=await draw?.(part,size,layout);
        if(blob?.type!==(svg?'image/svg+xml':bmp?'image/bmp':'image/png')||blob.size<(bmp?54:33)||blob.size>16*1024*1024)
          throw Error('Plot must be an image up to 16 MiB.');
        let width,height;
        if(svg){
          const header=await blob.slice(0,160).text();
          const dimensions=header.match(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="(\d+)" height="(\d+)"/);
          width=Number(dimensions?.[1]);
          height=Number(dimensions?.[2]);
        }else{
          const header=new DataView(await blob.slice(0,26).arrayBuffer());
          const valid=bmp?header.getUint16(0)===0x424d:header.getUint32(0)===0x89504e47;
          if(valid){
            width=bmp?header.getUint32(18,true):header.getUint32(16);
            height=bmp?header.getUint32(22,true):header.getUint32(20);
          }
        }
        if(!width||!height||width*height>25000000)
          throw Error('Plot must be an image of at most 25 megapixels.');
        const base64=await new Promise((resolve,reject)=>{
          const reader=new FileReader();
          reader.onload=()=>resolve((reader.result as string).split(',')[1]);
          reader.onerror=()=>reject(reader.error);
          reader.readAsDataURL(blob);
        });
        return {mimeType:blob.type,width,height,base64};
      }
    });
  });
}

export async function plotImage(copy: boolean,file: Blob | Promise<Blob>,epoch: string | number,title: string | null,extension='png'){
  if(window.study?.savePlot){
    const bytes=new Uint8Array(await (await file).arrayBuffer());
    if(copy)return window.study.copyImage(bytes);
    return window.study.savePlot({bytes,name:title,extension,epoch});
  }
  if(copy)return copyPng(file);
  const a=document.createElement('a');
  a.download=title+'.'+extension;
  a.href=URL.createObjectURL(await file);
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
