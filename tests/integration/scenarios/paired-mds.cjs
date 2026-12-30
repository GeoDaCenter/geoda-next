const {driveSpatialPca}=require('../spatial-pca-ui.cjs');
async function inspectPairedMap(step){
  const q=s=>document.querySelector('.atool '+s);
  const all=s=>Array.from(document.querySelectorAll('.atool '+s));
  const tick=()=>new Promise(r=>setTimeout(r,18));
  async function wait(test){
    for(let i=0;i<1350;i++){
      if(test())return;
      if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
      await tick();
    }
    throw Error(step+' '+test+' '+q('.paired70')?.textContent.slice(0,260));
  }
  async function click(s){
    await wait(()=>q(s)?.matches(':enabled'));
    q(s).click();await tick();
  }
  async function set(s,v){
    await wait(()=>q(s)?.matches(':enabled'));
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,String(v));
    el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
    await tick();
    if(q(s).value!==String(v))throw Error(s+' '+v+' '+q(s).value);
  }
  const rows=()=>all('[data-map70] path[data-slot]').sort((a,b)=>a.dataset.slot-b.dataset.slot);
  const bands=()=>all('[data-key70]').map(b=>+b.dataset.count);
  const points=()=>all('[data-scatter] circle[data-slot]');
  const ids=els=>els.map(p=>+p.dataset.slot);
  const map=()=>ids(rows().filter(p=>p.dataset.linked==='true'));
  const plot=()=>ids(points().filter(p=>p.getAttribute('opacity')==='1'));
  const legend=()=>all('[data-key70]').reduce((a,b)=>a+Number(b.dataset.hits),0);
  async function synced(n){
    await wait(()=>map().length===n&&legend()===n&&map().join()===plot().join());
    return map();
  }
  function event(el,type,x,y){
    el.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:70,button:0,clientX:x,clientY:y,buttons:type==='pointerup'?0:1}));
  }
  if(step==='run'){
    await wait(()=>q('[data-study-example]'),'textbook fields');
    q('[data-study-example]').click();
    await wait(()=>q('[data-variable]'),'selected fields');
    await set('[data-mds-method]','smacof');
    await click('form button[type=submit]');
    await wait(()=>q('[data-mds-close]'),'coordinate prompt');
    q('[data-mds-close]').click();
    await click('[data-compare70]');
    await set('[data-field70]','TE_OUT_13');
    await click('[data-run70]');
    await click('[data-key70="0"]');
    return {selected:await synced(43),classes:rows().map(p=>+p.dataset.class),bands:bands()};
  }
  if(step==='clusters'){
    await set('[data-method70]','lisa');
    await set('[data-weights70]','italy_q');
    await set('[data-perm70]',99999);
    await click('[data-run70]');
    await click('[data-key70="1"]');
    const selected=await synced(23);
    q('.paired70').scrollIntoView({block:'center'});
    return {selected,classes:rows().map(p=>+p.dataset.class),bands:bands(),coordinates:points().map(p=>p.dataset.coordinate.split(',').map(Number))};
  }
  if(step==='plot'){
    const svg=q('[data-scatter]');
    const at=(a,b)=>new DOMPoint(a,b).matrixTransform(svg.getScreenCTM());
    // Preserve the same data-domain rectangle after adding axis margins.
    const xs=points().map(p=>p.cx.baseVal.value),ys=points().map(p=>p.cy.baseVal.value);
    const X=x=>Math.min(...xs)+(Math.max(...xs)-Math.min(...xs))*(x-35)/430;
    const Y=y=>Math.min(...ys)+(Math.max(...ys)-Math.min(...ys))*(y-25)/215;
    const a=at(X(120),Y(85)),b=at(X(245),Y(195));
    const picked=ids(points().filter(p=>p.cx.baseVal.value>=X(120)&&p.cx.baseVal.value<=X(245)
      &&p.cy.baseVal.value>=Y(85)&&p.cy.baseVal.value<=Y(195)));
    if(!picked.length)throw Error('empty box');
    event(svg,'pointerdown',a.x,a.y);event(svg,'pointermove',b.x,b.y);
    await wait(()=>q('[data-scatter] [data-brush=active]'));
    event(svg,'pointerup',b.x,b.y);
    await wait(()=>q('[data-scatter] [data-brush=held]'));
    const selected=await synced(picked.length);
    if(selected.join()!==picked.join())throw Error('MDS brush');
    return selected;
  }
  await set('[data-alpha70]',.05);
  await wait(()=>bands()[1]>23);
  const item=rows()[1],svg=q('[data-map70]');
  const p=new DOMPoint(...item.dataset.center.split(',').map(Number)).matrixTransform(svg.getScreenCTM());
  event(item,'pointerdown',p.x,p.y);event(item,'pointerup',p.x,p.y);
  return {selected:await synced(1),bands:bands()};
}
async function visitPairedMds(h){
  await h.load('ItalyBanks',261);
  await h.open('weights22','Tools');
  const links=await h.study(driveSpatialPca,'weights');
  await h.close();
  await h.open('mds','Clusters');
  const ui=step=>h.study(inspectPairedMap,step);
  const bins=await ui('run');
  bins.keys=await h.selected(43);
  const clusters=await ui('clusters');
  clusters.keys=await h.selected(23);
  await h.capture('lisa-mds');
  const plot=await ui('plot');
  const keys=await h.selected(plot.length);
  await h.capture('selection-mds');
  const map=await ui('map');
  map.keys=await h.selected(1);
  return {passed:true,links,bins,clusters,plot,keys,map};
}
module.exports={visitPairedMds};
