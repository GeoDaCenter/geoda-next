async function bubbleHits({call,toolbar,drive,menu,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const fields=['UND5','A5_19','A65_74'];
  const {view}=await call('geoda_view_open',{epoch,kind:'bubble',fields,colorField:'A75_84',theme:'stddev'});
  const {id}=view;
  const {rows}=await call('geoda_analysis_rows',{epoch,id});
  if(rows.length!==77||rows.some(r=>!r.category||!r.canvasCircle))throw Error('Incomplete geometry');
  const keys=rows=>rows.map(r=>r.key).sort().join();
  const near=(x,y,gap=0)=>rows.filter(({canvasCircle:c})=>Math.hypot(c.x-x,c.y-y)<=c.radius+gap);
  const {x,y}=rows.map(r=>r.canvasCircle).sort((a,b)=>near(b.x,b.y).length-near(a.x,a.y).length)[0];
  const overlap=near(x,y);
  if(overlap.length<2)throw Error('Expected overlapping bubbles');
  const wait=async f=>{
    for(let i=0;i<200;i++){const s=await state();if(f(s))return s;await new Promise(r=>setTimeout(r,24))}
    throw Error(String(f)+' selected '+(await state()).selectedCount);
  };
  const click=()=>drive('study',async step=>{
    const [x,y]=JSON.parse(step.split(':')[1]),el=document.querySelector('.m20 canvas[data-layer=fallback]');
    for(let i=0;i<240&&el.dataset.renderer==='pending';i++)await new Promise(r=>setTimeout(r,30));
    const r=el.getBoundingClientRect();
    for(const type of ['pointerdown','pointerup'])el.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:1,button:0,clientX:r.left+x,clientY:r.top+y}));
    return el.dataset.renderer;
  },'bubbleHits365:'+JSON.stringify([x,y]));
  const renderer=await click();
  if(renderer!=='webgpu')throw Error('Expected WebGPU '+renderer);
  await wait(s=>s.selectedKeys.slice().sort().join()===keys(overlap));
  if(capture)await capture('overlap','.m20 canvas[data-layer=fallback]');
  const png=async()=> (await call('geoda_plot_image',{epoch,id,part:'plot'})).base64;
  const selected=await png();
  await click();
  await wait(s=>!s.selectedCount);
  if(selected===await png())throw Error('Selection not reflected in PNG');
  const brush=async(shape,bounds,expected)=>{
    const revision=(await state()).revision;
    const apply=()=>call('geoda_bubble_select',{epoch,id,revision,shape,bounds,mode:'replace'});
    const out=await apply();
    if(out.selectedKeys.slice().sort().join()!==keys(expected)||out.selectedCount!==out.matched)
      throw Error(JSON.stringify({shape,expected:keys(expected),out}));
    if(out.revision!==revision&&await apply().then(()=>true,()=>false))throw Error('Stale selection');
    return out.matched;
  };
  const clickCount=await brush('rectangle',[x,y,x,y],overlap);
  const disk=await brush('circle',[x,y,x+22,y],near(x,y,22));
  const line=await brush('line',[x-25,y,x+25,y],rows.filter(({canvasCircle:c})=>
    Math.abs(c.y-y)<=c.radius&&Math.hypot(c.x-x,c.y-y)<=25+c.radius));
  const rect=await brush('rectangle',[x+15,y+17,x-15,y-17],rows.filter(({canvasCircle:c})=>
    Math.hypot(Math.max(0,Math.abs(c.x-x)-15),Math.max(0,Math.abs(c.y-y)-17))<=c.radius));
  const before=await png();
  await call('geoda_view_update',{epoch,id,outlines:false});
  if(before===await png())throw Error('Outline missing');
  await call('geoda_view_update',{epoch,id,theme:'none',scale:.5});
  const next=(await call('geoda_analysis_rows',{epoch,id})).rows;
  if(next.some((r,i)=>r.canvasCircle.radius!==rows[i].canvasCircle.radius*.5||r.category!==null))throw Error('Size update');
  return {renderer,clickCount,disk,line,rect,canvas:view.summary.canvas};
}
module.exports={bubbleHits};
