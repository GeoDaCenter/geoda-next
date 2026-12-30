const {inspectHistogram}=require('./parallel-coordinates.cjs');
const {setTimeMap}=require('../spatial-regimes-ui.cjs');
async function inspectConditionalBins(step,n){
  const root=()=>document.querySelector('[data-study=HISTOGRAM]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const tick=()=>new Promise(r=>setTimeout(r,20));
  async function wait(fn){
    for(let t=0;t<550;t++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
      if(fn())return;
      await tick();
    }
    throw Error(step+' '+fn+' '+root()?.innerText.slice(-245));
  }
  if(step!=='replace'){
    const m=q('[aria-label="Bin selection"]');
    m.value=step;m.dispatchEvent(new Event('change',{bubbles:true}));await tick();
  }
  const chart=q('canvas[data-layer=fallback]');
  const [,x,y]=JSON.parse(chart.dataset.intervals)[step==='replace'?1:0];
  const b=chart.getBoundingClientRect();
  for(const type of ['pointerdown','pointerup']){
    chart.dispatchEvent(new PointerEvent(type,{pointerId:180,button:0,bubbles:true,clientX:b.left+x,clientY:b.top+y}));
  }
  await wait(()=>+root().dataset.count===n&&+chart.dataset.selected===n);
  if(step==='replace')q('[data-map-summary130]').click();
  await wait(()=>+q('[data-summary130]')?.dataset.summary130===n);
  return all('[data-map130]').map(el=>[+el.dataset.active,+el.dataset.count,+el.querySelector('[data-expected130]').textContent]);
}
async function visitConditionalBins(h){
  await h.load('Oaxaca',570);
  await h.toolbar(require('./thematic-maps.cjs').selectMapAxes,'ppov_20','c_ptot12');
  const totals=await h.toolbar(setTimeMap,'ALTID');
  await h.open('HISTOGRAM','Explore');
  const bins=await h.study(inspectHistogram,0);
  const out={passed:true,totals,bins};
  for(const [step,n] of [['replace',73],['add',99],['subtract',73],['toggle',99]]){
    const map=await h.study(inspectConditionalBins,step,n);
    out[step]={map,keys:await h.selected(n)};
    if(step==='replace'||step==='add')await h.capture(step==='replace'?'second-bin':'both-bins');
  }
  await h.close();
  return out;
}
module.exports={visitConditionalBins};
