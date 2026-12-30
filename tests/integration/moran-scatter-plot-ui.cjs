// Executed unchanged inside an Electron study window and the browser.
async function exerciseMoranScatterPlot(step){
  const root=()=>document.querySelector('[data-study="moran"]');
  const q=s=>root()?.querySelector(s);
  const stats=()=>JSON.parse(root()?.dataset.numbers||'null');
  const pause=()=>new Promise(r=>setTimeout(r,20));
  async function wait(fn){
    for(let j=0;j<650;j++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
      if(fn())return;
      await pause();
    }
    throw Error('Chicago Moran '+fn+' '+root()?.innerText.slice(-260));
  }
  async function click(s){await wait(()=>q(s)?.matches(':enabled'));q(s).click();await pause();}
  function near(value,target,eps=1e-10){
    if(!Number.isFinite(value)||Math.abs(value-target)>eps)throw Error(value+' != '+target);
  }
  if(step==='distribution'){
    await wait(()=>q('#moran23-variable')&&q('#moran23-weights'));
    for(const [id,name] of [['variable','INCPERCAP'],['weights','']]){
      const el=q('#moran23-'+id);
      el.value=name;el.dispatchEvent(new Event('change',{bubbles:true}));await pause();
    }
    await click('#moran23-run');
    await wait(()=>stats()?.n===77&&q('[data-moran-i]'));
    near(stats().i,.601129005163678);
    await click('#moran23-random');
    near(+q('#mor-seed').value,123456789);
    near(+q('#moran23-permutations').value,999);
    await click('#moran23-permute');
    await wait(()=>q('[data-moran-p]')&&stats()?.random?.permutations===999);
    near(stats().random.z,8.822277028674721);
    near(stats().random.p,.001);
    return stats();
  }
  if(step==='quadrant'){
    await click('#moran23-done');
    await click('#moran23-save');
    const names=Array.from(root().querySelectorAll('.mor-popup input[type=text]'),input=>input.value);
    if(names.join()!=='MORAN_STD,MORAN_LAG')throw Error('Save Results '+names);
    await click('#moran23-done');
    await click('[data-moran-quad="1"]');
    await wait(()=>+root().dataset.count===19);
    return names;
  }
  if(step==='static'){
    await click('#moran23-dynamic');
    await wait(()=>Math.abs(stats()?.selected-.186746314253384)<1e-10);
    near(stats().other,.6120093038906627);
    return {selected:stats().selected,other:stats().other};
  }
  await click('#moran23-regimes');
  const canvas=()=>q('[data-moran-panel=full] canvas[role=img]');
  await wait(()=>stats()?.selected!=null&&canvas()?.dataset.axes&&canvas()?.dataset.renderer==='webgpu');
  await pause();
  const el=canvas(),rect=el.getBoundingClientRect(),{x,y,w,h,dx}=JSON.parse(el.dataset.axes);
  const point=(type,a,b)=>el.dispatchEvent(new PointerEvent('pointer'+type,{
    pointerId:23,button:0,bubbles:true,
    clientX:rect.left+x+w*(a-dx[0])/(dx[1]-dx[0]),clientY:rect.top+y+h*b
  }));
  // $31,500–$61,000 in standard-deviation units. No response filter.
  point('down',-.05139378047327441,0);
  point('move',1.4628152334318456,1);
  point('up',1.4628152334318456,1);
  await wait(()=>+root().dataset.count===18&&Math.abs(stats()?.selected-.03521764677603275)<1e-10);
  near(stats().other,.7502616456303023);
  return {selected:stats().selected,other:stats().other,renderer:canvas().dataset.renderer};
}
async function visitMoranScatterPlot(h){
  await h.load('ChicagoCCA',77);
  await h.open('moran','Space');
  const result={passed:true,distribution:await h.study(exerciseMoranScatterPlot,'distribution')};
  await h.capture('moran-random');
  result.save=await h.study(exerciseMoranScatterPlot,'quadrant');
  result.high=await h.selected(19);
  result.dynamic=await h.study(exerciseMoranScatterPlot,'regimes');
  result.brush=await h.selected(18);
  await h.capture('moran-regimes');
  result.static=await h.study(exerciseMoranScatterPlot,'static');
  await h.close();
  return result;
}
module.exports={visitMoranScatterPlot,exerciseMoranScatterPlot};
