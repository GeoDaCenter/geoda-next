async function timeDatabase({menu,toolbar,call,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const table=args=>call('geoda_time_table',{epoch,format:'postgis',...args});
  if(await table({}).then(()=>true,()=>false))throw Error('Ungrouped table');
  await call('geoda_time_group',{epoch,name:'Cars',labels:['2000','2010','2020'],fields:['p_CAR00','','p_CAR20']});
  await call('geoda_weights',{epoch,action:'create',kind:'queen',name:'Queen372'});
  const {revision}=await call('geoda_workspace_state',{});
  const {rows}=await call('geoda_table_read',{epoch,fields:['p_CAR00','p_CAR20'],limit:1});
  await call('geoda_selection',{epoch,revision,mode:'replace',keys:[rows[0].key]});
  if(await table({limit:1}).then(()=>true,()=>false))throw Error('Partial write');
  const dialog=await table({});
  if(!dialog.requiresConfirmation||dialog.dialog!=='timeEditor')throw Error('Expected review');
  const status=await drive('study',async()=>{
    const q=s=>document.querySelector('#time-export '+s);
    const wait=async f=>{
      for(let i=0;i<400;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
      throw Error(String(f)+' '+document.querySelector('#time-export')?.textContent);
    };
    await wait(()=>q('#database-host:enabled'));
    if(!q('#time-database').checked||q('#time-format')||q('#database-password').type!=='password')throw Error('Database controls');
    q('#time-file').click();await wait(()=>q('#time-format'));
    if(q('#time-format').value!=='csv'||q('#database-host'))throw Error('File tab');
    q('#time-database').click();await wait(()=>q('#database-host:enabled'));
    const name=window.study?'SpaceTime_desktop':'SpaceTime_web';
    for(const [k,v] of Object.entries({'time-filename':name,'database-host':'127.0.0.1','database-port':'49632','database-database':'postgres','database-user':'writer333','database-password':'fixture-only-333'})){
      const el=q('#'+k);
      if(el.readOnly){if(el.value!==v)throw Error('Unexpected gateway');continue}
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,v);
      el.dispatchEvent(new Event('input',{bubbles:true}));
      await new Promise(requestAnimationFrame);
    }
    q('#time-save').click();
    await wait(()=>q('#time-status')?.textContent.includes('public.'+name)||q('[role=alert]'));
    if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
    if(!q('#time-gal')||!q('#time-status').textContent.includes('1710'))throw Error('Expected GAL and row count');
    q('#time-save').scrollIntoView({block:'nearest'});
    return q('#time-status').textContent;
  },'timeDatabase372');
  if(capture)await capture('database','#time-gal');
  return {status,first:rows[0].values};
}
module.exports={timeDatabase};
