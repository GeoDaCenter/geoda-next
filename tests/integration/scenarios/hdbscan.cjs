async function hdb({menu,toolbar,call,drive,capture}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('HDBScan: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ItalyBanks');
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Clusters','hdbscan30');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=clusters]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=hdbscan30]')));
    await toolbar(()=>document.querySelector('[data-command=hdbscan30]').click());
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('.region21 '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('article')?.innerText.slice(0,260));
    };
    async function set(s,v){
      const el=q(s);Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
      await wait(()=>q(s).value===v);
    }
    await wait(()=>q('[data-density-preset=book]'));
    if(q('[data-regional-setting=minSize]').value!=='10'||q('[data-regional-setting=minPts]').value!=='10')throw Error('Defaults');
    q('[data-density-preset=book]').click();
    await wait(()=>q('[data-regional-setting=tieOrder]').value==='classic');
    await set('[data-db-output]','CLASS10');
    q('button[type=submit]').click();
    await wait(()=>q('[data-hdb-panel=map]')&&q('[data-density-group="5"]'));
    if(q('[data-plane]').getBoundingClientRect().width===0||q('[data-condensed]').getBoundingClientRect().width)throw Error('Map');
    q('[data-density-group="5"]').click();
    await wait(()=>q('[data-plane] [data-selected=true]'));
    q('[data-hdb-save]').click();
    await wait(()=>q('.d30-save').open);
    if(q('[data-density-field=CL]').value!=='CLASS10')throw Error('Label');
    const p=q('[data-density-field=HDB_PVAL]');
    p.closest('label').querySelector('input[type=checkbox]').click();
    await wait(()=>p.disabled);
    await set('[data-density-field=HDB_OUT]','hdb_core');
    await wait(()=>q('[data-density-save]').disabled);
    await set('[data-density-field=HDB_OUT]','Out10');
    await wait(()=>!q('[data-density-save]').disabled);
    q('.d30-save').open=false;
    await set('[data-density-layer]','membership');
    await wait(()=>q('[data-score78="5"]'));
    const bin=q('[data-score78="0"]');
    if(+bin.dataset.n!==69)throw Error('Membership noise class '+bin.dataset.n);
    q('[data-hdb-panel=condensed]').click();
    await wait(()=>q('[data-condensed]').getBoundingClientRect().width);
    const branch=q('[data-retained=true]');
    if(!branch||!q('[data-condensed] [data-size="261"]')||!q('[data-branch="0"] rect'))throw Error('Density bands');
    const root=q('[data-branch="0"] rect');
    if(+root.getAttribute('y')!==12||+branch.querySelector('rect').getAttribute('y')<=12)throw Error('Density axis');
    q('[data-density-group="5"]').dispatchEvent(new MouseEvent('click',{bubbles:true}));
    branch.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
    await wait(()=>branch.getAttribute('aria-pressed')==='true');
    if(q('[data-branch="0"]').getAttribute('aria-pressed')!=='mixed'||q('[data-branch="0"] ellipse'))throw Error('Partial selection');
    const edge=branch.querySelector('.branch-edge');
    branch.focus();
    if(getComputedStyle(branch).outlineStyle!=='none'||getComputedStyle(edge).vectorEffect!=='non-scaling-stroke')
      throw Error('Branch focus or selection scales with the SVG');
    const click=el=>el.dispatchEvent(new MouseEvent('click',{bubbles:true}));
    const selected=()=>branch.getAttribute('aria-pressed')==='true'&&q('[data-plane] [data-selected=true]');
    const cleared=()=>q('[data-branch="0"]').getAttribute('aria-pressed')==='false'&&
      !q('[data-plane] [data-selected=true]')&&q('[data-clear-tree]').disabled;
    // Clicking the actual contour must not bubble into the background clear.
    for(const clear of [()=>click(edge),()=>click(q('[data-condensed]')),()=>q('[data-clear-tree]').click(),
      ()=>branch.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))]){
      clear();
      await wait(cleared);
      click(edge);
      await wait(selected);
    }
    q('[data-hdb-panel=tree]').click();
    await wait(()=>q('.md-tree').getBoundingClientRect().width>0);
    q('[data-hdb-panel=condensed]').click();
    await wait(()=>q('[data-condensed]').getBoundingClientRect().width);
    q('[data-condensed]').scrollIntoView({block:'nearest'});
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  },'hdb177');
  const fitted=async()=>(await state()).windows.find(w=>w.kind==='hdbscan30'&&w.ready);
  await wait(async()=> (await fitted())?.options.panel==='condensed');
  const {id,summary:a}=await fitted();
  if(a.retained.length!==7||a.noise!==69||a.counts.join()!=='67,41,22,20,19,13,10')throw Error('Fig 20.18 '+a.counts);
  if(capture)await capture('condensed');
  const {view:v}=await call('geoda_view_update',{epoch,id,layer:'outlier',mapSpace:'geography',shape:'line'});
  if(v.options.panel!=='map'||v.options.mapSpace!=='geography'||v.options.layer!=='outlier')throw Error('GLOSH');
  const {rows}=await call('geoda_cluster_rows',{epoch,id,limit:100});
  let rejected=false;
  try{await call('geoda_cluster_save',{epoch,id,coreField:'core10',membershipField:'CORE10'})}catch(e){rejected=true}
  if(!rejected)throw Error('Duplicate');
  const out=await call('geoda_cluster_save',{epoch,id,field:'Class10',coreField:'Core10',membershipField:'Prob10',outlierField:'Out10'});
  const check=await call('geoda_table_read',{epoch:out.epoch,fields:out.fields,limit:100});
  if(out.rows!==261||rows.some((r,i)=>[r.cluster,r.coreDistance,r.membership,r.outlier].some((v,j)=>Math.abs(check.rows[i].values[j]-v)>1e-10)))throw Error('Measures');
  return {counts:a.counts,branches:a.branches.length,retained:a.retained,noise:a.noise,written:out.rows,fields:out.fields};
}
module.exports={hdb};
