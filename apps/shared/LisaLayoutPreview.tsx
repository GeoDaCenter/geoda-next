import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord} from './types.ts';
import React,{useMemo,useRef,useState} from 'react';
import {PlotDialog,plotImage} from './PlotSettings.tsx';
import {ImageDimensions} from './ImageDimensions.tsx';
import {placeLegend,svg,uri} from './image33.mjs';
import {layoutDefaults,layoutImage} from './lisa-layout.mjs';
import {usePlotText} from './locale.tsx';

export type LisaLayoutPreviewScene = {
  legend: (arg1: unknown) => {width: number; height: number; body: number};
  body: (arg1: unknown) => void;
  size: LegacyRecord;
};

type LisaLayoutPreviewDrag = {
  id: number;
  x: number;
  y: number;
  px: number;
  py: number;
  dx: number;
  dy: number;
};


const clamp=(n: number)=>Math.max(0,Math.min(1,n));
export function LisaLayoutPreview({scene,close,epoch,type,plotTitle,vector=false,mapTitle=false}: {
  scene: LisaLayoutPreviewScene;
  close: () => void;
  epoch: number|string;
  type?: string;
  plotTitle?: string | null;
  vector?: boolean;
  mapTitle?: boolean;
}){
  const t=usePlotText(),drag=useRef<LisaLayoutPreviewDrag>(null);
  const [o,edit]=useState(()=>({...layoutDefaults,...scene.size}));
  const [format,select]=useState('png');
  const [size,resize]=useState(false);
  const [busy,wait]=useState(false);
  const [error,warn]=useState('');
  const update=(next: LegacyRecord)=>edit((prev)=>({...prev,...next}));
  const preview=useMemo(()=>uri(svg(o.width,o.height,scene.body(o))),[scene,o.width,o.height]);
  const legend=scene.legend(o.transparent);
  const {left,top,w,h}=placeLegend(legend,o);
  function move(e: React.PointerEvent<HTMLElement | SVGElement>){
    if(drag.current?.id!==e.pointerId)return;
    const {x,y,px,py,dx,dy}=drag.current;
    update({x:clamp(x+(e.clientX-px)/dx),y:clamp(y+(e.clientY-py)/dy)});
  }
  function key(e: React.KeyboardEvent){
    const delta={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
    if(!delta)return;
    e.preventDefault();
    const step=e.shiftKey ? .1 : .01;
    update({x:clamp(o.x+delta[0]*step),y:clamp(o.y+delta[1]*step)});
  }
  async function save(dimensions: LegacyRecord){
    resize(false);wait(true);warn('');
    try{
      const image=await layoutImage(scene,{...o,...dimensions},format);
      const name=type==='matches'?'Local Neighbor Match Map':type==='cluster'?'LISA Cluster Map':'LISA Significance Map';
      if(plotTitle){
        if(await plotImage(false,image,epoch,plotTitle,format)==='Canceled')return;
      }else if(window.study?.saveLisa){
        const bytes=new Uint8Array(await image.arrayBuffer());
        if(await window.study.saveLisa({epoch,bytes,name,extension:format})==='Canceled')return;
      }else{
        const a=document.createElement('a');
        a.download=name+'.'+format;
        a.href=URL.createObjectURL(image);a.click();
        setTimeout(()=>URL.revokeObjectURL(a.href),3000);
      }
      close();
    }catch(e){warn(errorMessage(e))}
    finally{wait(false)}
  }
  const title=t(plotTitle&&!mapTitle?'Canvas Layout Preview':'Map Layout Preview');
  return <PlotDialog className="lisa-layout" title={title} close={()=>!busy&&close()}>
    <style>{`
      .xp-root dialog.lisa-layout{width:min(800px,94vw);padding:16px;box-sizing:border-box}
      .lisa-layout .layout-frame{position:relative;margin:14px auto;width:min(100%,77vh);outline:1px dashed #71909f}
      .lisa-layout .layout-frame img{display:block;width:100%;height:auto;pointer-events:none}
      .lisa-layout .layout-frame button{position:absolute;padding:0;border:0;background:transparent;cursor:move;touch-action:none;outline:1px dashed #52677c}
      .lisa-layout .layout-frame button:focus-visible{outline:2px solid #148b88}
      .lisa-layout .layout-settings{display:flex;flex-wrap:wrap;align-items:center;gap:10px 20px;border:0;padding:0}
      .lisa-layout .layout-settings select{width:auto}
      .lisa-layout .layout-settings input[type=range]{width:108px}
      .lisa-layout .layout-settings footer{margin-left:auto}
    `}</style>
    <strong>{title}</strong>
    <div className="layout-frame" style={{maxWidth:(59*o.width/o.height)+'vh'}}>
      <img alt={title} src={preview}/>
      {o.show&&<button type="button" aria-label={t('Move legend')} data-layout-legend="" disabled={busy}
        style={{left:left/o.width*100+'%',top:top/o.height*100+'%',width:w/o.width*100+'%'}}
        onKeyDown={key} onPointerDown={e=>{
          const el=e.currentTarget,r=el.parentElement!.getBoundingClientRect(),box=el.getBoundingClientRect();
          el.setPointerCapture(e.pointerId);
          drag.current={id:e.pointerId,x:o.x,y:o.y,px:e.clientX,py:e.clientY,dx:r.width-box.width,dy:r.height-box.height};
        }} onPointerMove={move} onLostPointerCapture={()=>{drag.current=null}}>
        <img alt="" src={uri(svg(legend.width,legend.height,legend.body))}/>
      </button>}
    </div>
    <fieldset className="layout-settings" disabled={busy}>
      <label><input type="checkbox" data-layout-show="" checked={o.show} onChange={e=>update({show:e.target.checked})}/>{t('Show Legend')}</label>
      <label><input type="checkbox" data-layout-transparent="" disabled={!o.show} checked={o.transparent}
        onChange={e=>update({transparent:e.target.checked})}/>{t('Use Transparent Legend Background')}</label>
      <label>{t('Legend size')}<input type="range" min=".2" max="2" step=".01" disabled={!o.show}
        value={o.scale} onChange={e=>update({scale:e.target.valueAsNumber})}/></label>
      <label>{t('Format')}<select data-layout-format="" value={format} onChange={e=>select(e.target.value)}>
        {(plotTitle&&!vector?['bmp','png']:['bmp','png','svg']).map(f=><option key={f} value={f}>{f.toUpperCase()}</option>)}
      </select></label>
      <footer>
        <button type="button" data-layout-close="" onClick={close}>{t('Close')}</button>
        <button type="button" data-layout-save="" className="lisa-main" onClick={()=>resize(true)}>{t('Save')}</button>
      </footer>
    </fieldset>
    {error&&<p role="alert">{t(error)}</p>}
    {size&&<ImageDimensions box={o} initialWidth={o.width} close={()=>resize(false)} save={save}/>}
  </PlotDialog>;
}
