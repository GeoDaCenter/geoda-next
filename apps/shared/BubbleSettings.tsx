import type {MapLegendTheme} from './MapLegend.tsx';
import type {LegacyRecord} from './types.ts';
import React,{useState} from 'react';
import {PlotDialog,PrecisionDialog} from './PlotSettings.tsx';
import {legendImage,legendLabel} from './MapLegend.tsx';
import {usePlotText} from './locale.tsx';

type BubbleSettingsColor = {
  classes: number[];
  theme: {legend: BubbleSettingsLegendItem[]; method: string; field: string};
};

type BubbleSettingsOptions = {
  legendBackground?: string;
  displayDigits: number;
  scientific: boolean;
};

type BubbleSettingsLegendItem = {
  count: number;
  label: string;
  color: string;
};

type BubbleSettingsSpec = {
  theme: {field: string; legend: BubbleSettingsLegendItem[]};
  style: import('./map-palette.ts').MapStyle;
};

type BubbleSettingsStyle = {
  axisDigits: number;
  axisFixed: boolean;
  displayDigits: number;
  legendFixed?: boolean;
  scientific: boolean;
  legendBackground?: string;
};


export function categoryCodes(color: BubbleSettingsColor){
  return color.classes.map((i: number)=>color.theme.legend[i].label==='No data'?null:i+1);
}

export function legendSpec(color: Pick<BubbleSettingsColor,"theme">,options: BubbleSettingsOptions,background: string,t: (text: string) => string){
  const {theme}=color;
  const style={colors:theme.legend.map((c: BubbleSettingsLegendItem)=>c.color),background:options.legendBackground??background,
    precision:options.displayDigits,scientific:options.scientific};
  const legend=theme.legend.map((c: BubbleSettingsLegendItem)=>{
    const at=c.label.indexOf(' · ');
    const label=theme.method==='stddev'&&at>0?t(c.label.slice(0,at))+c.label.slice(at):c.label==='No data'?t(c.label):c.label;
    if(['box15','box30'].includes(theme.method))
      return {...c,label:label.replace(/^(Lower|Upper) outlier\b/,(s: string)=>t(s))};
    return {...c,label};
  });
  return {theme:{...theme,legend,mapStyle:style},style};
}
export function formattedLabel(spec: BubbleSettingsSpec,label: string){
  return legendLabel(spec.theme as MapLegendTheme,label,undefined,spec.style);
}

export function legendPng(spec: BubbleSettingsSpec,title: string){
  const canvas=legendImage({...spec.theme,field:title||spec.theme.field},spec.style);
  return new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('PNG')),'image/png'));
}

export function BubbleSettings({panel,close,style,set,scale,resize,field,rename,save,copy,background}: {
  panel: string;
  close: () => void;
  style: BubbleSettingsStyle;
  set: (patch: LegacyRecord) => void;
  scale: number;
  resize: (index: number) => void;
  field: string;
  rename: (name: string) => void;
  save: () => void;
  copy: () => void;
  background: string;
}){
  const t=usePlotText();
  const [include,check]=useState(true);
  if(panel==='axes')return <PrecisionDialog axes digits={style.axisDigits} fixed={style.axisFixed}
    apply={(axisDigits,axisFixed)=>set({axisDigits,axisFixed})} close={close}/>;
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
