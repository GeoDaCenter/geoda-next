async function attributePackage({call,toolbar,menu,source=toolbar,table=toolbar,capture,fixture,exportFormat}){
  const wait=async(f,label)=>{
    for(let i=0;i<500;i++){if(await f())return;await new Promise(r=>setTimeout(r,40))}
    throw Error('Table export '+label);
  };
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')),'toolbar');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await call('geoda_connect_source',{source:'file',format:'sqlite'});
  await wait(()=>source(()=>document.querySelector('#input-file82')?.value==='sqlite'),'filter');
  if(fixture){
    fixture('Records375.sqlite');
    await source(()=>document.querySelector('#connect-file').click());
  }else await toolbar(async()=>{
    const list=new DataTransfer();
    list.items.add(new File([await (await fetch('/Records375.sqlite')).blob()],'Records375.sqlite'));
    document.querySelector('#connect-source').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:list}));
  });
  await wait(()=>source(()=>!!document.querySelector('#database45-layer')),'list');
  await source(()=>document.querySelector('#connect-open').click());
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')),'table');
  const state=()=>call('geoda_workspace_state',{});
  const {epoch,revision}=await state();
  const selected=await call('geoda_selection',{epoch,revision,keys:['row:2','row:3'],mode:'replace'});
  const files={};
  for(const filename of ['All','Selected','Totals']){
    const summary=filename==='Totals',selectedOnly=filename==='Selected';
    const result=summary
      ?await call('geoda_table_aggregate',{epoch,saveAs:'gpkg',filename,aggregate:'sum',fields:['n']})
      :await call('geoda_save_as',{epoch,format:'gpkg',filename,selectedOnly});
    if(!result.awaitingInput||(summary?result.total!==1:result.rows!==(selectedOnly?2:3)))throw Error(JSON.stringify(result));
    await wait(()=>table(()=>!!document.querySelector('#export-save:enabled')),filename);
    const choice=await table(()=>{
      const f=document.querySelector('#export-format');
      if(document.querySelector('#export-epsg,#export-xy,#export-crs')||f.options.length!==8)throw Error(f.innerHTML);
      return f.value;
    });
    if(choice!=='gpkg')throw Error(choice);
    if(capture&&selectedOnly)await capture('table');
    files[filename]=await exportFormat(filename+'.gpkg',wait);
    await table(()=>document.querySelector('#export-close').click());
    await wait(()=>table(()=>!document.querySelector('#export-dialog')),'back');
  }
  const final=await state();
  if(final.revision!==selected.revision||final.selectedCount!==2||final.epoch!==epoch)throw Error('Source changed');
  return {files};
}
module.exports={attributePackage};
