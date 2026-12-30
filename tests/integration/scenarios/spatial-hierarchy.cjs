async function schc({menu,toolbar,call,drive,capture}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('SCHC: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Arizona14');
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Clusters','schc');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=clusters]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=schc]')));
    await toolbar(()=>document.querySelector('[data-command=schc]').click());
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('.region21 '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    async function set(s,v){
      const el=q(s);Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
      await wait(()=>q(s).value===v);
    }
    await wait(()=>q('[data-regional-setting=linkage]'));
    if(!q('[data-region-publish]').disabled||!q('[data-regional-setting=distance]').disabled)throw Error('Defaults');
    q('[data-clear-variables]').click();
    await wait(()=>!q('[data-candidate]:checked'));
    q('[data-candidate][value=ue90]').click();
    await set('[data-regional-setting=linkage]','complete');
    if(q('[data-regional-setting=distance]').disabled)throw Error('Complete linkage');
    await set('[data-regional-setting=k]','4');
    q('[data-region-explain]').click();
    q('button[type=submit]').click();
    await wait(()=>q('[data-cut="4"]'));
    if(q('[data-region-publish]').disabled||!q('[data-leaf-key="14"]'))throw Error('Cut controls');
    const label=q('[data-leaf-key="14"]');
    if(label.getBBox().x<486||label.getBBox().x+label.getBBox().width>q('.md-tree').viewBox.baseVal.width)throw Error('Label collides with branch or clip');
    const cut=q('[data-cut]');
    cut.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));
    await wait(()=>q('[data-cut="5"]')&&q('[data-regional-setting=k]').value==='5');
    cut.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}));
    await wait(()=>q('[data-cut="4"]'));
    q('[data-region-tab=steps]').click();
    const pick=()=>q('[data-step-pick]').dataset.stepPick.split(', ').map(Number).sort((a,b)=>a-b).join();
    await wait(()=>pick()==='8,14');
    q('[data-next-step]').click();
    await wait(()=>pick()==='8,9,14');
    q('[data-step-pick]').click();
    q('[data-region-tab=map]').click();
    await wait(()=>q('[data-regions] [data-selected=true]'));
    q('[data-show-tree]').click();
    await wait(()=>q('[data-spanning-tree]')?.children.length===10);
    q('[data-complete-tree]').click();
    await wait(()=>q('[data-spanning-tree]').children.length===13);
    q('[data-region-tab=tree]').click();
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  },'schc179');
  const fitted=async()=>(await state()).windows.find(w=>w.kind==='schc'&&w.ready);
  await wait(async()=> (await fitted())?.options.completeTree&&(await fitted()).options.regionPage==='tree');
  const {id,summary:a}=await fitted();
  if(+a.ratio.toFixed(6)!==.902224||a.cuts.length!==13||a.components.join()!=='1,1,1,1')throw Error('SCHC '+a.ratio);
  if(capture)await capture('schc');
  const tree=await call('geoda_cluster_tree',{epoch,id});
  const forest=await call('geoda_cluster_tree',{epoch,id,completeTree:false});
  if(tree.edges!==13||forest.edges!==10||!tree.gwt.startsWith('0 14 '))throw Error('GWT');
  const {view:b}=await call('geoda_view_update',{epoch,id,k:6,linkage:'ward',regionPage:'summary'});
  if(b.summary.k!==6||b.summary.counts.length!==6)throw Error('Recut');
  const {view:c}=await call('geoda_view_open',{epoch,kind:'schc',fields:['ue90'],k:4,linkage:'single',distance:'manhattan',regionPage:'map'});
  const out=await call('geoda_cluster_save',{epoch,id:c.id,field:'SCHC4'});
  return {ratio:a.ratio,tree:tree.edges,forest:forest.edges,cuts:a.cuts.length,ward:b.summary.counts,saved:out.rows};
}
module.exports={schc};
