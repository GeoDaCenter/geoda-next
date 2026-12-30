async function mdsNeighbors({call,toolbar,drive,menu,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const {view:{id}}=await call('geoda_view_open',{epoch,kind:'mds',fields:['TOT_POP','WHITE','UNEMP']});
  const name='mds262';
  await call('geoda_embedding_weights',{epoch,id,name,kind:'knn',action:'create',power:1,k:4,idField:'area_num_1'});
  const keys=(await call('geoda_analysis_rows',{epoch,id,limit:22})).rows.map(row=>row.key);
  const included=new Set(keys);
  for(const key of keys){
    const r=await call('geoda_weights',{epoch,name,action:'inspect',key});
    if(r.neighbors.length!==4)throw Error('KNN');
    for(const j of r.neighbors)included.add(String(j));
  }
  if(included.size<=keys.length||included.size>=77)throw Error('Fixture '+included.size);
  await call('geoda_selection',{epoch,revision:(await state()).revision,mode:'replace',keys});
  await drive('study',async()=>{
    const q=s=>document.querySelector('.atool '+s);
    const wait=async f=>{
      for(let i=0;i<400;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f));
    };
    await wait(()=>q('[data-embedding-status="22"]'));
    q('[data-embedding-plot]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true}));
    await wait(()=>q('[data-submenu="Save & Export"]'));
    q('[data-submenu="Save & Export"]').click();
    await wait(()=>q('[data-embedding-selection]'));
    q('[data-embedding-selection]').click();
  },'mdsNeighbors262');
  const result=await drive('table',async()=>{
    const q=id=>document.querySelector('#selection-'+id);
    const wait=async f=>{
      for(let i=0;i<400;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('tool')?.innerText);
    };
    await wait(()=>q('tool')?.dataset.ready==='true'&&q('include'));
    if(q('include').checked)throw Error('Unexpected default');
    q('include').click();
    await wait(()=>q('count')?.dataset.included);
    q('apply').scrollIntoView({block:'nearest'});
    return {count:Number(q('count').dataset.included),label:q('include').parentElement.innerText};
  },'indicator');
  if(result.count!==included.size||!result.label.includes(menu?'包含邻居？':'Include neighbors?'))throw Error(JSON.stringify({result,size:included.size}));
  if(capture)await capture('table');
  await drive('table',async()=>{
    document.querySelector('#selection-apply').click();
    for(let i=0;i<450;i++){
      if(document.querySelector('[data-column="SELECTED"]'))return;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error(document.querySelector('#selection-tool')?.innerText||'Write');
  },'indicator');
  const check=async value=>{
    const next=await state();
    const {rows}=await call('geoda_table_read',{epoch:next.epoch,fields:['SELECTED'],limit:100});
    if(rows.length!==77||rows.some(r=>r.values[0]!== (included.has(r.key)?value:0))||
      next.selectedKeys.length!==keys.length||next.selectedKeys.some(k=>!keys.includes(k)))throw Error('Wrong saved or linked selection');
    return next;
  };
  const next=await check(1);
  const save=args=>call('geoda_selection_save',{epoch:next.epoch,revision:next.revision,field:'SELECTED',
    confirm:'SELECTED',selected:'7',neighborWeights:name,...args});
  for(const bad of [{neighborWeights:'missing'},{revision:'9876543'}]){
    let rejected=false;try{await save(bad)}catch{rejected=true}
    if(!rejected||(await state()).epoch!==next.epoch)throw Error('Stale save accepted');
  }
  const updated=await save({});
  if(updated.included!==included.size||updated.written!==included.size||updated.selectedCount!==22)throw Error(JSON.stringify(updated));
  await check(7);
  return {result,updated};
}
module.exports={mdsNeighbors};
