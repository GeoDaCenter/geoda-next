import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord} from './types.ts';
import React from 'react';
import {encodeImage} from './image33.mjs';
import {plotImage} from './PlotSettings.tsx';

export type ClusterPagesStyle = {
  background?: string;
  shape?: string;
};


export {clusterColors} from './clusterViews.cjs';

// Export a copy of the visible SVG and the labels in their current order.
export function clusterPages({t,report,style,update,epoch,fail,title,fit,colors,legend}: {
  t:(label:string)=>string; report:React.RefObject<HTMLElement | null>; style:ClusterPagesStyle; update:(patch:LegacyRecord)=>void;
  epoch:string | number; fail:(message:string)=>void; title:string; fit?:{sizes:number[]};
  colors?:(i:number)=>string; legend?:{label:string; color:string; count:number}[];
}){
  async function image(copy: boolean){
    try{
      if (!report.current) return; const comparison=report.current.querySelector<HTMLElement>('[data-tree123]:not([hidden])');
      const map=[...(comparison||report.current).querySelectorAll('svg#model-chart,svg[data-cluster-map]')].find(svg=>!svg.closest('[hidden]'));
      if(!map)throw Error(t('Choose a geographic result with up to 3000 rows.'));
      const doc=map.ownerDocument,ns=map.namespaceURI;
      const create=(name: string,attrs: LegacyRecord)=>{
        const el=doc.createElementNS(ns,name);
        for(const [key,v] of Object.entries(attrs))el.setAttribute(key,String(v));
        return el;
      };
      const sizes=comparison?comparison.dataset.counts!.split(',').map(Number):fit?.sizes ?? [];
      const entries=legend??sizes.map((count,i)=>({count,label:i+1,color:colors!(i+1)}));
      const h=Math.max(270,entries.length*16+48);
      const svg=create('svg',{width:1860,height:h*3,viewBox:'0 0 620 '+h});
      svg.append(create('rect',{width:620,height:h,fill:'#ffffff'}));
      const text=(x: number,y: number,value: string)=>{
        const item=create('text',{x,y,'font-size':10,fill:'#19394b','font-family':'sans-serif'});
        item.textContent=value;
        svg.append(item);
      };
      const displayed=comparison?.dataset.tree123??title;
      text(10,16,displayed);
      entries.forEach(({label,color,count},i)=>{
        svg.append(create('rect',{x:10,y:30+i*16,width:10,height:10,fill:color}));
        text(25,39+i*16,label+' ('+count+')');
      });
      const plot=map.cloneNode(true) as SVGElement;
      for(const [k,v] of Object.entries({x:110,y:14,width:500,height:250}))plot.setAttribute(k,String(v));
      svg.append(create('rect',{x:110,y:14,width:500,height:250,fill:style.background??getComputedStyle(map).backgroundColor}),plot);
      const png=encodeImage(new XMLSerializer().serializeToString(svg),{width:1,height:1},
        {width:1860,height:h*3,dpi:144,show:false,x:0,y:0,scale:1},'png');
      await plotImage(copy,png,epoch,displayed);
    }catch(e){fail(errorMessage(e))}
  }
  return {
    'Selection Shape':<>{['rectangle','circle','line'].map(s=><label key={s}>
      <input type="radio" checked={(style.shape??'rectangle')===s} data-cluster-shape={s}
        onChange={()=>update({...style,shape:s})}/>{t(s.charAt(0).toUpperCase()+s.slice(1))}</label>)}</>,
    Color:<><label>{t('Background Color')}<input type="color" value={style.background??'#f3f7fa'}
      onChange={e=>update({...style,background:e.target.value})}/></label>
      <button onClick={()=>update({...style,background:undefined})}>{t('Use theme colors')}</button></>,
    'Save & Export':<>
      <button onClick={()=>image(true)}>{t('Copy Image To Clipboard')}</button>
      <button data-save-plot="" onClick={()=>image(false)}>{t('Save Image As')}…</button></>
  };
}
