async function density({menu,toolbar,call,drive,capture}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('DBScan: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ItalyBanks');
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Clusters','dbscan30');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=clusters]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=dbscan30]')));
    await toolbar(()=>document.querySelector('[data-command=dbscan30]').click());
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
    await wait(()=>q('[data-db-method=star]'));
    if(!q('[data-db-method=dbscan]').checked||q('[data-db-output]').value!=='CL'||q('[data-regional-setting=minSize]'))throw Error('Defaults');
    q('[data-density-preset=dbscan50-10]').click();
    await wait(()=>q('[data-radius]').value==='50');
    await set('[data-db-output]','BankDB');
    q('button[type=submit]').click();
    await wait(()=>q('[data-db-display]')&&q('[data-regions]'));
    const shown=sel=>q(sel)?.getBoundingClientRect().width>0;
    if(shown('[data-plane]')||!shown('[data-regions]')||q('[data-density-field=CL]').value!=='BankDB')throw Error('Geography or field');
    await set('[data-db-display]','role');
    await wait(()=>q('[data-density-role=Border]'));
    q('[data-density-role=Border]').click();
    await wait(()=>q('[data-regions] [data-selected=true]'));
    q('[data-regions]').dispatchEvent(new MouseEvent('contextmenu',{button:2,bubbles:true,cancelable:true}));
    await wait(()=>q('[data-density-space]'));
    q('[data-density-space]').click();
    await wait(()=>shown('[data-plane]')&&!shown('[data-regions]'));
    const dot=q('[data-plane] [data-selected=true]');
    if(!dot||dot.getAttribute('fill')!=='#7951aa'||dot.getAttribute('stroke')!=='#ff6313')throw Error('Selected border color');
    q('[data-db-tab=summary]').click();
    await wait(()=>shown('[data-db-report] table')&&!shown('[data-plane]'));
    q('[data-db-report]').dispatchEvent(new MouseEvent('contextmenu',{button:2,bubbles:true,cancelable:true}));
    await wait(()=>q('[data-summary-action=all]'));
    q('[data-summary-action=all]').click();
    if(!window.getSelection().toString().includes('XKM'))throw Error('Summary');
    window.getSelection().removeAllRanges();
    q('[data-db-tab=map]').click();
    await wait(()=>shown('[data-plane]'));
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  },'density176');
  const fitted=async()=>(await state()).windows.find(w=>w.kind==='dbscan30'&&w.ready);
  await wait(async()=> (await fitted())?.options.mapSpace==='input'&&(await fitted()).options.panel==='map');
  const {id,summary:a,options:o}=await fitted();
  if(a.noise!==70||a.counts.length!==7||a.core+a.border!==191||!o.roles)throw Error('DBScan '+JSON.stringify(a).slice(0,350));
  const {rows}=await call('geoda_cluster_rows',{epoch,id,category:0});
  if(rows.length!==70||rows.some(row=>row.role!=='Noise'||!Number.isFinite(row.coreDistance)))throw Error('Noise');
  if(capture)await capture('dbroles');
  const {view:b}=await call('geoda_view_update',{epoch,id,method:'star',panel:'tree',minSize:10});
  if(b.summary.noise!==149||b.summary.border!==0||b.options.roles)throw Error('Star '+JSON.stringify(b.options)+' '+b.summary.noise);
  await drive('study',async()=>{
    const q=s=>document.querySelector('.region21 '+s);
    for(let i=0;i<300&&!q('[data-cut="50"]');i++)await new Promise(r=>setTimeout(r,20));
    const slider=q('[data-cut="50"]');
    if(!slider?.getBoundingClientRect().height||!q('.md-tree text'))throw Error('Cut or scale');
    const axis=q('.md-tree text').textContent;
    const x=+q('[data-cut] line').getAttribute('x1');
    if(Math.abs(x-(452-432*50/Number(axis)))>.1)throw Error('Cut not linear');
  },'density176');
  const {view:c}=await call('geoda_view_update',{epoch,id,radius:73,panel:'map',mapSpace:'geography',shape:'line'});
  if(c.summary.noise!==53||c.summary.counts.join()!=='151,33,13,11')throw Error('Star 73');
  const out=await call('geoda_cluster_save',{epoch,id,field:'BANKSTAR'});
  if(out.rows!==261)throw Error('Save');
  return {core:a.core,border:a.border,noise:a.noise,star:b.summary.noise,recut:c.summary.counts,saved:out.rows};
}
module.exports={density};
