// Render the same File objects, Rust scenes and WebGPU map view as the web workspace.
import type {WebSnapshot} from '../apps/web/app.tsx';
import {connect} from '../apps/web/client.ts';
import {createRenderer} from '../apps/web/renderer.ts';
import {chooseAppearance} from '../apps/shared/displayPreference.ts';

declare global {
  interface Window {
    captureSamples(catalog: Record<string,{rows:number; geometry:string}>): Promise<Record<string,unknown>>;
  }
}
window.captureSamples=async function(catalog){
  chooseAppearance('light');
  const core=await connect<WebSnapshot>();
  const canvas=document.querySelector('canvas')!;
  const renderer=await createRenderer(canvas);
  const captures: Record<string, unknown>={};
  try{
    for(const id of Object.keys(catalog)){
      const name=id+'.geojson',response=await fetch('./'+name);
      if(!response.ok)throw Error('Missing '+name);
      const state=await core.open([new File([await response.blob()],name)]);
      const {scene}=state;
      const geometry=scene.polygons.length?'Polygons':scene.hasMapPoints?'Points':null;
      const active=scene.project.layers.find(layer=>layer.active);
      if(active?.name!==id||scene.rowCount!==catalog[id].rows||geometry!==catalog[id].geometry||state.selected?.length)
        throw Error('Unexpected scene '+JSON.stringify({id,active,rows:scene.rowCount,geometry}));
      // The map shader uses smaller dots from 1,000 points onward. A smaller
      // viewport keeps these visible when reduced to the catalog's 100px width.
      const factor=geometry==='Points'&&scene.rowCount>=1000?2:4;
      const width=canvas.width=220*factor,height=canvas.height=161*factor;
      // Preserve the map aspect ratio. Reserve the same padding as a map without a dock.
      const [,,dx,dy]=scene.extent;
      const scale=Math.min((width-34*devicePixelRatio)/dx,(height-24*devicePixelRatio)/dy);
      renderer.draw(scene,state,[{kind:0,x:0,y:0,width,height,fit:[dx*scale,dy*scale]}],true);
      await renderer.completed();
      const {pixels}=await renderer.readback();
      const frame=new OffscreenCanvas(width,height);
      frame.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer),width,height),0,0)!;
      const thumb=document.createElement('canvas');
      thumb.width=220;thumb.height=161;
      const ctx=thumb.getContext('2d')!;
      ctx.imageSmoothingQuality='high';
      ctx.drawImage(frame,0,0,220,161);
      const rgba=ctx.getImageData(0,0,220,161).data;
      const colors=new Set(new Uint32Array(rgba.buffer));
      if(colors.size<12)throw Error('Empty map for '+id);
      captures[id]={width,height,rows:scene.rowCount,geometry,field:scene.theme.field,method:scene.theme.method,
        png:thumb.toDataURL().split(',')[1]};
    }
    return captures;
  }finally{renderer.destroy();core.terminate()}
};
