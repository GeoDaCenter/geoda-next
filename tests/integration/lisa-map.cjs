// Focused Figure 16.2 workflow, shared by the actual MCP and WebMCP clients.
async function lisaControls(step){
  const q=s=>document.querySelector('[data-study="lisa26"] '+s);
  const panel='[data-lisa-map="cluster"] ';
  const click=s=>q(panel+s).click();
  const wait=async fn=>{
    for(let i=0;i<150;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
      if(fn())return;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Missing LISA control '+fn);
  };
  if(step==='style'){
    const visible=s=>!!q(s)?.getClientRects().length;
    await wait(()=>visible('.lisa-summary'));
    for(const suffix of ['variable','weights','permutations','random','run','save']){
      if(visible('#lisa26-'+suffix))throw Error('Exposed configuration: '+suffix);
    }
    if(!visible('#lisa26-options')||!visible('#lisa26-filter')||q('.lisa-bar').offsetHeight>52)
      throw Error('Missing compact map toolbar');
    const svg=q(panel+'svg'),r=svg.getBoundingClientRect();
    svg.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:r.right-2,clientY:r.bottom-2}));
    await wait(()=>visible('#lisa26-random'));
    const menu=q('.lisa-actions').getBoundingClientRect(),root=q('.lisa-root').getBoundingClientRect();
    if(menu.right>root.right||menu.bottom>root.bottom)throw Error('Clipped context menu');
    q('#lisa-filter-menu').click();await wait(()=>visible('#lisa26-inference'));
    q('#lisa26-inference').click();await wait(()=>visible('#lisa26-alpha'));
    q('#lisa26-done').click();await wait(()=>!q('.lisa-popup'));
    q('#lisa26-options').click();await wait(()=>visible('#lisa-settings'));
    q('#lisa-settings').click();await wait(()=>visible('#lisa26-weights'));
    q('.lisa-setup footer button').click();await wait(()=>!visible('#lisa26-weights'));
    const legend=q(panel+'.lisa-legend').getBoundingClientRect(),canvas=q(panel+'svg').getBoundingClientRect();
    if(legend.right>canvas.left+1&&legend.bottom>canvas.top&&legend.top<canvas.bottom)
      throw Error('Overlapping legend');
    q('#lisa26-options').click();await wait(()=>visible('#lisa-display-menu'));
    q('#lisa-display-menu').click();await wait(()=>visible('#lisa-colors'));
    q('#lisa-colors').click();await wait(()=>visible(panel+'input[aria-label="High-High"]'));
    const input=q(panel+'input[aria-label="High-High"]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'#bd284d');
    input.dispatchEvent(new Event('input',{bubbles:true}));
    await wait(()=>q(panel+'input[aria-label="High-High"]').value==='#bd284d');
    click('.lm-colors .lisa-main');
    await wait(()=>q(panel+'path[data-category="1"]').getAttribute('fill')==='#bd284d');
    click('[data-lisa-cluster="1"]');
    await wait(()=>q('.lisa-summary').textContent.includes('40 selected'));
    return true;
  }
  await wait(()=>q(panel+'path[data-category="1"]')&&!q('.lisa-summary')&&q('[data-lisa-shape="circle"][aria-pressed=true]'));
  return q(panel+'path[data-category="1"]').getAttribute('fill');
}

async function lisaExercise(h,invoke){
  const check=(ok,label)=>{if(!ok)throw Error(label)};
  await h.load('Oaxaca',570);
  const {epoch}=await invoke('geoda_workspace_state',{});
  const call=(op,args)=>invoke('geoda_'+op,{epoch,...args});
  const {view}=await call('view_open',{kind:'lisa26',fields:['p_PHA10'],significance:true});
  const {id,summary}=view;
  check(summary.counts.join()==='454,40,48,12,16'&&summary.cuts.join()==='454,72,35,9','Figure 16.2 '+JSON.stringify(summary));
  if(h.attached)await h.attached('lisa26');
  await h.capture('local-moran');
  const image=await call('lisa_map',{id,map:'significance',output:'png'});
  check(image.width===1600&&image.height===900&&image.png,'PNG with legend');
  await h.study(lisaControls,'style');
  const hh=await call('lisa_map',{id,map:'cluster',output:'rows',category:1});
  check(hh.matches===40&&hh.rows.every(x=>x.selected&&x.p<=.05)&&hh.legend[1].color==='#bd284d','Selected High-High');
  const selected=await invoke('geoda_workspace_state',{});
  check(selected.selectedKeys.slice().sort().join()===hh.rows.map(row=>row.key).sort().join(),'Linked keys');
  const next=await call('view_update',{id,threshold:.01,shape:'circle',status:false});
  check(next.view.summary.counts.join()==='526,14,22,1,7','Updated threshold');
  check(await h.study(lisaControls,'updated')==='#bd284d','Lost color');
  const filtered=await call('lisa_map',{id,map:'cluster',output:'rows',category:1});
  check(filtered.rows.length===14&&filtered.rows.every(r=>hh.rows.some(x=>x.key===r.key&&x.p===r.p)),'Unexpected resampling');
  await call('view_close',{id});
  return {passed:true,counts:summary.counts,cuts:summary.cuts,selected:hh.rows.map(x=>x.key).sort(),
    filtered:filtered.rows.map(x=>x.key).sort(),image:[image.width,image.height]};
}
// Brush the entire right-hand geography. Identical projected extents mean
// an unmasked hit test would incorrectly select the other 340 rows too.
async function brushConditional(){
  const cells=[...document.querySelectorAll('[data-study="lisa26"] .lm-grid .lisa-cell')];
  const slots=cells.map(el=>[...el.querySelectorAll('[data-slot]')].map(p=>Number(p.dataset.slot)));
  if(slots.map(s=>s.length).join()!=='340,230'||new Set(slots.flat()).size!==570)
    throw Error('Missing or duplicated conditional polygons');
  const svg=cells[1].querySelector('svg');
  const send=(type,x,y)=>{
    const p=new DOMPoint(x,y).matrixTransform(svg.getScreenCTM());
    svg.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:42,button:0,clientX:p.x,clientY:p.y}));
  };
  send('pointerdown',-1,-1);send('pointermove',585,371);send('pointerup',585,371);
  for(let i=0;i<200;i++){
    if(cells[1].querySelector('button').dataset.selected==='230')return true;
    await new Promise(r=>setTimeout(r,15));
  }
  throw Error('Wrong conditional brush count');
}

async function conditionalExercise(h,invoke){
  const check=(ok,label)=>{if(!ok)throw Error(label)};
  await h.load('Oaxaca',570);
  const {epoch}=await invoke('geoda_workspace_state',{});
  const {view}=await invoke('geoda_view_open',{epoch,kind:'lisa26',fields:['p_PHA10'],significance:false,
    horizontalField:'p_PIND10',hm:'geojenks',hk:2});
  const {id,summary:{conditional}}=view;
  check(conditional?.axes[0].breaks[0]===47.18112755&&conditional.groups.map(g=>g.total).join()==='340,230',
    'Figure 16.15 '+JSON.stringify(conditional));
  if(h.attached)await h.attached('lisa26');
  await h.capture('conditional-moran');
  const read=opts=>invoke('geoda_lisa_map',{epoch,id,map:'cluster',output:'rows',...opts});
  const image=await read({output:'png'});
  check(image.png&&image.width===1600&&image.height===900,'Expected conditional PNG');
  await h.study(brushConditional);
  const selected=await h.selected(230);
  const keys=new Set();
  for(const {cell,total,counts} of conditional.groups){
    const rows=[];
    for(let page=0;page<Math.ceil(total/100);page++){
      const reply=await read({cell,page});
      check(reply.matches===total&&reply.pages===Math.ceil(total/100),'Incorrect cell paging');
      rows.push(...reply.rows);
    }
    check(rows.length===total&&rows.every(r=>r.cell===cell&&r.selected===(cell===1)),'Incorrect membership');
    for(const r of rows)keys.add(r.key);
    if(cell===1)check(selected.join()===rows.map(r=>r.key).sort().join(),'Brush leaked outside cell');
    for(const [category,n] of Object.entries(counts))
      check(rows.filter(r=>r.category===+category).length===n,'Incorrect local counts');
  }
  check(keys.size===570,'Expected 570 distinct keys');
  const hh=await read({cell:0,category:1});
  check(hh.matches===conditional.groups[0].counts[1]&&hh.rows.every(r=>r.category===1&&r.cell===0),'HH filter');
  await invoke('geoda_view_close',{epoch,id});
  return {passed:true,conditional,distinct:keys.size,selected,image:[image.width,image.height]};
}
// Change the permutation count via the sample window's own controls.
async function useBookPermutations(){
  const q=s=>document.querySelector('[data-study="lisa26"] '+s);
  const wait=async fn=>{
    for(let i=0;i<1200;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
      if(fn())return;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error('Conditional map failed to restore after changing permutations');
  };
  await wait(()=>q('[data-lisa-bin="1"]'));
  const ctrl=q('#lisa26-permutations');
  ctrl.value='99999';
  ctrl.dispatchEvent(new Event('change',{bubbles:true}));
  await wait(()=>!q('.lm-panel')&&q('#lisa26-permutations').value==='99999');
  q('#lisa26-run').click();
  await wait(()=>q('[data-lisa-bin="1"]'));
  return [...q('.lisa-legend').querySelectorAll('[data-lisa-cluster]')].map(el=>+el.dataset.n);
}
async function scopeExercise(h,invoke){
  await h.load('conditional-moran',570);
  if(h.attached)await h.attached('lisa26');
  const counts=await h.study(useBookPermutations);
  if(counts.join()!=='453,42,48,12,15')throw Error('Wrong high-permutation counts '+counts);
  await h.capture('conditional-99999');
  const {epoch,windows}=await invoke('geoda_workspace_state',{});
  const {id}=windows.find(w=>w.kind==='lisa26');
  const totals={};
  for(const scope of ['cores','neighbors','both']){
    const r=await invoke('geoda_lisa_map',{epoch,id,scope,map:'cluster',output:'rows'});
    if(r.scopeTotal!==r.matches||r.permutations!==99999)throw Error('Wrong selection scope');
    totals[scope]=r.scopeTotal;
  }
  if(totals.cores!==117||totals.neighbors!==257||totals.both!==374)throw Error(JSON.stringify(totals));
  await invoke('geoda_view_close',{epoch,id});
  return {passed:true,counts,totals};
}
module.exports={lisaExercise,conditionalExercise,scopeExercise};
