// Volume I 3.2.3. Verify the binary files with independent GDAL readers.
async function vectorExport({call,toolbar,menu,table=toolbar,exportFormat}){
  const wait=async(f,label)=>{
    for(let i=0;i<420;i++){
      if(await f())return;
      await new Promise(r=>setTimeout(r,35));
    }
    throw Error('Export '+(label||f)+' '+await table(()=>document.querySelector('[role=alert]')?.innerText));
  };
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Carjackings');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const {revision}=await call('geoda_workspace_state',{});
  const {rows}=await call('geoda_table_read',{epoch,fields:['ID'],limit:2});
  const keys=rows.map(r=>r.key);
  const selection=await call('geoda_selection',{epoch,revision,mode:'replace',keys});
  const files={};
  for(const format of ['sqlite','tab','mif','gdb']){
    const name='Export213_'+format+(format==='sqlite'?'.sqlite':'.zip');
    const result=await call('geoda_save_as',{epoch,filename:'Export213_'+format,format,epsg:3857,selectedOnly:true});
    if(result.rows!==2)throw Error('Scope');
    await wait(()=>table(()=>!!document.querySelector('#export-save:enabled')));
    const crs=await table(()=>document.querySelector('#export-epsg').value);
    if(crs!=='3857')throw Error(crs);
    files[name]=await exportFormat(name,wait);
    await table(()=>document.querySelector('#export-close').click());
    await wait(()=>table(()=>!document.querySelector('#export-dialog')));
  }
  const next=await call('geoda_workspace_state',{});
  if(next.epoch!==epoch||next.revision!==selection.revision)throw Error('Original changed');
  return {files,keys};
}
module.exports={vectorExport};
