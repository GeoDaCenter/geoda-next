async function linkedLisa({call,toolbar,drive,capture,menu}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const {view:main}=await call('geoda_view_open',{epoch,kind:'lisa26',fields:['p_PHA10'],cluster:true,significance:true,permutations:999,seed:123456789,ranges:6});
  async function wait(cuts){
    let pair;
    for(let i=0;i<800;i++){
      const {windows}=await call('geoda_workspace_state',{});
      const child=windows.find(w=>w.sourceId===main.id&&w.role==='significance');
      const parent=windows.find(w=>w.id===main.id);
      pair={child,parent};
      if(child?.ready&&parent?.ready&&child.summary?.cuts.join()===cuts&&parent.summary.cuts.join()===cuts)return pair;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(JSON.stringify([pair.child,pair.parent?.summary?.cuts]));
  }
  const {child}=await wait('454,72,35,9');
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-linked-lisa] '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    await wait(()=>q('.lm-canvas svg'));
    q('.lm-canvas svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('[data-submenu=random]'));
    q('[data-submenu=random]').click();
    await wait(()=>q('[data-submenu=custom]'));
    for(const n of [99,199,499,999])if(!q('[data-repeat="'+n+'"]'))throw Error('preset '+n);
    q('[data-submenu=custom]').click();
    await wait(()=>q('[data-linked-random]'));
    const form=q('form[data-linked-random]');
    const el=form.elements.permutations;
    if(el.value!=='999'||form.elements.seed.value!=='123456789'||form.elements.ranges.value!=='6')throw Error('defaults');
    el.value='100000';
    if(form.checkValidity())throw Error('invalid custom');
    el.value='99999';
    form.querySelector('[type=submit]').click();
  },'linkedLisa288');
  const {child:result,parent}=await wait('453,70,34,11,1,1');
  if(result.id!==child.id||parent.summary.counts.join()!=='453,42,48,12,15'||parent.options.permutations!==99999)throw Error('linked rerun');
  const id=child.id;
  let rejected=false;
  try{await call('geoda_view_update',{epoch,id,threshold:.01,permutations:99})}catch{rejected=true}
  if(!rejected)throw Error('mixed update');
  const {view}=await call('geoda_view_update',{epoch,id,threshold:.01});
  if(view.summary.cutoff!==.01||view.version<=result.version)throw Error('stale');
  const filtered=await wait('523,34,11,1,1');
  if(filtered.child.id!==id||filtered.parent.options.threshold!==.01)throw Error('lost map');
  if(capture)await capture('significance','[data-linked-lisa]');
  const rows=await call('geoda_lisa_map',{epoch,id,map:'significance',category:1,output:'rows'});
  if(rows.matches!==34)throw Error('stale rows');
  return {cuts:result.summary.cuts,counts:parent.summary.counts,filtered:view.summary.cuts,rows:rows.matches};
}
module.exports={linkedLisa};
