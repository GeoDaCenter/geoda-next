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
    await wait(()=>q(panel+'.lm-status'));
    for(const suffix of ['variable','weights','permutations','random','run','save']){
      const control=q('#lisa26-'+suffix);
      if(!control?.getClientRects().length)throw Error('Hidden Local Moran control: '+suffix);
    }
    const legend=q(panel+'.lisa-legend').getBoundingClientRect(),canvas=q(panel+'svg').getBoundingClientRect();
    if(legend.right>canvas.left+1&&legend.bottom>canvas.top&&legend.top<canvas.bottom)
      throw Error('Overlapping legend');
    click('.lm-more');await wait(()=>q(panel+'.lm-menu'));
    click('.lm-menu button');await wait(()=>q(panel+'input[aria-label="High-High"]'));
    const input=q(panel+'input[aria-label="High-High"]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'#bd284d');
    input.dispatchEvent(new Event('input',{bubbles:true}));
    await wait(()=>q(panel+'input[aria-label="High-High"]').value==='#bd284d');
    click('.lm-colors .lisa-main');
    await wait(()=>q(panel+'path[data-category="1"]').getAttribute('fill')==='#bd284d');
    click('[data-lisa-cluster="1"]');
    await wait(()=>q(panel+'.lm-status').textContent.includes('40 selected'));
    return true;
  }
  await wait(()=>q(panel+'path[data-category="1"]')&&!q(panel+'.lm-status')&&q('#lisa-brush').value==='circle');
  return q(panel+'path[data-category="1"]').getAttribute('fill');
}

async function lisaExercise(h,invoke){
  const check=(ok,label)=>{if(!ok)throw Error(label)};
  await h.load('Oaxaca',570);
  const {epoch}=await invoke('geoda_workspace_state',{});
  const call=(op,args)=>invoke('geoda_'+op,{epoch,...args});
  const {view}=await call('view_open',{kind:'lisa26',fields:['p_PHA10']});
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
module.exports={lisaExercise};
