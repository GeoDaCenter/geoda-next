// The map brush rectangles come from the independent georeferencing in
// tests/reference/averages_chart.py. Neither UI is given any membership list.
const {panels}=require('../reference/averages-chart.json');
const mercator=y=>-Math.asinh(Math.tan(y*Math.PI/180));
const normalized=([x,y])=>[(x+98.552707334)/(98.552707334-93.867426772),
  (mercator(y)+0.3317717022533962)/(0.3317717022533962-0.27675136699219705)];
const center=([a,b])=>a.map((v,i)=>(v+b[i])/2);

async function setTimeMap(field){
  const pick=id=>document.querySelector('#theme-'+id);
  async function wait(test){
    for(let i=0;i<600;i++){
      if(document.querySelector('[role=alert]')?.textContent)throw Error(document.querySelector('[role=alert]').textContent);
      if(test())return;
      await new Promise(r=>setTimeout(r,24));
    }
    throw Error('Map setup '+test+' '+field);
  }
  await wait(()=>pick('field')&&document.querySelector('#layer-active')?.title.includes('570 observations'));
  for(const [id,value] of [['field',field],['method','geoquantile'],['k','6']]){
    if(pick(id)?.value===value)continue;
    pick(id).value=value;
    pick(id).dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>pick(id)?.value===value);
  }
  const legend=()=>document.querySelector('.gda-legend');
  await wait(()=>legend()?.dataset.mapField===field&&legend().dataset.method==='geoquantile'&&legend().dataset.k==='6');
  return Array.from(legend().querySelectorAll('[data-count]'),el=>+el.dataset.count);
}

async function readSpatialRegimes(kind,n){
  const root=()=>document.querySelector('[data-study="'+kind+'"]');
  const q=s=>root()?.querySelector(s);
  const model=()=>JSON.parse(root()?.dataset.numbers||'null');
  async function wait(test){
    for(let i=0;i<560;i++){
      if(q('[role=alert]')?.innerText)throw Error(q('[role=alert]').innerText);
      if(test())return;
      await new Promise(r=>setTimeout(r,24));
    }
    throw Error(kind+' '+n+' '+test+' '+root()?.innerText.slice(-360));
  }
  if(kind==='averages'){
    await wait(()=>q('.avg20[aria-busy=false]')&&q('[aria-label="Averages variable"]').value==='ppov_20');
    if(!n)return;
    await wait(()=>model()?.periods[0]?.selected.n===n&&+q('tbody td')?.innerText===n&&q('.av-anova'));
    const {periods:[v],comparison:{f,p,df}}=model();
    return {n,means:[v.selected.mean,v.unselected.mean],f,p,df};
  }
  await wait(()=>Math.abs(model()?.full?.slope.value+.272)<.0005&&q('canvas')?.dataset.renderer==='webgpu');
  if(!n)return;
  await wait(()=>+q('canvas').dataset.selected===n&&+q('[data-regime=Selected] td')?.innerText===n&&
    model()?.marked===n&&q('[data-chow]').innerText.includes('F(2, 566)'));
  const {full,selected,other,chow}=model();
  return {n,slope:full.slope.value,r2:full.r2,slopes:[selected.slope.value,other.slope.value],
    f:chow.f,p:chow.p,df:chow.df};
}

async function webTimeGesture(phase,[x,y]){
  const node=document.querySelector('.plot.map'),r=node.getBoundingClientRect();
  const [w,h]=node.fit??[r.width,r.height];
  node.dispatchEvent(new PointerEvent('pointer'+phase,{pointerId:43,button:0,
    buttons:phase==='up'?0:1,bubbles:true,clientX:r.left+r.width/2+(x-.5)*w,clientY:r.top+r.height/2+(y-.5)*h}));
  if(phase!=='up'&&!node.dataset.brushing)throw Error('Map did not capture pointer');
  if(phase==='up'&&!node.querySelector('.brush'))throw Error('Brush not retained');
}

async function visitSpatialRegimes(h){
  await h.load('Oaxaca',570);
  await h.toolbar(require('./scenarios/thematic-maps.cjs').selectMapAxes,'ppov_20','c_ptot12');
  const elevation=await h.toolbar(setTimeMap,'ALTID');
  const figures=[];
  const pointer=h.mapPointer??webTimeGesture;
  let previous;
  for(const [i,{figure,rectangle,ids}] of panels.entries()){
    const kind=i<3?'averages':'SCATTER';
    if(i===0||i===3){
      await h.open(kind,'Explore');
      await h.study(readSpatialRegimes,kind,0);
    }
    const box=rectangle.map(normalized),mid=center(box);
    // Same footprint within each series, except for the book's wider
    // final brush in Figure 7.26. Drag from inside the retained rectangle.
    const moving=i===1||i===2||i===4;
    const [start,end]=moving?[previous,mid]:box;
    await pointer('down',start);
    await pointer('move',end);
    const preview=await h.study(readSpatialRegimes,kind,ids.length);
    await pointer('up',end);
    const keys=await h.selected(ids.length);
    if(keys.join()!==ids.slice().sort().join())throw Error('Wrong polygon IDs '+figure);
    const stats=await h.study(readSpatialRegimes,kind,ids.length);
    if(JSON.stringify(stats)!==JSON.stringify(preview))throw Error('Preview changed on release '+figure);
    figures.push({figure,moving,preview:preview.n,stats,keys});
    if(i===1||i===4)await h.capture(i===1?'spatial-means':'spatial-regimes');
    if(i===2||i===5)await h.close();
    previous=mid;
  }
  return {elevation,figures};
}
module.exports={visitSpatialRegimes,setTimeMap,webTimeGesture,normalized};
