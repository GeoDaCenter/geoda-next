async function sparseLisa({menu,toolbar,call,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>{localStorage.setItem('geoda-next.language','zh');window.dispatchEvent(new Event('geoda-next.language'))});
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<400;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const labels=['A','B','C','D'];
  for(const [name,fields] of [['Jobs',['','p_PJOB00','p_PJOB10','p_PJOB20']],['Housing',['p_PHA00','','p_PHA10','p_PHA20']]])
    await call('geoda_time_group',{epoch,name,fields,labels});
  const open=async(kind,fields,opts)=>(await call('geoda_view_open',{epoch,kind,fields,weights:'',permutations:99,cluster:true,significance:true,scatter:false,...opts})).view;
  const seek=async(index,id)=>(await call('geoda_time_seek',{epoch,index})).windows.find(w=>w.id===id);
  const close=id=>call('geoda_view_close',{epoch,id});
  const child=(id,role,f)=>wait(async()=> (await state()).windows.find(w=>w.sourceId===id&&w.ready&&w.role===role&&f(w)));
  const pair=await open('localBi',['p_PHA00','p_PJOB00'],{sync:true,syncSecond:true});
  const held=await seek(1,pair.id);
  const gap=w=>w.summary.missingPeriods?.[0]?.field==='p_PHA00'&&w.fields.join()===pair.fields.join();
  if(!gap(held)||pair.summary.counts.join()!==held.summary.counts.join())throw Error('Local Moran gap');
  await child(pair.id,'significance',gap);
  const msg=await drive('study',async()=>{
    const q=()=>document.querySelector('[data-linked-lisa] [data-lisa-period-notice]');
    for(let i=0;i<240&&!q();i++)await new Promise(r=>setTimeout(r,25));
    return q()?.textContent;
  },'sparseLisa426');
  if(!msg?.includes('Housing (B)')||!msg.includes('Housing (A)')||!msg.includes(menu?'本期无变量':'No variable for this period'))throw Error(String(msg));
  if(capture)await capture('held','[data-linked-lisa] [data-lisa-period-notice]');
  const moved=await seek(2,pair.id);
  if(moved.fields.join()!=='p_PHA10,p_PJOB20'||moved.summary.missingPeriods?.length)throw Error('Resume '+moved.fields);
  await child(pair.id,'significance',w=>w.fields.join()===moved.fields.join()&&!w.summary.missingPeriods?.length);
  await close(pair.id);
  const multi=await open('gearyMulti',['p_PHA10','p_PJOB10','p_PHA20'],{syncFields:[true,true,false]});
  const collision=await seek(3,multi.id);
  if(collision.summary.conflicts?.join()!=='p_PHA20'||collision.fields.join()!==multi.fields.join())throw Error('Collision');
  const missing=await seek(0,multi.id);
  if(missing.summary.missingPeriods?.[0].slot!==1||missing.summary.conflicts.length||missing.fields.join()!==multi.fields.join())throw Error('Geary gap');
  await child(multi.id,'significance',w=>w.summary.missingPeriods?.[0]?.name==='Jobs');
  await close(multi.id);
  const uni=await open('lisa26',['p_PHA00'],{sync:true,significance:false,conditionalWindow:true,horizontalField:'p_PHA00',verticalField:'p_PJOB00',syncX:true,syncY:true});
  const axis=await seek(1,uni.id);
  if(axis.summary.missingPeriods?.[1]?.axis!=='X'||axis.options.horizontalField!=='p_PHA00')throw Error('Conditional gap');
  await child(uni.id,'conditionalLisa',w=>w.summary.missingPeriods?.length===2);
  const resumed=await seek(3,uni.id);
  if(resumed.fields[0]!=='p_PHA20'||resumed.options.horizontalField!=='p_PHA20'||resumed.options.verticalField!=='p_PJOB20')
    throw Error('Conditional fields');
  await child(uni.id,'conditionalLisa',w=>!w.summary.missingPeriods?.length&&w.summary.recipe.horizontalField==='p_PHA20');
  return {msg,held:held.fields,moved:moved.fields,conflicts:collision.summary.conflicts,geary:missing.summary.missingPeriods,conditional:axis.summary.missingPeriods};
}
module.exports={sparseLisa};
