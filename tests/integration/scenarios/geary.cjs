async function geary({menu,toolbar,call,drive,capture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('geary: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const kind='gearyLocal';
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Space','gearyLocal');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=lisa-menu]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=gearyLocal]')));
    await toolbar(()=>document.querySelector('[data-command=gearyLocal]').click());
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=gearyLocal] '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    async function set(s,v){
      const el=q(s);Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
      await wait(()=>q(s).value===v);
    }
    await wait(()=>q('#lisa26-next'));
    await set('#lisa27-variable','p_PHA10');
    q('#lisa26-next').click();
    await wait(()=>q('#lisa26-show-cluster'));
    if(!q('#lisa26-show-cluster').checked||q('#lisa26-show-significance').checked||q('#lisa26-show-scatter'))throw Error('Geary outputs');
    // Verify the classic single-map default before opening the linked map via MCP.
    q('.lisa-outputs summary').click();
    await set('#lisa26-permutations','99999');
    q('#lisa26-run').click();
    await wait(()=>q('[data-lisa-cluster="4"]'));
    if(!q('.lisa-bar h3').textContent.includes('Geary'))throw Error('Map title');
    const menu=async()=>{
      q('.lm-canvas svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
      await wait(()=>q('#lisa26-options[aria-expanded=true]'));
    };
    await menu();
    q('#lisa26-save').click();
    await wait(()=>q('.lisa-save'));
    const names=Array.from(q('.lisa-save').querySelectorAll('input[type=text]'),x=>x.value);
    if(names.join()!=='Geary_I,Geary_CL,Geary_P'||q('.lisa-save input:not(:checked)[type=checkbox]'))throw Error(names);
    q('#lisa26-done').click();
    await wait(()=>!q('.lisa-save'));
    q('[data-lisa-cluster="4"]').click();
    await wait(()=>q('[data-lisa-cluster="4"][data-selected="16"]'));
  },'geary193');
  const outputs=async()=>{
    const all=(await state()).windows,main=all.find(w=>w.kind===kind&&w.ready);
    const sig=all.find(w=>w.sourceId===main?.id&&w.role==='significance'&&w.ready);
    return main&&sig&&{main,sig};
  };
  const cluster=async()=>(await state()).windows.find(w=>w.kind===kind&&w.ready);
  await wait(cluster,'cluster map');
  const first=await cluster();
  if(first.options.significance)throw Error('Extra output');
  await call('geoda_view_update',{epoch,id:first.id,significance:true});
  await wait(outputs,'two Geary maps');
  const {main,sig}=await outputs(),s=main.summary;
  if(s.counts.join()!=='446,51,51,6,16'||s.cuts.join()!=='446,77,39,5,3,0'||main.options.clusterColors[3]!=='#fddbc7')throw Error(JSON.stringify(s));
  if(s.legends.significance[1].color!=='#4bff50'||s.legends.significance[5].color!=='#003202')throw Error('Geary significance colors');
  if(capture)await capture('geary','[data-study=gearyLocal] .lm-canvas svg');
  const page=await call('geoda_lisa_map',{epoch,id:sig.id,map:'significance',output:'rows'});
  const ref=require('../../reference/lisa46-legacy.json').cases.gearyLocal;
  if(page.rows.length!==100||page.rows.some(({local,p},i)=>p!==ref.p[i]||!(Math.abs(local-ref.local[i])<1e-12)))throw Error('Geary reference');
  let refused=false;
  try{await call('geoda_view_update',{epoch,id:main.id,scatter:true})}catch{refused=true}
  if(!refused)throw Error('Unexpected Geary scatter');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));

  await wait(outputs,'restored Geary maps');
  const {main:u}=await outputs(),next=u.id.split('/')[0];
  const {view:v}=await call('geoda_view_update',{epoch:next,id:u.id,threshold:.01});
  if(v.summary.significant!==47)throw Error('Geary threshold');
  const saved=await call('geoda_lisa_save',{epoch:next,id:u.id,indexField:'Geary_I',clusterField:'Geary_CL',significanceField:'Geary_P'});
  if(saved.rows!==570||saved.fields.length!==3)throw Error('Save to table');
  return {counts:s.counts,levels:s.cuts,restored:2,filtered:v.summary.significant,fields:saved.fields};
}
module.exports={geary};
