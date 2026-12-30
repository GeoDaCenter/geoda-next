import {errorMessage} from './errorMessage.ts';
import React,{useState} from 'react';
import {usePlotPng,plotImage} from './PlotSettings.tsx';
import {ImageDimensions,plotDimensions} from './ImageDimensions.tsx';
import {density,legendBox} from './map-image.ts';
import {darkPaper} from './Appearance.tsx';

type PlotSnapshot = {
  root: Element | null;
  width: number;
  height: number;
  pixels: number;
  draw(ctx: CanvasRenderingContext2D, scale: number): void;
};
export type PlotExport = {
  (background?: string): Promise<Blob>;
  (background: string | undefined, canvas: true): HTMLCanvasElement;
  snapshot?(): PlotSnapshot | null;
  layout?(title: string): ReturnType<typeof canvasLayout>;
};
export type CanvasImageRef = React.RefObject<PlotExport | null>;

type CanvasImageSize = {
  width: number;
  height: number;
  dpi: number;
};

type CanvasImageStyle = {
  colors:string[];
  background: string;
};


// Snapshot all visible statistics, including cells scrolled out of view.
// Repeat row headers when a wide table must wrap onto several lines.
function statistics(root: Element | null,width: number){
  const lines:string[][]=[];
  if (!root) return lines;
  function table(rows: string[][]){
    const count=Math.max(0,...rows.map((row)=>row.length));
    const columns=Math.max(1,Math.floor((width-120)/78));
    for(let start=1;start<count;start+=columns){
      if(lines.length)lines.push([]);
      const end=Math.min(count,start+columns);
      for(const row of rows)lines.push([row[0],...row.slice(start,end)]);
    }
  }
  for(const el of root.querySelectorAll<HTMLTableElement>('.d19-data table,.s19-stats table')){
    table([...el.rows].map(row=>[...row.cells].map(cell=>cell.textContent??'')));
  }
  const box=root.querySelector('.box-stats');
  if(box)table([...box.querySelectorAll('b')].map(b=>[b.previousElementSibling?.textContent??'',b.textContent??'']));
  const summary=[...root.querySelectorAll('.xp-foot b,[data-chow]')].map(el=>el.textContent);
  if(summary.length)lines.push([summary.join('    ')]);
  return lines;
}

function snapshot(ref: CanvasImageRef,background: string){
  const source=ref.current?.snapshot?.();
  if(!source)throw Error('Waiting for the plot to be ready.');
  const {root,width}=source;
  const lines=statistics(root,width);
  const height=source.height+(lines.length?lines.length*17+16:0);
  const box={width,height};
  return {...box,pixels:source.pixels,async png(size: CanvasImageSize){
    const canvas=document.createElement('canvas');
    canvas.width=size.width;canvas.height=size.height;
    const ctx=canvas.getContext('2d')!;
    ctx.fillStyle=background;
    ctx.fillRect(0,0,canvas.width,canvas.height);
    const scale=size.width/width;
    ctx.scale(scale,scale);
    source.draw(ctx,scale);
    ctx.fillStyle=darkPaper(background)?'#dfebf7':'#183e61';
    ctx.font='12px system-ui, sans-serif';
    lines.forEach((cells,i)=>{
      const y=source.height+17+i*17;
      cells.forEach((cell,j)=>{
        ctx.textAlign=j?'right':'left';
        const step=(width-120)/(cells.length-1);
        ctx.fillText(cell,j?108+j*step:10,y,cells.length===1?width-20:j?step-4:94);
      });
    });
    const file=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('Could not encode the plot.'))));
    return density(new Uint8Array(await file.arrayBuffer()),size.dpi);
  }};
}

// Capture the active page once. Render at the requested pixel density
// so enlarging the image does not enlarge the screen's individual pixels.
export function canvasLayout(ref: CanvasImageRef,background: string,title: string,style: CanvasImageStyle,labels: string[]){
  const source=ref.current?.snapshot?.();
  if(!source)throw Error('Waiting for the plot to be ready.');
  const size=plotDimensions(source,{width:Math.min(1592,Math.ceil(5000*source.width/source.height))});
  const body=({width,height}: { width: number; height: number })=>{
    const canvas=document.createElement('canvas');
    canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d')!;
    ctx.fillStyle=background;
    ctx.fillRect(0,0,width,height);
    ctx.scale(width/source.width,height/source.height);
    source.draw(ctx,width/source.width);
    return '<image width="100%" height="100%" preserveAspectRatio="none" href="'+canvas.toDataURL()+'"/>';
  }
  const legend=(transparent: boolean)=>legendBox({field:title},
    {...style,background:transparent?'none':style.background},labels,
    darkPaper(transparent?background:style.background)?'#dfebf7':'#183e61');
  return {size,body,legend};
}

export function useCanvasImage(ref: CanvasImageRef,epoch: number|string,owner: number,ready: boolean,background: string,title: string,warn: (message: string) => void){
  const [image,edit]=useState<ReturnType<typeof snapshot> | null>(null);
  usePlotPng(epoch,owner,ready,(_: unknown,size: {width:number;height:number;dpi:number})=>{
    const frame=snapshot(ref,background);
    return frame.png(plotDimensions(frame,size??{width:frame.pixels}));
  });
  async function output(copy: boolean,size?: {width: number; height: number; dpi: number}){
    try{
      const frame=image??snapshot(ref,background);
      if(!copy&&!size){edit(frame);return}
      await plotImage(copy,frame.png(size??plotDimensions(frame,{width:frame.pixels})),epoch,title);
    }catch(e){warn(errorMessage(e))}
  }
  const dialog=image&&<ImageDimensions box={image} initialWidth={Math.max(200,Math.round(image.width*2))}
    close={()=>edit(null)} save={(size: {width:number;height:number;dpi:number})=>output(false,size)}/>;
  return {output,dialog};
}
