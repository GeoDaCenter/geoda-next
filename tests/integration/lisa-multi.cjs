// GeoDa I §§18.4–18.5. The same steps run through stdio MCP and WebMCP.
async function controls(step){
  const q=s=>document.querySelector(s);
  async function wait(f){
    for(let i=0;i<1200;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
      if(f())return;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(step+' timed out '+document.body.innerText.slice(-280));
  }
  if(step==='pcp'){
    await wait(()=>q('.lisa-work .lisa-panel:first-child canvas[role=img]')&&q('[data-lisa-cluster="1"]'));
    if(!q('.lisa-work .lisa-panel:first-child').textContent.includes('Parallel Coordinate'))throw Error('PCP missing');
    q('[data-lisa-cluster="2"]').click();
    await wait(()=>+q('[data-lisa-cluster="2"]').dataset.selected>0);
    return +q('[data-lisa-cluster="2"]').dataset.selected;
  }
  if(step==='positive'){
    await wait(()=>q('[data-lisa-cluster="1"]')?.dataset.n==='23');
    q('[data-lisa-cluster="1"]').click();
    await wait(()=>q('[data-lisa-cluster="1"]').dataset.selected==='23');
    return true;
  }
  if(step==='match'){
    await wait(()=>q('[data-match-card="2"]'));
    q('[data-match-card="2"]').click();
    await wait(()=>+q('[data-study=neighborMatch]').dataset.count===10);
    return true;
  }
  if(step==='exceptions'){
    await wait(()=>q('[data-group84="only"]'));
    q('[data-group84="only"]').click();
    await wait(()=>q('[data-study=neighborMatch]').dataset.count==='4');
    q('[data-inspect84]').click();
    await wait(()=>q('.nm-details84'));
    return [...document.querySelectorAll('[data-slot84]')].map(t=>[t.cells[0].textContent,+t.cells[1].textContent,+t.cells[2].textContent]);
  }
  if(step==='rankOrder'){
    const picker=q('[aria-label="Inspect site"]');
    if(picker.options.length!==4)throw Error('Exception set lost');
    const next=picker.options[1];
    picker.value=next.value;
    picker.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('[aria-label="Inspect site"]').value===next.value&&!picker.disabled);
    q('button[title="Sort by attribute rank"]').click();
    await wait(()=>q('th[aria-sort="ascending"]'));
    return [...document.querySelectorAll('[data-slot84]')].map(t=>[t.cells[0].textContent,+t.cells[1].textContent,+t.cells[2].textContent]);
  }
  q('#neighbor28-settings').click();
  await wait(()=>q('#neighbor28-settings').ariaExpanded==='true');
  const candidate=q('#lisa28-fields [data-candidate]:checked');
  candidate.closest('details').open=true;
  candidate.click();
  await wait(()=>!candidate.checked&&!q('[data-match-graph]'));
  candidate.click();
  await wait(()=>candidate.checked);
  return true;
}
module.exports=async function multi(h,invoke){
  const check=(ok,text)=>{if(!ok)throw Error(text)};
  const state=()=>invoke('geoda_workspace_state',{});
  await h.load('geary-multi',791);
  if(h.attached)await h.attached('gearyMulti');
  const n=await h.study(controls,'pcp');
  const selected=await h.selected(n);
  const first=await state(),source=first.windows.find(w=>w.kind==='gearyMulti');
  const args={epoch:first.epoch,id:source.id,map:'cluster'};
  const negatives=await invoke('geoda_lisa_map',{...args,output:'rows',category:2});
  check(negatives.legend.map(c=>c.n).join()==='452,337,2','Geary legend');
  check(negatives.matches===n&&negatives.rows.every(r=>r.selected)&&negatives.rows.map(r=>r.key).sort().join()===selected.join(),'Negative cluster selection');
  await invoke('geoda_view_update',{epoch:first.epoch,id:source.id,permutations:99999,correction:'bonferroni'});
  await h.study(controls,'positive');
  const positives=await h.selected(23);
  const corrected=await invoke('geoda_lisa_map',{...args,output:'rows',category:1});
  check(corrected.legend.map(c=>c.n).join()==='768,23,0'&&corrected.rows.map(r=>r.key).sort().join()===positives.join(),'Figure 18.11');
  const image=await invoke('geoda_lisa_map',{...args,output:'png'});
  check(image.png&&image.width===1600,'Multivariate PNG');
  await h.capture('multivariate-geary');
  await invoke('geoda_view_close',{epoch:first.epoch,id:source.id});
  await h.load('neighbor-match',791);
  if(h.attached)await h.attached('neighborMatch');
  await h.study(controls,'match');
  const keys=await h.selected(10);
  const {epoch,windows}=await state(),{id,summary}=windows.find(w=>w.kind==='neighborMatch');
  const read=opts=>invoke('geoda_neighbor_match',{epoch,id,...opts});
  const counts=summary.counts.map(c=>c.n);
  check(counts.join()==='680,101,10','Cardinalities '+counts);
  const significant=await read({group:'matches'});
  check(significant.matches===10&&significant.rows.map(r=>r.key).sort().join()===keys.join()&&
    significant.rows.every(r=>r.selected&&r.shared.length===2&&r.p<=.001),'Match sites');
  await h.capture('neighbor-cardinality');
  const {view}=await invoke('geoda_view_update',{epoch,id,matchPanel:'compare',matchPermutations:99999,bonferroni:true});
  const sizes=['both','matchOnly','gearyOnly'].map(k=>view.summary[k]);
  check(sizes.join()==='6,4,17','Figure 18.17 '+sizes);
  await h.capture('neighbor-comparison');
  const both=await read({group:'both'}),other=await read({group:'gearyOnly'});
  check([...both.rows,...other.rows].map(r=>r.key).sort().join()===positives.join(),'Geary map and comparison disagree');
  const only=await read({group:'matchOnly'}),ranks=[];
  check(only.rows.length===4,'Expected four exceptions');
  for(const {key,shared,local} of only.rows){
    const row=await read({key});
    check(row.candidates===790&&row.rows.length===10&&Math.abs(row.geary-local)<1e-8,'Invalid distances '+key);
    const common=row.rows.filter(r=>r.overallRanks.every(n=>n<=6)).map(r=>r.key);
    check(common.sort().join()===shared.sort().join(),'Shared ranks '+key);
    ranks.push({key,rows:row.rows.map(r=>[r.key,...r.overallRanks])});
  }
  const ui=await h.study(controls,'exceptions');
  check(ranks.some(r=>JSON.stringify(r.rows)===JSON.stringify(ui)),'Inspector ranks differ');
  const ordered=await h.study(controls,'rankOrder');
  check(ranks.some(r=>JSON.stringify(r.rows.slice().sort((a,b)=>a[2]-b[2]))===JSON.stringify(ordered)),'Attribute ranking');
  await h.capture('neighbor-ranks');
  await h.study(controls,'edit');
  check(!(await state()).windows.find(v=>v.id===id)?.ready,'Stale recipe after variable edit');
  await h.close();
  return {passed:true,geary:negatives.legend.map(c=>c.n),positives,counts,keys,sizes,ranks};
};

// Figure 18.11. Component numbers in the tool follow the on-screen selector.
module.exports.cores=async function cores(h,invoke){
  await h.load('ChicagoSDOH',791);
  const {epoch}=await invoke('geoda_workspace_state',{});
  const fields=['ChldPvt14','EP_CROWD','EP_UNINSUR'];
  const {view:{id}}=await invoke('geoda_view_open',{epoch,kind:'gearyMulti',fields,weights:'@knn',
    neighborCount:6,metric:'euclidean',epsg:3435,threshold:.01,correction:'bonferroni',permutations:99999,
    scatter:true,significance:false});
  if(h.attached)await h.attached('gearyMulti');
  const read=(links,component)=>invoke('geoda_lisa_map',{epoch,id,map:'cluster',output:'rows',links,...(component?{component}:{})});
  const all=await read('mutual'),mutual=await read('mutual',2),either=await read('either',2);
  if(all.matches!==23||mutual.matches!==3||either.matches!==4)throw Error('Unexpected connected core counts');
  const keys=mutual.rows.map(r=>r.key);
  for(const r of [...mutual.rows,...either.rows]){
    const original=all.rows.find(v=>v.key===r.key);
    if(r.component!==2||r.local!==original.local||r.p!==original.p)throw Error('Component changed the test');
  }
  const {revision}=await invoke('geoda_workspace_state',{});
  await invoke('geoda_selection',{epoch,revision,keys,mode:'replace'});
  const selected=await h.selected(3);
  if(keys.slice().sort().join()!==selected.join())throw Error('Incorrect PCP sites');
  await h.study(async()=>{
    for(let i=0;i<240;i++){
      const canvas=document.querySelector('[data-study=gearyMulti] canvas[role=img]');
      if(canvas?.dataset.selected==='3'&&document.querySelector('[data-lisa-cluster="1"]')?.dataset.selected==='3')return true;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error('PCP and map selections differ');
  });
  await h.capture('connected-geary');
  await invoke('geoda_view_close',{epoch,id});
  return {passed:true,mutual:keys,either:either.rows.map(r=>r.key),count:all.matches};
};
