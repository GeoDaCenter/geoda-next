const {xml}=require('./folder-kml.cjs');
async function overlayFolder({call,toolbar,source=toolbar,fileChoice,drive,menu,capture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<420;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(label||String(f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const first=await call('geoda_table_read',{epoch,fields:['area_num_1'],limit:2});
  const keys=first.rows.map(r=>r.key);
  await call('geoda_selection',{epoch,keys,revision:first.revision,mode:'replace'});
  for(const args of [{name:'ChicagoCCA',format:'kml'},{format:'project'},{layer:'Schools'},{format:'json',layer:'Schools'}]){
    let refused=false;
    try{await call('geoda_layer_add',{epoch,...args})}catch{refused=true}
    if(!refused)throw Error('Invalid parameters '+JSON.stringify(args));
  }
  const ready=await call('geoda_layer_add',{epoch,format:'kml',layer:'Schools'});
  if(!ready.awaitingInput||ready.layer!=='Schools')throw Error('File prompt');
  await wait(()=>source(()=>document.querySelector('#connect-source[data-overlay=true] #input-file82')?.value==='kml'),'KML preselection');
  if(fileChoice){
    fileChoice('Folders374.kml',xml);
    await source(()=>document.querySelector('#connect-file').click());
  }else await toolbar(()=>{
    const input=document.querySelector('.bar input[type=file]');
    input.addEventListener('click',e=>e.preventDefault(),{once:true});
    document.querySelector('#connect-file').click();
    const list=new DataTransfer();
    list.items.add(new File([xml],'Folders374.kml'));
    input.files=list.files;input.dispatchEvent(new Event('change',{bubbles:true}));
  });
  await wait(()=>source(()=>document.querySelector('#database45-layer')?.value==='Schools'),'Layer list');
  if(capture)await capture('connect');
  await source(()=>document.querySelector('#connect-open').click());
  const list=await drive('layerSettings',async()=>{
    for(let i=0;i<400;i++){
      const dialog=document.querySelector('#layer-settings-dialog[open]');
      if(dialog){
        const list=Array.from(dialog.querySelectorAll('[data-layer]'),e=>[e.dataset.current,e.textContent]);
        dialog.querySelector('#layer-settings-close').click();
        return list;
      }
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('No layer settings');
  },'overlayFolder475');
  if(list[0][0]!=='true'||!list[0][1].includes('2/77')||!list[1][1].includes('0/3'))throw Error(JSON.stringify(list));
  const verify=async()=>{
    const s=await state();
    if(s.rowCount!==77||s.selectedKeys.join()!==keys.join()||s.layers.length!==2||s.layers[0].rows!==3||
      !s.layers[1].active||s.layers[0].active)throw Error(JSON.stringify(s.layers));
    return s;
  };
  await verify();
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const s=await verify();
  const added=await call('geoda_layer_activate',{epoch:s.epoch,index:0,layerId:s.layers[0].layerId});
  const {rows}=await call('geoda_table_read',{epoch:added.epoch,fields:['Name','count'],limit:3});
  if(rows.flatMap(r=>r.values).join()!=='A & B,7,市中心,8,Lake,9'||typeof rows[1].values[1]!=='number')throw Error(JSON.stringify(rows));
  return {list,school:rows[1].values};
}
module.exports={overlayFolder};
