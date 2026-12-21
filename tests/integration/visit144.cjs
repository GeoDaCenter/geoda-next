// Use a real DuckDB save and reopen. Substitute the platform's file boundary only.
async function roundTrip({call,toolbar,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<500;i++){
      if(await f())return;
      await new Promise(r=>setTimeout(r,30));
    }
    throw Error('Timeout '+label);
  };
  const empty=()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled'));
  const active=()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled'));
  const timed=()=>toolbar(()=>!!document.querySelector('[data-tool=time]:enabled'));
  await wait(empty,'startup');
  const {epoch}=await call('geoda_open_sample',{name:'Guerry'});
  await wait(active,'sample');
  if(await timed())throw Error('Time should require groups');
  if(!await toolbar(()=>!document.querySelector('.board')||
    document.querySelectorAll('.board .plot').length===1&&document.querySelector('.board .plot').clientWidth>innerWidth*.8))
    throw Error('Expected a single wide map');
  await call('geoda_time_group',{epoch,name:'Crime',fields:['Crm_prs','Crm_prp'],labels:['A','B']});
  await wait(timed,'time tool');
  const before=await call('geoda_workspace_state',{});
  const visible=await call('geoda_table_show',{epoch:before.epoch});
  if(!visible.visible)throw Error('Table not visible');
  await save(wait);
  await toolbar(()=>{
    document.querySelector('[data-tool=CLOSE]').click();
    document.querySelector('.close-workspace [value=close]').click();
  });
  await wait(empty,'closed');
  await reopen();
  await wait(active,'project load');
  await wait(timed,'restored Time');
  const after=await call('geoda_workspace_state',{});
  if(!after.epoch||before.epoch===after.epoch||JSON.stringify(before.time)!==JSON.stringify(after.time)||after.rowCount!==85)
    throw Error('Time group or epoch did not survive save and restore correctly');
  await toolbar(()=>document.querySelector('[data-tool=time]').click());
  await wait(async()=>(await call('geoda_workspace_state',{})).windows.some(w=>w.kind==='timePlayer'),'Time Player');
  return {rows:after.rowCount,group:after.time.groups[0],periods:after.time.labels,table:visible.visible};
}
module.exports={roundTrip};
