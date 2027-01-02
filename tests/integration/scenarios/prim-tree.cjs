async function drivePrimTree(step){
  const q=s=>document.querySelector(s);
  const all=s=>Array.from(document.querySelectorAll(s));
  const tick=()=>new Promise(r=>setTimeout(r,24));
  async function wait(test){
    for(let i=0;i<600;i++){
      const error=q('.stat-view [role=alert]')?.textContent;
      if(error)throw Error(error);
      if(test())return;
      await tick();
    }
    throw Error(step+' '+test+' '+document.body.innerText.slice(0,270));
  }
  async function click(s){
    await wait(()=>q(s)&&!q(s).disabled);
    q(s).scrollIntoView({block:'nearest'});q(s).click();await tick();
  }
  async function set(s,value){
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,String(value));
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));await tick();
  }
  const stats=()=>q('[data-prim49]')?.dataset;
  const edges=()=>all('line[data-edge]');
  const round=x=>+Number(x).toFixed(6);
  const current=()=>({
    total:round(stats().total),threshold:round(stats().threshold),root:+stats().root,
    edges:edges().map(el=>[el.dataset.from,el.dataset.to,round(el.dataset.length)]),
    band:all('[data-band49]').length,
  });
  const selected=n=>wait(()=>all('.shape-map circle[data-selected=true]').length===n);
  if(step==='styled'){
    await wait(()=>stats()?.size==='77'&&edges().length===76);
    const map='.stat-view[data-study=mapView] ';
    const original=JSON.stringify(current());
    const first=()=>q(map+'circle[data-center-marker]');
    const start=first().getAttribute('cy');
    await click(map+'[data-map-basemap]');
    await set('#base36-source','atlas');
    await click('#base36-apply');
    await wait(()=>q(map+'[data-local-base]')&&first().getAttribute('cy')!==start);
    await set(map+'[data-stat-field="0"]','TOT_POP');
    await set(map+'[aria-label="Map type"]','geoquantile');
    await wait(()=>q(map+'[data-edit-palette] button'));
    await click(map+'[data-edit-palette] button');
    await click(map+'[data-ramp="ember"]');
    await wait(()=>q(map+'path[data-class="0"]')?.getAttribute('fill')==='#fff3d3');
    if(JSON.stringify(current())!==original||!q(map+'[data-local-base]'))throw Error('Restyling changed the tree or lost the basemap');
    const nodes=all(map+'circle[data-center-marker]');
    if(nodes.length!==77)throw Error('Missing centers');
    for(const edge of edges()){
      const node=nodes[+edge.dataset.edge];
      if(edge.dataset.to!==node.dataset.id||edge.getAttribute('x2')!==node.getAttribute('cx')||edge.getAttribute('y2')!==node.getAttribute('cy'))
        throw Error('Tree detached from node '+node.dataset.id);
    }
    return;
  }
  if(step==='initial'||step==='mean'){
    const n=step==='initial'?9:77;
    await wait(()=>+stats()?.size===n&&edges().length===n-1);
    if(step==='mean'){
      await set('#prim49-center','mean');
      await wait(()=>stats()?.center==='mean'&&edges().length===76);
    }
    const full=current();
    await click('#prim49-start');
    await wait(()=>stats()?.index==='0'&&!edges().length);
    await click('#prim49-band');
    if(step==='initial'){
      for(let i=1;i<=2;i++){
        await click('#prim49-next');await wait(()=>edges().length===i);
      }
      await click('#prim49-prev');await wait(()=>edges().length===1);
      await click('#prim49-next');await wait(()=>edges().length===2);
      await click('#prim49-endpoints');await selected(2);
    }else{
      await set('#prim49-step',5);
      await wait(()=>edges().length===5);
      await click('#prim49-reached');await selected(6);
      // Inspect the actual download without writing to the user's Downloads folder.
      const clickAnchor=HTMLAnchorElement.prototype.click,create=URL.createObjectURL;
      let file;
      try{
        URL.createObjectURL=blob=>{file=blob;return create.call(URL,blob)};
        HTMLAnchorElement.prototype.click=function(){};
        q('#geometry-save').click();
      }finally{HTMLAnchorElement.prototype.click=clickAnchor;URL.createObjectURL=create}
      const rows=(await file.text()).trim().split('\n');
      const length=rows.slice(1).reduce((sum,line)=>sum+Number(line.split(' ')[2]),0)/2;
      if(rows.length!==153||round(length)!==full.total)throw Error('GWT did not preserve the full projected tree');
    }
    return {full,part:current()};
  }
  if(step==='complete'){
    for(let i=3;i<=8;i++){
      await click('#prim49-next');
      await wait(()=>edges().length===i);
    }
    if(!q('#prim49-next').disabled)throw Error('Trace exceeds n-1');
    await click('#prim49-endpoints');await selected(2);
    return current();
  }
  if(step==='reverse'){
    const node=q('circle[data-slot="8"]');
    const rect=node.getBoundingClientRect();
    for(const type of ['pointerdown','pointerup'])node.dispatchEvent(new PointerEvent(type,
      {pointerId:49,button:0,bubbles:true,clientX:rect.left+rect.width/2,clientY:rect.top+rect.height/2}));
    await selected(1);
    await click('#prim49-root');
    await wait(()=>stats()?.root==='8'&&stats()?.index==='0');
    await set('#prim49-step',8);await wait(()=>edges().length===8);
    const answer=current();
    await click('#prim49-start');await wait(()=>!q('#prim49-step')&&edges().length===8);
    return answer;
  }
  throw Error(step);
}
async function visitPrimTree(h){
  await h.load('Prim49',9);
  await h.open('map-tree-display','Map');
  const toy=await h.study(drivePrimTree,'initial');
  toy.initialKeys=await h.selected(2);
  await h.capture('first');
  toy.complete=await h.study(drivePrimTree,'complete');
  toy.endKeys=await h.selected(2);
  await h.capture('complete');
  toy.reverse=await h.study(drivePrimTree,'reverse');
  toy.rootKeys=await h.selected(1);
  await h.close();
  await h.load('ChicagoCCA',77);
  await h.open('map-tree-display','Map');
  await h.study(drivePrimTree,'styled');
  await h.capture('styled');
  const city=await h.study(drivePrimTree,'mean');
  city.keys=await h.selected(6);
  await h.capture('chicago');
  await h.close();
  return {passed:true,toy,city};
}
module.exports={visitPrimTree};
