import React,{useState} from 'react';
import {dimensions} from './map-image.ts';
import {PlotDialog} from './PlotSettings.tsx';
import {usePlotText} from './locale.tsx';

// Use the SVG's native aspect ratio rather than the size of its CSS container.
// Round only when rendering a physical length or converting to integer pixels.
export function plotDimensions(box: {width:number; height:number},{width,height,dpi=300}: {width?:number; height?:number; dpi?:number}={}){
  if(width!=null&&height!=null)throw Error('Supply either width or height to preserve the plot aspect ratio.');
  const ratio=box.height/box.width;
  const size=height!=null?{width:Math.floor(height/ratio+1e-9),height,dpi}:
    {width:width??1000,height:Math.floor((width??1000)*ratio+1e-9),dpi};
  if(!dimensions(size))throw Error('Check image size and resolution.');
  return size;
}

export function ImageDimensions({box,close,save,initialWidth=1000,children}: {
  box: {width: number;height: number;[key: string]: unknown};
  close: () => void;
  save: (size:{width: number; height: number; dpi: number}) => void;
  initialWidth?: number;
  children?: React.ReactNode;
}){
  const t=usePlotText(),title=t('Image Dimension Settings');
  const [unit,setUnit]=useState('pixels'),[dpi,setDpi]=useState('300');
  const [draft,edit]=useState<{side:string; value:string; exact?:number}>({side:'width',value:String(initialWidth)});
  const {side,value,exact}=draft;
  const factor=(u: string)=>u==='pixels'?1:Number(dpi)/(u==='mm'?25.4:1);
  const length=(v: number,u: string)=>u==='pixels'?String(Math.floor(v+1e-9)):String(+(v/factor(u)).toFixed(2));
  const pixels=(exact??Number(value))*factor(unit);
  const validDpi=Number.isInteger(+dpi)&&+dpi>=36&&+dpi<=2400;
  const companion=pixels*(side==='width'?box.height/box.width:box.width/box.height);
  const other=validDpi&&value!==''?length(companion,unit):'';
  let size: ReturnType<typeof plotDimensions> | undefined;
  try{size=plotDimensions(box,{[side]:Math.floor(pixels+1e-9),dpi:+dpi})}catch{}
  const input=(key: string)=><label>{t(key==='width'?'Width':'Height')}
    <input type="number" data-image-side={key} min={0} step={unit==='pixels'?1:'any'} required
      value={side===key?value:other} onChange={e=>edit({side:key,value:e.target.value})}/>
  </label>;
  return <PlotDialog title={title} close={close} className="image-dimensions">
    <style>{`
      :is(.atool,.pairs23,.lisa-layout,.wm22,.cat-chart) dialog.image-dimensions{border:1px solid #b3c6d3;border-radius:10px;width:min(355px,92vw);padding:18px;color:inherit}
      :is(.atool,.pairs23,.lisa-layout,.wm22,.cat-chart) dialog.image-dimensions form{display:grid;gap:12px;padding:0;margin:0;border:0;max-height:85vh;overflow:auto}
      :is(.atool,.pairs23,.lisa-layout,.wm22,.cat-chart) dialog.image-dimensions label{display:flex;width:100%;max-width:none;justify-content:space-between;align-items:center;margin:0}
      :is(.atool,.pairs23,.lisa-layout,.wm22,.cat-chart) dialog.image-dimensions label :is(select,input){width:126px;margin:0}
      :is(.atool,.pairs23,.lisa-layout,.wm22,.cat-chart) dialog.image-dimensions footer{display:flex;gap:8px;justify-content:flex-end}
    `}</style>
    <form onSubmit={e=>{e.preventDefault();if(size){save(size);close()}}}>
      <strong>{title}</strong>
      <label>{t('Units')}<select data-image-units="" value={unit} disabled={!validDpi} onChange={e=>{
        const u=e.target.value;
        edit({side,value:value===''?'':length(pixels,u),exact:value===''||u==='pixels'?undefined:pixels/factor(u)});setUnit(u);
      }}>{['pixels','inches','mm'].map(u=><option key={u} value={u}>{t(u)}</option>)}</select></label>
      {input('width')}{input('height')}
      <label>{t('Resolution (dpi)')}<input type="number" data-image-dpi="" min={36} max={2400} required
        value={dpi} onChange={e=>setDpi(e.target.value)}/></label>
      {children}
      <output>{size?size.width+' × '+size.height+' '+t('pixels'):t('Use 100–10,000 pixels per side, up to 25 MP and 36–2400 dpi.')}</output>
      <footer><button type="button" onClick={close}>{t('Close')}</button>
        <button type="submit" disabled={!size}>{t('OK')}</button></footer>
    </form>
  </PlotDialog>;
}
