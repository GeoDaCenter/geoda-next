async function joinMaps({menu,toolbar,call,drive,capture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('joinMaps: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoSDOH');
  const kind='joinLocal';
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Space','joinLocal');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=lisa-menu]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=joinLocal]')));
    await toolbar(()=>document.querySelector('[data-command=joinLocal]').click());
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=joinLocal] '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    async function set(s,v){
      const el=q(s);Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
      await wait(()=>q(s).value===v);
    }
    await wait(()=>q('#lisa29-variable-0'));
    if(q('#lisa29-variable-0 option[value=ChldPvt14]'))throw Error('Continuous field');
    await set('#lisa29-variable-0','Hisp');
    q('#lisa26-run').click();
    await wait(()=>q('[data-lisa-significance="1"]'));
    if(q('[data-lisa-map=cluster]')||!q('.lisa-bar h3').textContent.includes('Hisp'))throw Error('Join map');
    q('.lm-canvas svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('#lisa26-options[aria-expanded=true]'));
    q('#lisa26-save').click();
    await wait(()=>q('.lisa-save'));
    if(Array.from(q('.lisa-save').querySelectorAll('input[type=text]'),x=>x.value).join()!=='JC,NN,PP_VAL')throw Error('Join columns');
    q('#lisa26-done').click();
    await wait(()=>!q('.lisa-save'));
    q('[data-lisa-significance="1"]').click();
    await wait(()=>q('[data-lisa-significance="1"][data-selected="32"]'));
  },'joinMaps197');
  const find=async k=>(await state()).windows.find(w=>w.kind===k&&w.ready);
  await wait(()=>find(kind),'Hisp');
  const a=await find(kind);
  if(a.summary.cuts.join()!=='661,32,38,60'||a.summary.sites!==173)throw Error('Hisp 999 '+JSON.stringify(a.summary));
  if(capture)await capture('hisp','[data-study=joinLocal] .lm-canvas svg');
  async function rows(w){
    return (await call('geoda_lisa_map',{epoch:w.id.split('/')[0],id:w.id,map:'significance',output:'rows'})).rows;
  }
  const reference=require('../../reference/lisa29-legacy.json').cases;
  const check=async(w,k)=>{
    const r=await rows(w),ref=reference[k];
    if(r.length!==100||r.some(({local,p,neighbors},j)=>p!==ref.p[j]||local!==ref.local[j]||!(neighbors>=local)))throw Error('Reference '+k);
  };
  await check(a,'hisp');
  const open=async(kind,fields,options={})=>(await call('geoda_view_open',{epoch,kind,fields,...options})).view;
  for(const args of [['joinLocal',['ChldPvt14']],['joinBi',['CAR','Blk']],['joinCo',['Blk']],['joinBi',['Blk','Blk']]]){
    let rejected=false;
    try{await open(...args)}catch{rejected=true}
    if(!rejected)throw Error('Invalid Join '+args);
  }
  const b=await open('joinBi',['Hisp','Blk']),c=await open('joinCo',['Blk','CAR']);
  await check(b,'hispBlk');await check(c,'blkCar');
  const update=async(w,patch={})=>(await call('geoda_view_update',{epoch:w.id.split('/')[0],id:w.id,permutations:99999,...patch})).view;
  const book=async(w,expected)=>{
    if(w.summary.cuts.join()!==expected)throw Error(w.kind+' '+w.summary.cuts);
    return w.summary.significant;
  };
  const hisp=await book(await update(a,{threshold:.01}),'688,35,28,27,13');
  const forward=await book(await update(b),'779,11,1,0,0,0');
  const reverse=await book(await update(b,{fields:['Blk','Hisp']}),'784,5,1,0,0,1');
  const co=await book(await update(c),'701,33,29,17,8,3');
  await update(b,{upperTail:true,permutations:199});
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));

  await wait(async()=>!!await find(kind)&&!!await find('joinBi')&&!!await find('joinCo'),'restore join');
  const d=await find(kind),e=await find('joinBi'),f=await find('joinCo');
  if(!e.options.upperTail||e.fields.join()!=='Blk,Hisp'||f.summary.significant!==90||d.summary.significant!==103)throw Error('Join restore');
  const next=d.id.split('/')[0],id=d.id;
  const observed=await rows(d);
  let invalid=false;
  try{await call('geoda_lisa_save',{epoch:next,id,clusterField:'CLUSTER'})}catch{invalid=true}
  if(!invalid)throw Error('Unexpected cluster field');
  const saved=await call('geoda_lisa_save',{epoch:next,id,indexField:'JC',neighborField:'NN',significanceField:'PP_VAL',focalOnly:true});
  const result=await call('geoda_table_read',{epoch:saved.epoch,fields:['Hisp','JC','NN','PP_VAL'],limit:100});
  if(result.rows.length!==100||result.rows.some(({values:[h,jc,nn,p]},i)=>h===1?
    jc!==observed[i].local||nn!==observed[i].neighbors||p!==observed[i].p:jc!=null||nn!=null||p!=null))throw Error('Focal rows');
  return {hisp,forward,reverse,co,restored:3,rows:saved.rows};
}
module.exports={joinMaps};
