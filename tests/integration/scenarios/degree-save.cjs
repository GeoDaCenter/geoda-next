async function degreeSave({call,toolbar,drive,menu,capture}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const name='Rook348',state=()=>call('geoda_workspace_state',{});
  const weights=(action,name,opts={})=>call('geoda_weights',{epoch,action,name,...opts});
  await weights('create',name,{kind:'rook'});
  await weights('create','Queen348',{kind:'queen'});
  const inspect=async name=>(await weights('inspect',name,{includeNeighbors:true,limit:100})).rows;
  const rook=await inspect(name),queen=await inspect('Queen348');
  const core=rook.find((r,i)=>r.neighbors!==queen[i].neighbors);
  const mask=new Set([core.key,...core.ids]);
  const open=()=>call('geoda_connectivity',{epoch,connectivity:'histogram',weightsName:name});
  const interact=step=>drive('study',async step=>{
    const root=document.querySelector('[data-standalone=histogram]'),q=s=>root?.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<240;i++){
        if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
        if(f())return;
        await new Promise(r=>setTimeout(r,25));
      }
      throw Error(String(f)+' '+root?.innerText.slice(-140));
    };
    const dialog=()=>q('[data-connectivity-save]');
    if(step.endsWith(':apply')){
      q('#weights22-save-count').click();return;
    }
    const selection=step.endsWith(':selection');
    await wait(()=>q('.wm-chart'));
    const launch=async()=>{
      q('.wm-chart').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:165,clientY:172}));
      await wait(()=>q('[data-save-connectivity]'));
      q(selection?'[data-connectivity-selection]':'[data-save-connectivity]').click();
      await wait(dialog);
    };
    await launch();
    if(q('#weights22-count-field').value!==(selection?'SELECTED':'NUM_NBRS'))throw Error('Field default');
    if(selection){
      const box=q('[data-include-neighbors]');
      if(box.checked||q('[data-count-yes]').value!=='1'||q('[data-count-no]').value!=='0')throw Error('Indicator defaults');
      box.click();
      await wait(()=>Number(q('[data-included]')?.dataset.included)>1);
      return +q('[data-included]').dataset.included;
    }
    dialog().querySelector('button[type=button]').click();
    await wait(()=>!dialog());await launch();
    q('#weights22-save-count').click();
  },'degreeSave348:'+step);
  const next=async()=>{
    for(let i=0;i<280;i++){
      let s;
      try{s=await state()}catch{}
      if(s&&s.epoch!==epoch){
        epoch=s.epoch;
        if(s.activeWeights!=='Queen348')throw Error('Matrix changed');
        return s;
      }
      await new Promise(r=>setTimeout(r,30));
    }
    throw Error('No field saved');
  };
  await open();
  await interact('counts');
  await next();
  const result=await weights('saveCounts',name,{field:'ROOK_N'});
  if(result.written!==77)throw Error('Row count');
  epoch=result.epoch;
  let blocked=false;try{await weights('saveCounts',name,{field:'ROOK_N'})}catch{blocked=true}
  if(!blocked||(await state()).epoch!==epoch)throw Error('Duplicate column');
  const revision=(await state()).revision;
  await call('geoda_selection',{epoch,revision,keys:[core.key],mode:'replace'});
  await open();
  const included=await interact('selection');
  if(included!==mask.size)throw Error('Wrong matrix '+included+' vs '+mask.size);
  if(capture)await capture('save-selection','[data-include-neighbors]');
  await interact('apply');
  const final=await next();
  const {view}=await open();
  const mark=extra=>call('geoda_selection_save',{epoch,revision:final.revision,field:'MASK348',selected:'1',unselected:'0',...extra});
  for(const opts of [{neighborWeights:name},{connectivityId:view.id,neighborWeights:'Queen348'}]){
    let stale=false;try{await mark(opts)}catch{stale=true}
    if(!stale)throw Error('Ambiguous or stale active matrix accepted');
  }
  const saved=await mark({connectivityId:view.id});
  if(saved.included!==included||saved.selectedCount!==1)throw Error(JSON.stringify(saved));
  epoch=saved.epoch;
  const {rows}=await call('geoda_table_read',{epoch,fields:['NUM_NBRS','ROOK_N','SELECTED','MASK348'],limit:100});
  if(rows.length!==77||rows.some(({key,values:[a,b,c,d]},i)=>c!==d||key!==rook[i].key||a!==rook[i].neighbors||a!==b||c!==Number(mask.has(key))))throw Error('Counts or indicator mismatch');
  return {core:core.key,included,active:final.activeWeights,links:rows.reduce((n,r)=>n+r.values[0],0)};
}
module.exports={degreeSave};
