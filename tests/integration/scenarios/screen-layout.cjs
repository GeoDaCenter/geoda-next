// Verify read-only MCP layout on independent charts and a linked map after a .gda round trip.
async function screenLayout({call,toolbar,menu,save,reopen}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Ceara');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=(layout=false)=>call('geoda_workspace_state',{layout});
  const wait=async f=>{
    for(let i=0;i<500;i++){const value=await f();if(value)return value;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  for(const [kind,fields] of [['HISTOGRAM',['housing']],['SCATTER',['housing','sanitation']],['cartogram',['housing','housing']]])
    await call('geoda_view_open',{epoch,kind,fields,...(kind==='cartogram'?{linkedMap:true}:{})});
  const read=async()=>{
    const windows=(await state(true)).windows.filter(w=>['HISTOGRAM','SCATTER','cartogram'].includes(w.kind)||w.role==='outline');
    if(windows.length!==4||windows.some(w=>!w.ready||!w.rect?.width))return;
    if(windows.find(w=>w.role==='outline').sourceId!==windows.find(w=>w.kind==='cartogram').id)throw Error('Lost parent');
    const result={};
    for(const {rect:r,kind,role} of windows){
      if(r.width<340||r.height<410||Object.keys(r).some(k=>!['x','y','width','height','screenOffset'].includes(k)))throw Error(JSON.stringify(r));
      result[role||kind]=r;
    }
    return result;
  };
  const before=await wait(read);
  if((await state()).windows.some(w=>w.rect))throw Error('Layout must be opt-in');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const after=await wait(read);
  for(const key of Object.keys(before)){
    if(!after[key]||['x','y','width','height'].some(k=>Math.abs(after[key][k]-before[key][k])>2))throw Error(JSON.stringify({key,before,after}));
  }
  return {before,after};
}
module.exports={screenLayout};
