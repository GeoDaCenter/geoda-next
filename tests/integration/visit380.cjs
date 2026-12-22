async function tableFormats({call,toolbar,menu,source=toolbar,table=toolbar,capture,fixture,exportFormat}){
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
  const filename=menu?'Totals_desktop':'Totals_web',opts={epoch,filename,selectedOnly:true};
  for(const params of [{format:'shp'},{format:'parquet',epsg:3857}]){
    let refused=false;
    try{await call('geoda_save_as',{...opts,...params})}catch{refused=true}
    if(!refused)throw Error('Accepted spatial options');
  }
  const files={};
  for(const format of ['arrow','parquet','sqlite','gdb','postgis']){
    const result=await call('geoda_save_as',{...opts,format});
    if(result.rows!==2||!result.awaitingInput)throw Error(JSON.stringify(result));
    await wait(()=>table(()=>!!document.querySelector('#export-save:enabled')),format);
    if(format==='postgis')break;
    const choice=await table(()=>{
      const f=document.querySelector('#export-format');
      if(document.querySelector('#export-epsg')||f.options.length!==7)throw Error(f.innerHTML);
      return f.value;
    });
    if(choice!==format)throw Error(choice);
    if(capture&&format==='arrow')await capture('table');
    const ext=format==='gdb'?'zip':format;
    files[ext]=await exportFormat(filename+'.'+ext,wait);
    await table(()=>document.querySelector('#export-close').click());
    await wait(()=>table(()=>!document.querySelector('#export-dialog')),'back');
  }
  await wait(()=>table(()=>!!document.querySelector('#database-host:enabled')&&!!document.querySelector('#export-save:enabled')),'Database');
  await table(async()=>{
    const q=s=>document.querySelector(s),tick=()=>new Promise(r=>setTimeout(r,25));
    if(!q('#export-database').checked||q('#export-project').checked||q('#export-epsg'))throw Error('Preset');
    for(const [k,v] of Object.entries({host:'127.0.0.1',port:'49632',database:'postgres',user:'writer333',password:'fixture-only-333'})){
      const el=q('#database-'+k);
      if(el.readOnly){if(el.value!==v)throw Error('Gateway');continue}
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,v);
      el.dispatchEvent(new Event('input',{bubbles:true}));
      await tick();
    }
    if(q('#database-password').type!=='password')throw Error('Password field');
  });

  await table(()=>document.querySelector('#export-save').click());
  await wait(()=>table(()=>{
    const error=document.querySelector('.tool-error');
    if(error)throw Error(error.textContent);
    return !!document.querySelector('#export-result');
  }),'create');
  const status=await table(()=>document.querySelector('#export-result').textContent);
  if(!status.includes('public.'+filename)||!status.includes('2'))throw Error(status);

  const final=await state();
  if(final.revision!==selected.revision||final.selectedCount!==2||final.epoch!==epoch)throw Error('Source changed');
  return {files,status};
}
module.exports={tableFormats};
