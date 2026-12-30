import type {RunModel} from './types.ts';
import type {LegacyRecord} from './types.ts';
import React,{useContext,useEffect,useMemo,useRef,useState} from 'react';
import {MapHost} from './MapWindow.tsx';
import {usePlotText} from './locale.tsx';
import add from '../../assets/icons/24x24/add-layer.png';
import settings from '../../assets/icons/24x24/layers.png';

type LisaLayersScene = {
  extent: number[];
  overlays: Record<
    string,
    {polygons: [number, number[][][]][]; points: number[][]; colors: number[][]}
  >;
};

type LisaLayersLayer = {
  appearance: {visible: boolean; outline: number[]; boundary: string; radius: number; fill: number[]};
  id: string;
  opacity: number;
  name: string;
};

type LisaLayersGeometry = {
  points: number[][];
  colors: number[][];
  polygons: [number, string][];
};

export type LisaLayersGeo = {
  extent?: number[];
};

type LisaLayersDisplay = {
  epoch: number | string;
  run: RunModel;
  warn: (message: string) => void;
};

type LisaLayersLive = LisaLayersDisplay;

type LisaLayersLayerItem = LisaLayersLayer & {
  active: boolean;
  rows: number[];
  visible: boolean;
  id: string;
};


const rgb=(c: number[])=>'rgb('+c.join(',')+')';

// The project normalizes all layers to one extent. LISA has its own camera,
// so first put the overlay coordinates back into the result's map units.
function projectLayers(scene: LisaLayersScene | null,extent: number[],canvasWidth: number,canvasHeight: number){
  if(!scene||!extent)return {};
  const [left,top,width,height]=extent,[x,y,w,h]=scene.extent;
  const point=([u,v]: number[])=>[canvasWidth*(x+u*w-left)/width,canvasHeight*(y+v*h-top)/height].map(n=>+n.toFixed(3));
  return Object.fromEntries(Object.entries<{polygons:[number,number[][][]][]; points:number[][]; colors:number[][]}>(scene.overlays).map(([id,{polygons,points,colors}])=>[id,{
    polygons:polygons.map(([slot,rings])=>[slot,rings.map((r: number[][])=>'M'+r.map(point).join('L')+'Z').join('')] as [number,string]),
    points:points.map(([slot,u,v])=>[slot,...point([u,v])]),colors
  }]));
}

// Match the map renderer: a pixel is an outside edge only if it
// borders empty space, independent of the neighboring feature's ID.
export function perimeter(polygons: [number,string][],outline: number[],id: string,z: number){
  const stroke=rgb(outline);
  const artwork=<g key={id} data-lisa-boundary={id} pointerEvents="none" fillRule="evenodd">
    <filter id={id} colorInterpolationFilters="sRGB">
      <feComponentTransfer in="SourceAlpha" result="mask"><feFuncA type="discrete" tableValues="0 1 1 1"/></feComponentTransfer>
      <feMorphology in="mask" operator="erode" radius={1/z} result="inside"/>
      <feComposite in="mask" in2="inside" operator="out" result="edge"/>
      <feFlood floodColor={stroke}/><feComposite in2="edge" operator="in"/>
    </filter>
    <g filter={'url(#'+id+')'}>{polygons.map(([,d]: [number,string],i)=><path key={i} d={d}/>)}</g>
  </g>;
  function draw(ctx: CanvasRenderingContext2D){
    const mask=document.createElement('canvas');
    const w=mask.width=ctx.canvas.width,h=mask.height=ctx.canvas.height;
    const m=mask.getContext('2d')!;
    m.setTransform(ctx.getTransform());
    for(const [,d] of polygons)m.fill(new Path2D(d),'evenodd');
    const pixels=m.getImageData(0,0,w,h),a=pixels.data;
    const width=Math.max(1,Math.round(m.getTransform().a/z));
    const edge=m.createImageData(w,h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=4*(y*w+x)+3;
      if(a[i]<64)continue;
      for(let j=1;j<=width;j++){
        if((x>=j&&a[i-4*j]<64)||(x+j<w&&a[i+4*j]<64)||
           (y>=j&&a[i-w*4*j]<64)||(y+j<h&&a[i+w*4*j]<64)){
          edge.data.set(outline,i-3);edge.data[i]=255;
          break;
        }
      }
    }
    m.putImageData(edge,0,0);
    ctx.save();ctx.resetTransform();ctx.drawImage(mask,0,0);ctx.restore();
  }
  return {artwork,draw};
}

function layerModel(layer: LisaLayersLayer,geometry: LisaLayersGeometry,z: number,prefix: string){
  const {colors,points,polygons}=geometry;
  const style=layer.appearance;
  const stroke=style?.visible===false?'none':rgb(style?.outline??[115,135,146]);
  if(style?.boundary)return perimeter(polygons,style.outline,prefix+'-'+layer.id,z);
  const radius=(style?.radius??(points.length<1000?3.8:1.6))/z;
  const fill=(i: number)=>rgb(style?.fill||colors[i]);
  const opacity=layer.opacity;
  const artwork=<g key={layer.id} data-lisa-layer={layer.name} pointerEvents="none" fillRule="evenodd" stroke={stroke} fillOpacity={opacity}>
    {polygons.map(([i,d]: [number,string],j: number)=><path key={j} d={d} vectorEffect="non-scaling-stroke" fill={fill(i)}/>)}
    {points.map(([i,x,y]: number[])=><circle key={i} cx={x} cy={y} r={radius} vectorEffect="non-scaling-stroke" fill={fill(i)}/>)}
  </g>;
  function draw(ctx: CanvasRenderingContext2D){
    ctx.save();
    ctx.lineWidth=1/z;
    ctx.strokeStyle=stroke==='none'?'transparent':stroke;
    const paint=(path: Path2D,i: number)=>{
      ctx.globalAlpha=opacity;
      ctx.fillStyle=fill(i);
      ctx.fill(path,'evenodd');
      ctx.globalAlpha=1;
      ctx.stroke(path);
    };
    for(const [i,d] of polygons)paint(new Path2D(d),i);
    for(const [i,x,y] of points){
      const path=new Path2D();
      path.arc(x,y,radius,0,Math.PI*2);
      paint(path,i);
    }
    ctx.restore();
  }
  return {artwork,draw};
}

export function useLisaLayers({geo,split}: {geo:LisaLayersGeo; split?:LegacyRecord | boolean | null},display: LisaLayersDisplay,z: number,canvasWidth=584,canvasHeight=370){
  const t=usePlotText();
  const prefix=React.useId();
  const layers=useContext(MapHost)?.layers as LisaLayersLayerItem[]|undefined;
  const [scene,receive]=useState<LisaLayersScene | null>(null);
  const live=useRef<LisaLayersLive | null>(undefined);
  live.current=display;
  const enabled=!!layers?.length&&!split;
  const fetch=enabled&&layers.length>1&&!!geo.extent;
  useEffect(()=>{
    if(!fetch)return;
    let current=true;
    live.current!.run({model:'lisa_layers',action:'snapshot'}).then((value: LegacyRecord)=>{
      if(current)receive(value as LisaLayersScene);
    }).catch((e: Error)=>{if(current)live.current!.warn(e.message)});
    return ()=>{current=false};
  },[fetch,display.epoch]);
  const extent=geo.extent?.join();
  const shapes=useMemo(()=>projectLayers(scene,geo.extent!,canvasWidth,canvasHeight),[scene,extent,canvasWidth,canvasHeight]);
  const signature=enabled?JSON.stringify(layers):'';
  const stack=useMemo(()=>{
    const below: ReturnType<typeof layerModel>[]=[],above: ReturnType<typeof layerModel>[]=[];
    const index=layers?.findIndex((l: LisaLayersLayerItem)=>l.active)??-1;
    if(!enabled||index<0)return {below,above,opacity:1};
    layers.forEach((layer: LisaLayersLayerItem,i: number)=>{
      if(!layer.active&&layer.visible&&shapes[layer.id]){
        (i<index?below:above).push(layerModel(layer,shapes[layer.id],z,prefix));
      }
    });
    const active=layers[index];
    return {below,above,visible:active.visible,opacity:active.opacity,
      summary:layers.map(({name,visible,active,rows,opacity,appearance}: { name: string; visible: boolean; active: boolean; rows: number[]; opacity: number; appearance: LegacyRecord })=>({name,visible,active,rows,opacity,appearance})),
      ready:!fetch||!!scene};
  },[signature,shapes,z]);
  function tool(action: string,icon: string,name: string){
    return <button type="button" data-lisa-tool={action} aria-label={t(name)} title={t(name)} aria-haspopup="dialog"
      disabled={action==='add'&&layers!.length>=20}
      onClick={()=>Promise.resolve(display.run({model:'lisa_layers',action})).catch(e=>display.warn(e.message))}>
      <img alt="" src={icon}/>
    </button>;
  }
  const buttons=enabled&&<>{tool('add',add,'Add Map Layer')}{tool('settings',settings,'Map Layer Settings')}</>;
  return {...stack,buttons};
}
