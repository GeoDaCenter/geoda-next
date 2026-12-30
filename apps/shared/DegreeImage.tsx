import {errorMessage} from './errorMessage.ts';
import type {Dimensions} from './map-image.ts';
import React,{useState} from 'react';
import {plotDimensions,ImageDimensions} from './ImageDimensions.tsx';
import {encodeImage} from './map-image.ts';
import {plotImage} from './PlotSettings.tsx';
import {usePlotText} from './locale.tsx';
import {registerLisaMap} from './lisa-image.ts';

type DegreeImageChart = React.RefObject<SVGSVGElement | null>;


// The statistics below the plot are HTML. Lay them out as vector text in
// blocks so that wide, horizontally scrolled tables export every interval.
function snapshot(chart: DegreeImageChart){
  const source=chart.current;
  if(!source)throw Error('Wait for the plot to finish drawing.');
  const root=source.cloneNode(true) as SVGSVGElement;
  root.removeAttribute('style');
  root.setAttribute('font-size','12');
  const table=source.parentElement!.querySelector('.wm-bin-stats');
  const rows=Array.from((table as HTMLTableElement)?.querySelectorAll('tr')??[],row=>Array.from(row.cells,c=>c.textContent));
  const count=rows.length?rows[0].length-1:0;
  const width=564;
  let y=325;
  function text(x: number,v: string,anchor='start'){
    const label=document.createElementNS(root.namespaceURI,'text');
    label.setAttribute('x',String(x));label.setAttribute('y',String(y));
    label.setAttribute('text-anchor',anchor);label.setAttribute('font-size','10');
    label.textContent=v;root.append(label);
  }
  for(let start=1;start<=count;start+=8){
    const n=Math.min(8,count-start+1);
    y+=5;
    for(const row of rows){
      y+=13;text(109,row[0],'end');
      for(let j=0;j<n;j++)text(112+(j+.5)*444/n,row[start+j],'middle');
    }
  }
  if(table){
    for(const line of source.parentElement!.querySelectorAll('.wm-bin-stats>div')){
      y+=14;text(width/2,line.textContent,'middle');
    }
    y+=8;
  }
  root.setAttribute('viewBox','0 0 '+width+' '+y);
  root.setAttribute('width','100%');root.setAttribute('height','100%');
  const body=new XMLSerializer().serializeToString(root);
  return {width,height:y,encode:(size: Dimensions,format: string)=>encodeImage(body,{width:1,height:1},
    {...size,show:false,x:0,y:0,scale:1},format)};
}

export function useHistogramExport(chart: DegreeImageChart|undefined,epoch: number|string|undefined,owner: number|undefined,active: boolean){
  React.useLayoutEffect(()=>{
    if(!active||!chart||owner==null)return;
    return registerLisaMap(epoch+'/'+owner,'plot',{async read({size,format='png'}: { size: {width: number; height: number; dpi: number}; format?: string }){
      const scene=snapshot(chart);
      const dimensions=plotDimensions(scene,size??{width:1200});
      const blob=await scene.encode(dimensions,format);
      if(blob.size>16*1024*1024)throw Error('Use a smaller image.');
      const base64=await new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve((reader.result as string).split(',')[1]);
        reader.onerror=()=>reject(reader.error);
        reader.readAsDataURL(blob);
      });
      return {...dimensions,mimeType:blob.type,base64};
    }});
  },[chart,epoch,owner,active]);
}

export function useDegreeImage(epoch: number|string,warn: (message: string) => void){
  const t=usePlotText(),chart=React.useRef<SVGSVGElement>(null);
  const [scene,edit]=useState<ReturnType<typeof snapshot> | null>(null),[format,choose]=useState('png');
  const title=t('Connectivity Histogram');
  async function output(copy: boolean,size?: {width: number; height: number; dpi: number}){
    try{
      const frame=copy?snapshot(chart):scene;
      const ext=copy?'png':format;
      const file=frame!.encode(size??plotDimensions(frame!,{width:1200}),ext);
      if(ext==='png')return await plotImage(copy,file,epoch,title);
      if(window.study?.savePlot){
        const bytes=new Uint8Array(await (await file).arrayBuffer());
        await window.study.savePlot({bytes,name:title,extension:ext,epoch});
      }else{
        const a=document.createElement('a');
        a.download=title+'.'+ext;
        a.href=URL.createObjectURL(await file);a.click();
        setTimeout(()=>URL.revokeObjectURL(a.href),3000);
      }
    }catch(e){warn(errorMessage(e))}
  }
  return {chart,actions:<>
    <button data-copy-plot="" onClick={()=>output(true)}>{t('Copy Image To Clipboard')}</button>
    <button data-save-plot="" onClick={()=>{try{edit(snapshot(chart))}catch(e){warn(errorMessage(e))}}}>{t('Save Image As')}…</button>
  </>,dialog:scene&&<ImageDimensions box={scene} initialWidth={1200} close={()=>edit(null)} save={(size: {width:number;height:number;dpi:number})=>output(false,size)}>
    <label>{t('Format')}<select data-image-format="" value={format} onChange={e=>choose(e.target.value)}>
      {['bmp','png','svg'].map(f=><option key={f} value={f}>{f.toUpperCase()}</option>)}
    </select></label>
  </ImageDimensions>};
}
