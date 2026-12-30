import type {BrowserContext} from '../../apps/web/app.tsx';
import {checkControls} from './plot-controls.ts';
import {mount} from '../../apps/web/app.tsx';


type MultivariateFeature = {
  properties: number;
};

type WebMultivariate20Result = {
  Region: number;
  peduc_20: number;
  pepov_20: number;
  pch12: number;
  ALTID: number;
};

type WebMultivariate20RowItem = {
  ALTID: number;
};

const post=(result: unknown)=>fetch(location.pathname,{method:'POST',body:JSON.stringify(result)});
const q=(s: string)=>document.querySelector<HTMLElement>(s)!;
const all=(s: string)=>Array.from(document.querySelectorAll<HTMLElement>(s));
const check=(pass: unknown,name: string)=>{if(!pass)throw Error(name)};
const pause=()=>new Promise(r=>setTimeout(r,20));
const stage: string[]=[];
async function wait(test: () => unknown,name: string){
  for(let i=0;i<550;i++){
    const error=q('[role=alert]')?.textContent;
    if(error)throw Error(name+' · '+error);
    if(test())return;
    await pause();
  }
  throw Error('Timeout '+name+' '+JSON.stringify(stage)+' '+(q('.m20')?.innerText||'').slice(0,260));
}
async function click(sel: string){
  await wait(()=>q(sel)&&!(q(sel) as HTMLButtonElement).disabled,sel);
  q(sel).scrollIntoView({block:'nearest'});
  await pause();q(sel).click();await pause();
}
async function menu(title: string,id: string,parent?: string | null){
  await click('[data-menu="'+title+'"]');
  if(parent)await click('[data-command="'+parent+'"]');
  await click('[data-command="'+id+'"]');
}
async function set(sel: string,value: string){
  await wait(()=>q(sel),sel);
  const el=q(sel)!;
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value')!.set!.call(el,value);
  el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
  await wait(()=>(q(sel) as HTMLInputElement)?.value===value,sel+' = '+value);
  await pause();
}
function pointer(el: HTMLElement,event: string,x: number,y: number,extra={}){
  const r=el.getBoundingClientRect();
  el.dispatchEvent(new PointerEvent('pointer'+event,{pointerId:72,bubbles:true,button:0,
    buttons:event==='up'?0:1,clientX:r.left+x,clientY:r.top+y,...extra}));
}
const plot=(kind: string)=>'[data-explore="'+kind+'"]';
const area=(kind: string)=>plot(kind)+' [data-layer=fallback]';
async function ready(kind: string){
  await wait(()=>q(plot(kind))?.getAttribute('aria-busy')==='false',kind+' calculation');
  const el=q(area(kind));
  if(el){
    await wait(()=>el.dataset.renderer!=='pending',kind+' GPU');
    check(el.dataset.renderer==='webgpu',kind+' '+el.dataset.gpuError);
    check(el.dataset.visible==='570',kind+' '+el.dataset.visible);
  }
}
async function open(kind: string,facet?: unknown){
  await menu('Explore',facet?'conditional-'+facet:kind,facet?'conditional':null);
  if(['bubble','3d','pcp','conditional'].includes(kind)){
    if(kind==='bubble'||kind==='3d'){
      for(const [i,v] of ['peduc_20','pserv_20','pepov_20'].entries())await set('[data-variable="'+i+'"]',v);
    }
    if(kind==='conditional'){
      const fields=facet==='scatter'?['pch12','ALTID','peduc_20','pfood_20']:facet==='box'?['Region','','pheal_20']:['peduc_20','pheal_20','ppov_20'];
      for(const [i,v] of fields.entries())await set('[data-variable="'+i+'"]',v);
    }
    if(kind==='pcp')for(const field of ['peduc_20','pserv_20','pepov_20','pss_20']){
      const option=(side: 0 | 1)=>document.querySelector<HTMLOptionElement>(
        `[data-pcp-list="${side}"] option[value="${field}"]`);
      await wait(()=>option(0),'Available field '+field);
      const source=option(0);
      if(!source)throw Error('Field disappeared before selection: '+field);
      source.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));
      await wait(()=>option(1),field);
    }
    await click(plot(kind)+' [data-variables40][open] [data-variable-ok]');
    await wait(()=>!q(plot(kind)+' [data-variables40]'),kind+' accept variables');
  }
  await ready(kind);
  stage.push(kind+(facet?'/'+facet:''));
}
async function close(kind: string){
  if(q(plot(kind)))await click(plot(kind)+' [aria-label="Close window"]');
  await wait(()=>!q(plot(kind)),kind+' close');
}
async function counts(kind: string,selector: string,expected: number[]){
  await ready(kind);
  const found=all(plot(kind)+' '+selector).map(el=>Number((el as HTMLElement).dataset.count));
  check(found.join()===expected.join(),kind+' '+selector+' '+found);
  return found;
}
async function run(ctx: BrowserContext){
  const rows=(await (await fetch('/Oaxaca.geojson')).json()).features.map((f: MultivariateFeature)=>f.properties);
  const axes=['peduc_20','pserv_20','pepov_20'];
  const slots=(f: (row: WebMultivariate20RowItem & WebMultivariate20Result & Record<string,number>, index: number) => boolean)=>rows.flatMap((r: WebMultivariate20RowItem & WebMultivariate20Result & Record<string,number>,i: number)=>f(r,i)?[i]:[]);
  const selected: number[]=[];
  async function linked(expected: number[]){
    await wait(()=>Array.from(ctx.state().selected).join()===expected.join(),'linked '+expected.join());
    await ctx.settled();
    const state=ctx.state();
    check(ctx.drawn()===state&&state.bins.reduce((a: number,b: number)=>a+b,0)===expected.length,'Histogram');
    for(const el of all('.m20 [data-layer=fallback]'))
      check(Number((el as HTMLElement).dataset.selected)===expected.length,'GPU count '+Number((el as HTMLElement).dataset.selected));
    selected.push(expected.length);
  }
  await menu('Sample Data','Oaxaca');
  await wait(()=>ctx.state().scene.rowCount===570,'Oaxaca');
  await ctx.settled();
  await set('#theme-x',axes[0]);
  await set('#theme-y',axes[1]);
  await ctx.settled();
  await open('bubble');
  await counts('bubble','[data-multi-class]',[0,90,225,152,82,21]);
  await click('[data-multi-options]');
    await click('[data-adjust-bubble]');
    await set('[data-bubble-scale]','0.25');
    await click('dialog button[type=submit]');
    await click('[data-multi-options]');
    await click('[data-submenu="Classification Themes"]');
  await set('select[aria-label="Classification Themes"]','none');
  await ready('bubble');
  q(area('bubble')).dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
  await click('[data-submenu=Color]');
    await set('[data-fill-opacity]','0');
  await click('[data-multi-options]');
  await click('[data-multi-options]');
    await click('[data-submenu=Data]');
    await set('[data-field="1"]','ppov_20');
  await set('[data-field="2"]','');
  await set('[data-field="3"]','Region');
  await click('[data-back]');
    await click('[data-submenu="Classification Themes"]');
    await set('select[aria-label="Classification Themes"]','unique');
  const regions=[45,50,41,155,20,68,70,121];
  await counts('bubble','[data-multi-class]',regions);
  await click('[data-multi-class="7"]');
  await linked(slots((r: WebMultivariate20Result)=>r.Region===8));
  await click('[data-multi-options]');
  const epoch=ctx.state().epoch;
  await click('[data-submenu="Save & Export"]');
  await click('[data-save-classes]');
  await click('.m20 dialog button[type=submit]');
  await wait(()=>ctx.state().epoch!==epoch,'Save categories to table');
  await ctx.settled();
  await close('bubble');
  await open('3d');
  await checkControls(q('[data-study="3d"]'),'3d');
  const canvas=q(area('3d'))!,anchor=canvas.dataset.anchor;
  await click('[data-empty-space]');
  await wait(()=>all('[data-nearest]').length===3,'1D–3D distances');
  await click('[data-nearest="3"]');
  await linked([157,554]);
  const button=(label: string)=>all(plot('3d')+' button').find(b=>b.textContent===label);
  (button('Rotate') as HTMLElement).click();await pause();
  pointer(canvas,'down',180,120);pointer(canvas,'move',200,150);pointer(canvas,'up',240,160);
  await wait(()=>canvas.dataset.anchor!==anchor,'Rotate cube');
  await click('[data-project="2"]');
  await set('input[aria-label="Zoom"]','1.5');
  await click('[data-cube-select]');
    for(let j=0;j<3;j++)await set('[data-cube-axis="size'+j+'"]','0.2');
    await wait(()=>q('.cube165[data-editing=false]'),'3D box gesture');
  const extrema=axes.map(n=>{const values=rows.map((r: WebMultivariate20RowItem & WebMultivariate20Result & Record<string,number>)=>r[n]);return [Math.min(...values),Math.max(...values)]});
  const subset=slots((r: WebMultivariate20RowItem & WebMultivariate20Result & Record<string,number>)=>axes.every((n,j)=>Math.abs((r[n]-extrema[j][0])/(extrema[j][1]-extrema[j][0])-.5)<=.1+1e-12));
  await linked(subset);
  await set('[data-cube-axis="size0"]','0.4');
  const wider=slots((r: WebMultivariate20RowItem & WebMultivariate20Result & Record<string,number>)=>axes.every((n,j)=>Math.abs((r[n]-extrema[j][0])/(extrema[j][1]-extrema[j][0])-.5)<=(j?.1:.2)+1e-12));
  await linked(wider);
  check(wider.length>subset.length,'Resize volume');
  pointer(canvas,'down',218,166,{metaKey:true});
  pointer(canvas,'move',252,189,{metaKey:true});await pause();
  pointer(canvas,'up',252,189,{metaKey:true});
  await wait(()=>Array.from(ctx.state().selected).join()!==wider.join(),'Move selection cube');
  await ctx.settled();
  await click('[data-cube-select]');
  await click('[data-empty-space]');
  await ready('3d');
  (button('Reset view') as HTMLElement).click();(button('Brush') as HTMLElement).click();
  await wait(()=>canvas.dataset.anchor===anchor,'Reset cube');
  await open('pcp');
  const handle=q(plot('pcp')+' [data-handle="2"]');
  const target=q(plot('pcp')+' [data-handle="1"]').getBoundingClientRect();
  const dropY=target.top-4;
  const dragTo=(type: 'move' | 'up')=>pointer(handle,type,4,dropY-handle.getBoundingClientRect().top);
  pointer(handle,'down',4,4);dragTo('move');dragTo('up');
  await wait(()=>(q(plot('pcp')+' [data-field="1"]') as HTMLInputElement).value==='pepov_20','Reorder axis');
  q('[data-handle="1"]').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}));
  await wait(()=>(q(plot('pcp')+' [data-field="1"]') as HTMLInputElement).value==='pserv_20','Keyboard reorder');
  (all(plot('pcp')+' button').find(b=>b.textContent==='− Axis') as HTMLElement).click();await pause();
  await set(plot('pcp')+' select[aria-label="Classification Themes"]','geoquantile');
  await counts('pcp','[data-multi-class]',[95,93,93,99,95,95]);
  // Reordering and removing axes remounts the plot.
  const pc=q(area('pcp'));
  const x=127,w=pc.clientWidth-x-50;
  check(w>0,'Parallel coordinate plot width');
  const [lo,hi]=extrema[0];
  const edge=x+w*(7.6-lo)/(hi-lo);
  pointer(pc,'down',x-4,29);pointer(pc,'move',edge,32);pointer(pc,'up',edge,32);
  const low=slots((r: WebMultivariate20Result)=>r.peduc_20<=7.5);
  await linked(low);
  const y=pc.clientHeight-33;
  pointer(pc,'down',x+w-.16,y);pointer(pc,'move',x+w+4,y+3);pointer(pc,'up',x+w+4,y+3);
  const high=slots((r: WebMultivariate20Result)=>r.pepov_20===84.4);
  await linked(high);
  await close('pcp');await close('3d');
  await open('conditional','scatter');
  await counts('conditional','[data-panel]',[0,190,0,0,191,0,0,189,0]);
  await checkControls(q('[data-study="conditional"]'),'conditional');
  await set('select[aria-label="Horizontal Bins Breaks"]','unique');
  await counts('conditional','[data-panel]',[109,81,46,145,64,125]);
  all('[data-panel]').forEach((el,k)=>check((Number((el as HTMLElement).dataset.prob)<.01)===(k%2===1),'Slope '+k));
  await click('[data-panel="1"]');
  const top=rows.map((r: WebMultivariate20RowItem)=>r.ALTID).sort((a: number,b: number)=>a-b)[379];
  await linked(slots((r: WebMultivariate20Result)=>r.pch12===1&&r.ALTID>top));
  await close('conditional');
  await open('conditional','box');
  await set('[data-setting="Horizontal Bins Breaks"]','unique');
  await counts('conditional','[data-panel]',regions);
  const medians=all('[data-panel]').map(el=>Number((el as HTMLElement).dataset.median));
  check(medians[0]===15.8&&medians[7]===35.8,'Health medians');
  await set('select[aria-label="Plot"]','histogram');
  await counts('conditional','[data-panel]',regions);
  await close('conditional');
  await open('conditional','map');
  for(const axis of ['Horizontal','Vertical'])await set('[data-setting="'+axis+' Bins Breaks classes"]','2');
  await counts('conditional','[data-panel]',[151,136,130,153]);
  const marks=all('[data-micromap] path[data-slot]');
  check(marks.length===570,'Four map cells');
  const slot=Number((marks[0] as HTMLElement).dataset.slot);
  pointer(marks[0],'down',2,2);pointer(marks[0],'up',2,2);
  await linked([slot]);
  check((marks[0] as HTMLElement).dataset.selected==='true','Linked map');
  await close('conditional');
  return {passed:true,stage,selected,low:low.map((i: number)=>rows[i].mun),high:rows[high[0]].mun,
    medians,smallCube:subset.length,largerCube:wider.length,maps:marks.length};
}
mount(ctx=>run(ctx).then(post,e=>post({error:String(e.stack||e)}))).catch(e=>post({error:String(e.stack||e)}));
