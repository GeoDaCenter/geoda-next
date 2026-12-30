async function getisMaps({menu,toolbar,call,drive,capture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('getisMaps: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const kind='getis';
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Space','getis');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=lisa-menu]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=getis]')));
    await toolbar(()=>document.querySelector('[data-command=getis]').click());
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=getis] '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    async function set(s,v){
      const el=q(s);Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
      await wait(()=>q(s).value===v);
    }
    await wait(()=>q('#lisa26-next'));
    if(q('#lisa26-standard'))throw Error('Weights transform belongs with outputs');
    await set('#lisa27-variable','p_PHA10');
    q('#lisa26-next').click();
    await wait(()=>q('#lisa26-standard'));
    if(!q('#lisa26-show-cluster').checked||q('#lisa26-show-significance').checked||q('#lisa26-show-scatter')||!q('#lisa26-standard').checked)throw Error('Gi defaults');
    q('#lisa26-standard').click();
    await wait(()=>!q('#lisa26-standard').checked);
    q('#lisa26-done').click();
    await wait(()=>!q('#lisa26-standard'));
    q('#lisa26-next').click();
    await wait(()=>q('#lisa26-standard')?.checked);
    q('#lisa26-standard').click();
    await wait(()=>!q('#lisa26-standard').checked);
    q('#lisa26-run').click();
    await wait(()=>q('[data-lisa-cluster="2"]'));
    if(!/binary W|二元权重/.test(q('.lisa-bar h3').textContent))throw Error('Gi title');
    const menu=async()=>{
      q('.lm-canvas svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
      await wait(()=>q('#lisa26-options[aria-expanded=true]'));
    };
    await menu();
    q('#lisa26-save').click();
    await wait(()=>q('.lisa-save'));
    const names=Array.from(q('.lisa-save').querySelectorAll('input[type=text]'),x=>x.value);
    if(names.join()!=='G,C_ID,PP_VAL'||q('.lisa-save input:not(:checked)[type=checkbox]'))throw Error(names);
    q('#lisa26-done').click();
    await wait(()=>!q('.lisa-save'));
  },'getisMaps194');
  const find=async k=>(await state()).windows.find(w=>w.kind===k&&w.ready);
  await wait(()=>find(kind),'Gi binary');
  const binary=await find(kind);
  if(binary.options.rowStandardized||binary.options.significance)throw Error('Binary W');
  if(capture)await capture('gi','[data-study=getis] .lm-canvas svg');
  const rows=async w=>(await call('geoda_lisa_map',{epoch:w.id.split('/')[0],id:w.id,map:'cluster',output:'rows'})).rows;
  const before=await rows(binary);
  const {view:gi}=await call('geoda_view_update',{epoch,id:binary.id,rowStandardized:true,permutations:99999});
  const {view:star}=await call('geoda_view_open',{epoch,kind:'getisStar',fields:['p_PHA10'],permutations:99999,significance:true});
  const ref=require('../../reference/lisa46-legacy.json').cases;
  for(const w of [gi,star]){
    const s=w.summary,labels=s.legends.cluster.map(l=>l.label).join();
    if(labels!=='Not Significant,High,Low'||s.counts.join()!=='453,54,63'||!w.options.rowStandardized)throw Error('Unexpected legend '+JSON.stringify(s));
    const a=await rows(w),r=ref[w.kind];
    if(a.length!==100||a.some(({p,local},i)=>p!==r.p[i]||!(Math.abs(local-r.local[i])<1e-12)))throw Error('Classic '+w.kind);
  }
  if(star.summary.cuts.join()!=='453,70,34,11,1,1')throw Error('Book Gi* '+star.summary.cuts);
  if(!before.some(({local},i)=>local>ref.getis.local[i]*1.5))throw Error('No binary change');
  await call('geoda_view_update',{epoch,id:gi.id,rowStandardized:false,permutations:99});
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));

  await wait(async()=>!!await find(kind)&&!!await find('getisStar'),'restore');
  const x=await find(kind),y=await find('getisStar');
  if(x.options.rowStandardized||!y.options.rowStandardized||(await rows(x)).some(({local},i)=>local!==before[i].local))throw Error('Weights restore');
  const saved=await call('geoda_lisa_save',{epoch:y.id.split('/')[0],id:y.id,indexField:'G_STR',clusterField:'C_ID',significanceField:'PP_VAL'});
  const check=await call('geoda_table_read',{epoch:saved.epoch,fields:saved.fields,limit:25});
  if(check.rows.length!==25||check.rows.some(({values:[g,c,p]},i)=>!(Math.abs(g-ref.getisStar.local[i])<1e-12)||p!==ref.getisStar.p[i]||c!==(p<=.05?ref.getisStar.quadrant[i]:0)))throw Error('Gi* table');
  return {counts:star.summary.counts,cuts:star.summary.cuts,restored:2,rows:saved.rows};
}
module.exports={getisMaps};
