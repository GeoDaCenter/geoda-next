import {checkControls} from './plot-controls.js';
import {mount} from '../../apps/web/app.jsx';
const post=result=>fetch(location.pathname,{method:'POST',body:JSON.stringify(result)});
const q=s=>document.querySelector(s);
const all=s=>Array.from(document.querySelectorAll(s));
const check=(pass,name)=>{if(!pass)throw Error(name)};
const pause=()=>new Promise(r=>setTimeout(r,20));
const stage=[];
async function wait(test,name){
  for(let i=0;i<550;i++){
    const error=q('[role=alert]')?.textContent;
    if(error)throw Error(name+' · '+error);
    if(test())return;
    await pause();
  }
  throw Error('Timeout '+name+' '+JSON.stringify(stage)+' '+(q('.m20')?.innerText||'').slice(0,260));
}
async function click(sel){
  await wait(()=>q(sel)&&!q(sel).disabled,sel);
  q(sel).scrollIntoView({block:'nearest'});
  await pause();q(sel).click();await pause();
}
async function menu(title,id,parent){
  await click('[data-menu="'+title+'"]');
  if(parent)await click('[data-command="'+parent+'"]');
  await click('[data-command="'+id+'"]');
}
async function set(sel,value){
  await wait(()=>q(sel),sel);
  const el=q(sel);
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
  el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
  await wait(()=>q(sel)?.value===value,sel+' = '+value);
  await pause();
}
function pointer(el,event,x,y,extra={}){
  const r=el.getBoundingClientRect();
  el.dispatchEvent(new PointerEvent('pointer'+event,{pointerId:72,bubbles:true,button:0,
    buttons:event==='up'?0:1,clientX:r.left+x,clientY:r.top+y,...extra}));
}
const plot=kind=>'[data-explore="'+kind+'"]';
const area=kind=>plot(kind)+' [data-layer=fallback]';
async function ready(kind){
  await wait(()=>q(plot(kind))?.getAttribute('aria-busy')==='false',kind+' calculation');
  const el=q(area(kind));
  if(el){
    await wait(()=>el.dataset.renderer!=='pending',kind+' GPU');
    check(el.dataset.renderer==='webgpu',kind+' '+el.dataset.gpuError);
    check(el.dataset.visible==='570',kind+' '+el.dataset.visible);
  }
}
async function open(kind,facet){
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
      const option=Array.from(q('[data-pcp-list="0"]').options).find(o=>o.value===field);
      option.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));
      await wait(()=>Array.from(q('[data-pcp-list="1"]').options).some(o=>o.value===field),field);
    }
    await click(plot(kind)+' [data-variables40][open] [data-variable-ok]');
    await wait(()=>!q(plot(kind)+' [data-variables40]'),kind+' accept variables');
  }
  await ready(kind);
  stage.push(kind+(facet?'/'+facet:''));
}
async function close(kind){
  if(q(plot(kind)))await click(plot(kind)+' [aria-label="Close plot"]');
  await wait(()=>!q(plot(kind)),kind+' close');
}
async function counts(kind,selector,expected){
  await ready(kind);
  const found=all(plot(kind)+' '+selector).map(el=>+el.dataset.count);
  check(found.join()===expected.join(),kind+' '+selector+' '+found);
  return found;
}
async function run(ctx){
  const rows=(await (await fetch('/Oaxaca.geojson')).json()).features.map(f=>f.properties);
  const axes=['peduc_20','pserv_20','pepov_20'];
  const slots=f=>rows.flatMap((r,i)=>f(r,i)?[i]:[]);
  const selected=[];
  async function linked(expected){
    await wait(()=>Array.from(ctx.state().selected).join()===expected.join(),'linked '+expected.join());
    await ctx.settled();
    const state=ctx.state();
    check(ctx.drawn()===state&&state.bins.reduce((a,b)=>a+b,0)===expected.length,'Histogram');
    for(const el of all('.m20 [data-layer=fallback]'))
      check(+el.dataset.selected===expected.length,'GPU count '+el.dataset.selected);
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
  await linked(slots(r=>r.Region===8));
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
  const canvas=q(area('3d')),anchor=canvas.dataset.anchor;
  await click('[data-empty-space]');
  await wait(()=>all('[data-nearest]').length===3,'1D–3D distances');
  await click('[data-nearest="3"]');
  await linked([157,554]);
  const button=label=>all(plot('3d')+' button').find(b=>b.textContent===label);
  button('Rotate').click();await pause();
  pointer(canvas,'down',180,120);pointer(canvas,'move',200,150);pointer(canvas,'up',240,160);
  await wait(()=>canvas.dataset.anchor!==anchor,'Rotate cube');
  await click('[data-project="2"]');
  await set('input[aria-label="Zoom"]','1.5');
  await click('[data-cube-select]');
    for(let j=0;j<3;j++)await set('[data-cube-axis="size'+j+'"]','0.2');
    await wait(()=>q('.cube165[data-editing=false]'),'3D box gesture');
  const extrema=axes.map(n=>{const values=rows.map(r=>r[n]);return [Math.min(...values),Math.max(...values)]});
  const subset=slots(r=>axes.every((n,j)=>Math.abs((r[n]-extrema[j][0])/(extrema[j][1]-extrema[j][0])-.5)<=.1+1e-12));
  await linked(subset);
  await set('[data-cube-axis="size0"]','0.4');
  const wider=slots(r=>axes.every((n,j)=>Math.abs((r[n]-extrema[j][0])/(extrema[j][1]-extrema[j][0])-.5)<=(j?.1:.2)+1e-12));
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
  button('Reset view').click();button('Brush').click();
  await wait(()=>canvas.dataset.anchor===anchor,'Reset cube');
  await open('pcp');
  const pc=q(area('pcp'));
  const handle=q('[data-handle="2"]');
  const offset=-(pc.clientHeight-65)/3;
  pointer(handle,'down',4,4);pointer(handle,'move',4,4+offset);pointer(handle,'up',4,4+offset);
  await wait(()=>q(plot('pcp')+' [data-field="1"]').value==='pepov_20','Reorder axis');
  q('[data-handle="1"]').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}));
  await wait(()=>q(plot('pcp')+' [data-field="1"]').value==='pserv_20','Keyboard reorder');
  all(plot('pcp')+' button').find(b=>b.textContent==='− Axis').click();await pause();
  await set(plot('pcp')+' select[aria-label="Classification Themes"]','geoquantile');
  await counts('pcp','[data-multi-class]',[95,93,93,99,95,95]);
  const x=127,w=pc.clientWidth-x-50;
  const [lo,hi]=extrema[0];
  const edge=x+w*(7.6-lo)/(hi-lo);
  pointer(pc,'down',x-4,29);pointer(pc,'move',edge,32);pointer(pc,'up',edge,32);
  const low=slots(r=>r.peduc_20<=7.5);
  await linked(low);
  const y=pc.clientHeight-33;
  pointer(pc,'down',x+w-.16,y);pointer(pc,'move',x+w+4,y+3);pointer(pc,'up',x+w+4,y+3);
  const high=slots(r=>r.pepov_20===84.4);
  await linked(high);
  await close('pcp');await close('3d');
  await open('conditional','scatter');
  await counts('conditional','[data-panel]',[0,190,0,0,191,0,0,189,0]);
  await checkControls(q('[data-study="conditional"]'),'conditional');
  await set('select[aria-label="Horizontal Bins Breaks"]','unique');
  await counts('conditional','[data-panel]',[109,81,46,145,64,125]);
  all('[data-panel]').forEach((el,k)=>check((+el.dataset.prob<.01)===(k%2===1),'Slope '+k));
  await click('[data-panel="1"]');
  const top=rows.map(r=>r.ALTID).sort((a,b)=>a-b)[379];
  await linked(slots(r=>r.pch12===1&&r.ALTID>top));
  await close('conditional');
  await open('conditional','box');
  await set('[data-setting="Horizontal Bins Breaks"]','unique');
  await counts('conditional','[data-panel]',regions);
  const medians=all('[data-panel]').map(el=>+el.dataset.median);
  check(medians[0]===15.8&&medians[7]===35.8,'Health medians');
  await set('select[aria-label="Plot"]','histogram');
  await counts('conditional','[data-panel]',regions);
  await close('conditional');
  await open('conditional','map');
  for(const axis of ['Horizontal','Vertical'])await set('[data-setting="'+axis+' Bins Breaks classes"]','2');
  await counts('conditional','[data-panel]',[151,136,130,153]);
  const marks=all('[data-micromap] path[data-slot]');
  check(marks.length===570,'Four map cells');
  const slot=Number(marks[0].dataset.slot);
  pointer(marks[0],'down',2,2);pointer(marks[0],'up',2,2);
  await linked([slot]);
  check(marks[0].dataset.selected==='true','Linked map');
  await close('conditional');
  return {passed:true,stage,selected,low:low.map(i=>rows[i].mun),high:rows[high[0]].mun,
    medians,smallCube:subset.length,largerCube:wider.length,maps:marks.length};
}
mount(ctx=>run(ctx).then(post,e=>post({error:String(e.stack||e)}))).catch(e=>post({error:String(e.stack||e)}));
