async function driveClusterScores(action){
  const root=()=>document.querySelector('[data-study=hdbscan30]');
  const q=s=>root()?.querySelector(s),all=s=>[...root().querySelectorAll(s)];
  async function wait(ok){
    for(let i=0;i<600;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').innerText);
      if(ok())return;
      await new Promise(r=>setTimeout(r,15));
    }
    throw Error('Density score '+action+' '+root()?.innerText.slice(0,250));
  }
  const selected=s=>all(s+' [data-slot]'+'[data-selected="true"]').map(e=>+e.dataset.slot);
  async function changeMap(target){
    q('[data-lisa-trigger]').click();
    await wait(()=>q('.lisa-actions:not([hidden]) [data-density-space]'));
    q('[data-density-space]').click();
    await wait(()=>q(target)&&all('.d30-maps section').length===1);
  }
  const hits=async n=>{
    await wait(()=>+root().dataset.count===n&&selected('[data-plane]').length===n);
    const slots=selected('[data-plane]');
    await changeMap('[data-regions]');
    await wait(()=>slots.join()===selected('[data-regions]').join());
    await changeMap('[data-plane]');
    return slots;
  };
  if(action==='membership'||action==='outlier'){
    if(action==='membership'){
      await wait(()=>q('[data-density-preset=banks]:enabled'));
      q('[data-density-preset=banks]').click();
      await wait(()=>!q('[data-density-summary]'));
      q('button[type=submit]').click();
      await wait(()=>q('[data-condensed]')&&all('[data-plane] [data-slot]').length===261);
    }
    const select=q('[data-density-layer]');
    select.value=action;select.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('[data-scores78]')&&all('[data-score78]').length===6&&
      q('[data-scores78] strong').textContent.includes(action==='membership'?'Membership':'GLOSH'));
    q('[data-scores78]').scrollIntoView({block:'start'});
    const bins=all('[data-score78]').map(b=>[+b.dataset.limit,+b.dataset.n]);
    const fills=s=>all(s+' [data-slot]').map(e=>e.getAttribute('fill'));
    const colors=fills('[data-plane]');
    await changeMap('[data-regions]');
    if(colors.join()!==fills('[data-regions]').join())throw Error('Score shading differs between maps');
    await changeMap('[data-plane]');
    if(action==='membership'&&new Set(colors).size!==6)throw Error('Natural Breaks colors');
    q('[data-score78="5"]').click();
    const slots=await hits(action==='membership'?71:20);
    return {bins,slots,selected:all('[data-score78]').map(b=>+b.dataset.hits)};
  }
  const svg=q('[data-condensed]');
  if(action==='zoom'){
    q('[data-hdb-panel=condensed]').click();
    await wait(()=>svg.getBoundingClientRect().width);
    svg.scrollIntoView({block:'center'});
    const prior=svg.getAttribute('viewBox').split(' ').map(Number);
    const p=new DOMPoint(prior[2]*.75,prior[3]*.25).matrixTransform(svg.getScreenCTM());
    svg.dispatchEvent(new WheelEvent('wheel',{clientX:p.x,clientY:p.y,deltaY:-100,bubbles:true,cancelable:true}));
    await wait(()=>+q('[data-zoom78]').dataset.zoom78===1.25);
    const box=svg.getAttribute('viewBox').split(' ').map(Number);
    if(Math.abs(box[0]/prior[2]-.15)>.01||Math.abs(box[1]/prior[3]-.05)>.01)throw Error('lost zoom anchor '+box);
    q('[data-branch="3"]').dispatchEvent(new MouseEvent('click',{bubbles:true}));
    return {scale:+q('[data-zoom78]').dataset.zoom78,anchor:true,slots:await hits(41)};
  }
  q('[aria-label="Reset zoom"]').click();
  await wait(()=>+q('[data-zoom78]').dataset.zoom78===1);
  return {box:svg.getAttribute('viewBox').split(' ').map(Number),slots:await hits(41)};
}
async function visitClusterScores(h){
  await h.load('ItalyBanks',261);
  await h.open('hdbscan30','Clusters');
  const out={passed:true};
  for(const [action,n] of [['membership',71],['outlier',20],['zoom',41],['reset',41]]){
    out[action]=await h.study(driveClusterScores,action);
    out[action].keys=await h.selected(n);
    if(action==='membership'||action==='zoom')await h.capture(action);
  }
  await h.close();
  return out;
}
module.exports={visitClusterScores};
