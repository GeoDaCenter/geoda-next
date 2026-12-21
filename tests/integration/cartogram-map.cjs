// Vol I Figs 5.9–5.10. Choose the actual fields, inspect the published
// layout and link the selected circle to an independent polygon window.
async function chooseCartogram(field){
  const form=()=>document.querySelector('[data-study=cartogram] .cart-fields');
  for(let i=0;i<180&&!form();i++)await new Promise(r=>setTimeout(r,25));
  if(!form())throw Error('Cartogram Variables missing');
  const [size,color]=form().querySelectorAll('select');
  size.value=field;
  size.dispatchEvent(new Event('change',{bubbles:true}));
  await new Promise(r=>requestAnimationFrame(r));
  if(color.value!==field)throw Error('Default circle color did not follow size');
  form().querySelector('[data-cart-create]').click();
}
async function selectCircle(){
  const root=document.querySelector('[data-study=cartogram]');
  const circles=root.querySelectorAll('circle[data-slot]');
  if(circles.length!==184||root.querySelectorAll('[data-panel]').length!==1)throw Error('Expected one map of 184 circles');
  const el=circles[20],r=el.getBoundingClientRect();
  for(const type of ['pointerdown','pointerup'])el.dispatchEvent(new PointerEvent(type,{
    bubbles:true,button:0,pointerId:54,clientX:r.x+r.width/2,clientY:r.y+r.height/2,buttons:type==='pointerdown'?1:0
  }));
}
async function exercise(h,invoke){
  await h.load('Ceara',184);
  const state=()=>invoke('geoda_workspace_state',{});
  const {epoch}=await state();
  const wait=async read=>{
    for(let i=0;i<120;i++){
      const result=read((await state()).windows);
      if(result)return result;
      await new Promise(r=>setTimeout(r,40));
    }
    throw Error('Missing cartogram output '+JSON.stringify((await state()).windows).slice(0,550));
  };
  await h.open('cartogram','Map');
  await h.study(chooseCartogram,'housing');
  const original=await wait(list=>list.find(v=>v.kind==='cartogram'&&v.ready));
  const {id}=original;
  const counts=original.summary.legend.map(l=>l.count);
  if(counts.join()!=='6,40,46,48,43,1'||original.summary.iterations!==100)throw Error(JSON.stringify(original));
  await h.capture('cartogram-housing');
  const page=async(offset=0)=>(await invoke('geoda_analysis_rows',{epoch,id,offset,limit:100})).rows;
  const before=await page();
  const {view}=await invoke('geoda_view_update',{epoch,id,cartIterations:200,linkedMap:true});
  if(view.summary.iterations!==200||!view.options.linkedMap)throw Error('Layout not restored');
  const map=await wait(list=>list.find(v=>v.kind==='mapOutput'&&v.sourceId===id&&v.role==='outline'&&v.ready));
  if(!map||map.id===id)throw Error('Expected a separate map');
  const rows=[...await page(),...await page(100)];
  if(rows.length!==184||rows.some(r=>!Number.isFinite(r.circle.x)||!(r.circle.radius>0))||
     before.every((r,i)=>r.circle.x===rows[i].circle.x))throw Error('Circle layout did not improve');
  if(h.attached)await h.attached('cartogram');
  await h.study(selectCircle);
  const selected=await h.selected(1);
  if(selected[0]!==rows[20].key||rows[20].value!==5)throw Error('Incorrect linked circle '+selected);
  await h.capture('cartogram-linked');
  const saved=await invoke('geoda_cartogram_save',{epoch,id,field:'CART_CLASS'});
  const written=[];
  for(const offset of [0,100])written.push(...(await invoke('geoda_table_read',{
    epoch:saved.epoch,fields:[saved.field],offset,limit:100
  })).rows);
  if(written.length!==184||written.some((r,i)=>r.key!==rows[i].key||Number(r.values[0])!==rows[i].value))
    throw Error('Incorrect saved Circle Color categories');
  const second=await invoke('geoda_view_open',{epoch:saved.epoch,kind:'cartogram',
    fields:['housing','sanitation'],style:'geoquantile',k:4});
  const bins=second.view.summary.legend.map(l=>l.count);
  if(bins.length!==4||bins.reduce((a,b)=>a+b,0)!==184)throw Error('Second field ignored');
  return {counts,selected,iterations:view.summary.iterations,field:saved.field,rows:written.length,bins};
}
module.exports=exercise;
module.exports.chooseCartogram=chooseCartogram;

async function navigateCartogram(){
  const root=document.querySelector('[data-study=cartogram]');
  const q=s=>root.querySelector(s);
  const tick=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  const svg=q('svg[data-panel]');
  const tool=name=>q('.cart-tools [aria-label="'+name+'"]').click();
  const pointer=(el,type,x,y)=>el.dispatchEvent(new PointerEvent('pointer'+type,{
    bubbles:true,button:0,pointerId:5,clientX:x,clientY:y,buttons:type==='up'?0:1
  }));
  const circle=q('circle[data-slot="20"]');
  if(circle?.dataset.selected!=='true'||q('[data-iterations]').dataset.iterations!=='200')
    throw Error('Lost the project selection or iteration count');
  const r=circle.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
  tool('Zoom In');await tick();
  pointer(svg,'down',cx,cy);pointer(svg,'up',cx,cy);await tick();
  const zoomed=circle.getBoundingClientRect();
  if(Math.abs(zoomed.width/r.width-2)>.01||Math.abs(zoomed.left+zoomed.width/2-cx)>1)
    throw Error('Zoom lost the anchor');
  tool('Pan');await tick();
  pointer(svg,'down',cx,cy);pointer(svg,'move',cx-70,cy-45);
  const moved=circle.getBoundingClientRect();
  if(Math.abs(moved.x-zoomed.x+70)>1||Math.abs(moved.y-zoomed.y+45)>1)
    throw Error('The circle did not follow the drag');
  pointer(svg,'up',cx-70,cy-45);await tick();
  tool('Select');await tick();
  const p=circle.getBoundingClientRect();
  const x=p.left+p.width/2,y=p.top+p.height/2;
  pointer(svg,'down',x-4,y-4);pointer(svg,'move',x+4,y+4);pointer(svg,'up',x+4,y+4);
  await tick();
}
async function reclassifyCircles(){
  const q=s=>document.querySelector('[data-study=cartogram] '+s);
  const wait=async test=>{
    for(let i=0;i<180;i++){
      if(test())return;
      await new Promise(r=>setTimeout(r,30));
    }
    throw Error('Missing Cartogram choice '+test);
  };
  const choose=(el,value)=>{
    el.value=value;
    el.dispatchEvent(new Event('change',{bubbles:true}));
  };
  await wait(()=>q('#cartogram-style:enabled'));
  const positions=()=>Array.from(document.querySelectorAll('[data-study=cartogram] [data-panel] circle[data-slot]'),
    el=>['cx','cy','r'].map(k=>el.getAttribute(k)).join()).join('|');
  const before=positions();
  if(!before||!q('[data-bin="0"]').textContent.includes('0.7325'))throw Error('Box labels not compact');
  q('.map-settings').click();
  await wait(()=>!q('aside').hidden);
  choose(q('#cartogram-style'),'unique');
  const color=()=>q('.cart-fields [aria-label="Circle Color"]');
  await wait(color);
  if([...color().options].some(o=>o.value==='housing')||!q('[data-cart-create]').disabled)
    throw Error('Unique Values requires an explicit integer field');
  choose(color(),'mic_d');
  await wait(()=>q('[data-cart-create]:enabled'));
  q('[data-cart-create]').click();
  await wait(()=>q('#cartogram-style:enabled')?.value==='unique'&&q('[data-bin="1"]')?.dataset.count==='54');
  if(before!==positions())throw Error('Recoloring moved the circles');
  q('.map-settings').click();
}
module.exports.unique=async(h,invoke)=>{
  await h.load('Ceara',184);
  const {epoch}=await invoke('geoda_workspace_state',{});
  const {view}=await invoke('geoda_view_open',{epoch,kind:'cartogram',fields:['housing','housing']});
  if(h.attached)await h.attached('cartogram');
  await h.capture('cartogram-toolbar');
  await h.study(reclassifyCircles);
  await h.capture('cartogram-unique');
  const updated=(await invoke('geoda_workspace_state',{})).windows.find(w=>w.id===view.id);
  if(updated.fields.join()!=='housing,mic_d'||updated.options.style!=='unique')
    throw Error('Circle Color does not match the command interface');
  return {fields:updated.fields,counts:updated.summary.legend.map(l=>l.count)};
};

module.exports.restore=async(h,invoke)=>{
  await h.load('Ceara-Cartogram',184,'gda');
  const state=()=>invoke('geoda_workspace_state',{});
  for(let i=0;i<160;i++){
    const {windows}=await state();
    const cart=windows.find(w=>w.kind==='cartogram'&&w.ready);
    if(cart&&windows.some(w=>w.sourceId===cart.id&&w.role==='outline'&&w.ready)){
      if(h.attached)await h.attached('cartogram');
      await h.capture('cartogram-restored');
      await h.study(navigateCartogram);
      const selected=await h.selected(1);
      const current=(await state()).windows.find(w=>w.id===cart.id);
      if(selected.join()!=='2301802'||current.options.cartCamera[2]!==2)
        throw Error('Lost the brush or camera');
      await h.capture('cartogram-zoom');
      return {selected,zoom:current.options.cartCamera[2],iterations:cart.summary.iterations};
    }
    await new Promise(r=>setTimeout(r,40));
  }
  throw Error('Missing restored cartogram or linked map');
};
