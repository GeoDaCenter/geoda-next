import type {BrowserContext} from '../../apps/web/app.tsx';
import {mount} from '../../apps/web/app.tsx';
import {driveLayerAssociation as drive} from './layer-association.cjs';

const post=(body: unknown)=>fetch(location.pathname,{method:'POST',body:JSON.stringify(body)});
const fail=(e: Error)=>post({error:String(e.stack||e)});
const check=(ok: unknown,message: string)=>{if(!ok)throw Error(message);};
async function run(ctx: BrowserContext){
  const data: Record<string,{id:string;properties:{Commu_Area:number}}[]>={};
  for(const name of ['ChicagoCCA','Carjackings']){
    const file=name+'.geojson';
    const bytes=await (await fetch('/'+file)).blob();
    data[name]=JSON.parse(await bytes.text()).features;
    await ctx.load([new File([bytes],file)],undefined,name==='Carjackings');
    await ctx.settled();
  }
  const q=(s: string)=>document.querySelector<HTMLElement>(s)!;
  function keys(){
    const {scene,selected,bins}=ctx.state();
    check(bins.reduce((a: number,b: number)=>a+b,0)===selected.length,'Histogram and selection differ');
    check(ctx.drawn()===ctx.state(),'Stale WebGPU frame');
    return Array.from(selected as ArrayLike<number>,i=>scene.keys[i]).sort();
  }
  async function spatial(op: string) {
    q('[data-menu=Tools]').click();
    await new Promise(r=>requestAnimationFrame(r));
    q('[data-command=tools-join]').click();
    const report=await drive(op);
    await ctx.settled();
    return report;
  }
  const assigned=await spatial('assign');
  await drive('style');
  await ctx.settled();
  const layer=ctx.state().scene.project.layers[0];
  check(layer.opacity===0 && layer.appearance?.boundary,'Outline-only style missing');
  await drive('link');
  await ctx.settled();
  // A map and scatter stroke both update the relation during the gesture.
  const gestures=[];
  for(const view of [0,1]){
    const el=ctx.boxes[view], r=el.getBoundingClientRect();
    const fire=(type: string,x: number,y: number)=>el.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:18,
      clientX:r.left+r.width*x,clientY:r.top+r.height*y,button:0,buttons:type==='pointerup'?0:1}));
    fire('pointerdown',0.12,-0.01);
    for (const [phase,x] of [['pointermove',0.45],['pointerup',0.7]] as const) {
      fire(phase,x,1.01);
      await ctx.settled();
      const selected=keys();
      const expected=new Set(Array.from(ctx.state().selected as ArrayLike<number>,i=>data.Carjackings[i].properties.Commu_Area));
      const actual=ctx.state().associationCounts?.[0]?.related;
      check(expected.size>0 && expected.size===actual,'Incorrect association while brushing');
      check(ctx.state().association?.length>0,'No related geometry');
      const active=new Set(selected);
      const rows=document.querySelectorAll<HTMLElement>('tbody[data-epoch] tr[data-key]');
      check(rows.length && Array.from(rows).every(row=>active.has(row.dataset.key!)===(row.ariaSelected==='true')),
        'Selection flags do not match visible table');
      gestures.push({view,phase,selected:selected.length,related:actual});
    }
  }
  await drive('select-points');
  await ctx.settled();
  const points=keys();
  check(JSON.stringify(points)===JSON.stringify(data.Carjackings.slice(0,3).map(f=>f.id).sort()),'Wrong source points');
  const summary=ctx.state().associationCounts[0];
  check(summary.related===3 && summary.pairs===1412,'Wrong related areas');
  const lines=ctx.state().association;
  check(lines?.length>24 && lines[4]===1 && lines[5]===0 && lines[6]===0,'Missing red lines');
  async function redPixels(){
    const {pixels}=await ctx.read();
    let total=0;
    for(let i=0;i<pixels.length;i+=4)
      if(pixels[i]>221 && pixels[i+1]<35 && pixels[i+2]<35)total++;
    return total;
  }
  const red=await redPixels();
  check(red>0,'Expected red association lines');
  const project=await ctx.saveProject();
  await ctx.load([new File([project],'associations.gdan')]);
  await ctx.settled();
  check(ctx.state().association?.length===lines.length && keys().join()===points.join(),'Association restore mismatch');
  const toAreas=await drive('transfer');
  await ctx.settled();
  const areas=keys();
  check(areas.join()=='26,31,68','Wrong selected areas '+areas);
  const count=await spatial('count');
  const related=data.Carjackings.filter(f=>areas.includes(String(f.properties.Commu_Area))).map(f=>f.id).sort();
  check(ctx.state().associationCounts[0].related===related.length,'Wrong related points');
  const toPoints=await drive('transfer');
  await ctx.settled();
  check(keys().join()===related.join(),'Incorrect target point keys');
  await drive('clear');
  await ctx.settled();
  check(!ctx.state().association && !ctx.state().associationCounts,'Clear failed');
  const cleared=await redPixels();
  check(cleared<red,'Red lines remained after clearing');
  return {passed:true,gestures,points,areas,assigned,count,red,cleared,segments:lines.length/8,summary,toAreas,toPoints,related};
}
mount(ctx=>run(ctx).then(post,fail)).catch(fail);
