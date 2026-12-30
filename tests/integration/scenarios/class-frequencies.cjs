async function inspectClassFrequencies(step){
  const q=s=>document.querySelector('.stat-view '+s);
  const all=s=>Array.from(document.querySelectorAll('[data-study=compare] '+s));
  const tick=()=>new Promise(r=>setTimeout(r,20));
  async function wait(test){
    for(let i=0;i<580;i++){
      if(q('[role=alert]'))throw Error(step+' '+q('[role=alert]').innerText);
      if(test())return;
      await tick();
    }
    throw Error(step+' '+test+' '+q('aside')?.innerText.slice(0,240));
  }
  async function set(s,v){
    await wait(()=>q(s)?.matches(':enabled')&&q('#compare-cells'));
    q(s).value=v;
    q(s).dispatchEvent(new Event('change',{bubbles:true}));
    await tick();
    await wait(()=>q('#compare-cells')&&q(s).value===v);
  }
  function event(el,type,x,y){
    el.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:73,button:0,clientX:x,clientY:y,buttons:type==='pointerup'?0:1}));
  }
  const read=()=>({
    matrix:all('#compare-cells [data-cell]').map(b=>+b.dataset.count),
    count:all('[data-bar73]').map(b=>+b.dataset.n),bins:all('[data-bar73]').map(b=>+b.dataset.hits),
    selected:all('[data-panel] [data-selected=true]').map(p=>+p.dataset.slot),
    cells:all('#compare-cells [data-selected]').map(b=>+b.dataset.selected)
  });
  if(step==='setup'){
    for(let i=0;i<2;i++)await set('[data-stat-field="'+i+'"]','housing');
    await set('#compare-style','geoquantile');
    await set('#compare-second','geoequal');
    await wait(()=>q('[data-panel=housing]')&&all('[data-cell]').length===25);
    q('#compare-bars').click();
    await wait(()=>all('[data-bar73]').length===5);
    const bar=q('[data-bar73="4"] rect');
    const r=bar.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
    event(bar,'pointerdown',x,y);event(bar,'pointerup',x,y);
    await wait(()=>read().bins[4]===7);
    return read();
  }
  if(step==='equal'){
    await set('#compare-style','geoequal');
    await wait(()=>read().bins[4]===7&&read().cells[24]===7);
    return read();
  }
  if(step==='natural'){
    await set('#compare-style','geojenks');
    await wait(()=>read().bins[4]===7);
    return read();
  }
  if(step==='brush'){
    const svg=q('[data-bars73]');
    const emit=(type,x,y)=>{
      const p=new DOMPoint(x,y).matrixTransform(svg.getScreenCTM());
      event(svg,'pointer'+type,p.x,p.y);
    };
    emit('down',300,218);emit('move',350,380);
    await wait(()=>q('[data-brush=active]')&&read().bins[2]===75);
    emit('up',350,380);
    await wait(()=>q('[data-brush=held]'));
    return read();
  }
  if(step==='move'){
    const svg=q('[data-bars73]');
    const emit=(type,x,y)=>{
      const p=new DOMPoint(x,y).matrixTransform(svg.getScreenCTM());
      event(svg,'pointer'+type,p.x,p.y);
    };
    emit('down',320,289);emit('move',435,289);
    await wait(()=>q('[data-brush=active]')&&read().bins[3]===73);
    emit('up',435,289);
    await wait(()=>q('[data-brush=held]'));
    return read();
  }
  await set('#compare-style','box15');
  await set('#compare-second','octiles');
  await wait(()=>read().matrix.length===48&&read().count.length===8);
  const info=read();
  const first=info.matrix.indexOf(Math.max(...info.matrix));
  all('[data-cell]')[first].click();
  await wait(()=>read().cells[first]===info.matrix[first]);
  const result=read();
  q('#compare-bars').click();
  await wait(()=>!q('[data-bar73]'));
  return result;
}
async function visitClassFrequencies(h){
  await h.load('Ceara',184);
  await h.toolbar(require('./thematic-maps.cjs').selectMapAxes,'housing','sanitation');
  const theme=await h.toolbar(require('./custom-classes.cjs').inspectCustomLegend,'init');
  await h.open('compare','Map');
  const report={passed:true,theme};
  for(const action of ['setup','equal','natural','brush','move','mixed']){
    const r=await h.study(inspectClassFrequencies,action);
    if(action==='mixed')r.right=await h.linked('second',async n=>{
      for(let i=0;i<400;i++){
        const picked=document.querySelectorAll('.stat-view[data-compact=true]:not([data-study]) [data-panel] [data-selected=true]');
        if(picked.length===n)return Array.from(picked,p=>+p.dataset.slot);
        await new Promise(resolve=>setTimeout(resolve,25));
      }
      throw Error('Missing selection on second map');
    },r.selected.length);
    r.keys=await h.selected(r.selected.length);
    if(action==='setup'||action==='equal'||action==='move'||action==='mixed')await h.capture(action);
    report[action]=r;
  }
  return report;
}
module.exports={visitClassFrequencies};
