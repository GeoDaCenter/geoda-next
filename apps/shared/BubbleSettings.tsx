import type {ModelResult} from './types.ts';
import React,{useState} from 'react';
import {PlotDialog,PrecisionDialog} from './PlotSettings.tsx';
import {legendImage,legendLabel} from './Map33.tsx';
import {usePlotText} from './locale.tsx';

export function categoryCodes(color: ModelResult){
  return color.classes.map((i: number)=>color.theme.legend[i].label==='No data'?null:i+1);
}

export function legendSpec(color: ModelResult,options: ModelResult,background: string,t: (text: string) => string){
  const {theme}=color;
  const style={colors:theme.legend.map((c: ModelResult)=>c.color),background:options.legendBackground??background,
    precision:options.displayDigits,scientific:options.scientific};
  const legend=theme.legend.map((c: ModelResult)=>{
    const at=c.label.indexOf(' · ');
    const label=theme.method==='stddev'&&at>0?t(c.label.slice(0,at))+c.label.slice(at):c.label==='No data'?t(c.label):c.label;
    if(['box15','box30'].includes(theme.method))
      return {...c,label:label.replace(/^(Lower|Upper) outlier\b/,(s: string)=>t(s))};
    return {...c,label};
  });
  return {theme:{...theme,legend,mapStyle:style},style};
}
export function formattedLabel(spec: ModelResult,label: string){
  return legendLabel(spec.theme,label,undefined,spec.style);
}

export function legendPng(spec: ModelResult,title: string){
  const canvas=legendImage({...spec.theme,field:title||spec.theme.field},spec.style);
  return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('PNG')),'image/png'));
}

export function BubbleSettings({panel,close,style,set,scale,resize,field,rename,save,copy,background}: {
  panel: any;
  close: () => void;
  style: ModelResult;
  set: (...args: any[]) => any;
  scale: number;
  resize: (...args: any[]) => any;
  field: string;
  rename: (...args: any[]) => any;
  save: (...args: any[]) => any;
  copy: any;
  background: any;
}){
  const t=usePlotText();
  const [include,check]=useState(true);
  if(panel==='axes')return <PrecisionDialog axes digits={style.axisDigits} fixed={style.axisFixed}
    apply={(axisDigits: ModelResult,axisFixed: ModelResult)=>set({axisDigits,axisFixed})} close={close}/>;
  const title=t(({size:'Bubble Size Adjust Dialog',categories:'Save Categories',legend:'Legend Options'} as Record<string, string>)[panel]);
  return <PlotDialog title={title} close={close}>
    <form onSubmit={e=>{e.preventDefault();if(panel==='categories')save();close()}}>
      <strong>{title}</strong>
      {panel==='size'&&<>
        <label>{t('Small')}<input type="range" style={{width:'65%'}} min=".05" max={Math.max(1.8,scale)} step=".01"
          aria-label={t('Adjust Bubble Size')} data-bubble-scale="" value={scale} onChange={e=>resize(+e.target.value)}/>{t('Large')}</label>
        <output>{Math.round(scale*100)}%</output>
      </>}
      {panel==='categories'&&<>
        <label><input type="checkbox" checked={include} onChange={e=>check(e.target.checked)}/>{t('Categories')}</label>
        <label>{t('Variable Name')}<input data-save-name="" type="text" required maxLength={128} value={field}
          onChange={e=>rename(e.target.value)}/></label>
      </>}
      {panel==='legend'&&<>
        <label>{t('Set Display Precision')}<select data-legend-digits="" value={style.displayDigits}
          onChange={e=>set({displayDigits:+e.target.value})}>{Array.from({length:10},(_,i)=><option key={i}>{i}</option>)}</select></label>
        {style.legendFixed!=null&&<label><input type="checkbox" data-legend-fixed="" checked={style.legendFixed}
          disabled={style.scientific} onChange={e=>set({legendFixed:e.target.checked})}/>{t('Always using fixed-point notation')}</label>}
        <label><input type="checkbox" checked={style.scientific} onChange={e=>set({scientific:e.target.checked})}/>{t('Use Scientific Notation')}</label>
        <label>{t('Legend Background Color')}<input type="color" value={style.legendBackground??background}
          onChange={e=>set({legendBackground:e.target.value})}/></label>
        <button type="button" data-copy-legend="" onClick={copy}>{t('Copy Legend To Clipboard')}</button>
      </>}
      <footer>
        {panel==='size'&&<button data-size-reset="" type="button" onClick={()=>resize(1)}>{t('Reset')}</button>}
        {panel==='categories'&&<button type="button" onClick={close}>{t('Close')}</button>}
        <button type="submit" disabled={panel==='categories'&&(!include||!field.trim())}>{t(panel==='categories'?'OK':'Close')}</button>
      </footer>
    </form>
  </PlotDialog>;
}
