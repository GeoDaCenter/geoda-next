// Vol I §3.6.1. Add Chicago community areas under the existing points.
async function addLayer({toolbar,call,menu,drive,source=toolbar,capture,save,reopen}){
  const wait=async(f,desc)=>{
    for(let i=0;i<420;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(desc||String(f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Carjackings');
  let {revision}=await state();
  const keys=[];
  for(let offset=0;offset<1412;offset+=200){
    const {rows}=await call('geoda_table_read',{epoch,fields:['Date'],offset,limit:200});
    for(const row of rows)if(row.values[0].startsWith('11/'))keys.push(row.key);
  }
  if(keys.length!==207)throw Error('Unexpected November count '+keys.length);
  for(let i=0;i<keys.length;i+=100){
    ({revision}=await call('geoda_selection',{epoch,revision,mode:i?'add':'replace',keys:keys.slice(i,i+100)}));
  }
  await call('geoda_view_open',{epoch,kind:'HISTOGRAM',fields:['Beat']});
  if(menu){
    await toolbar(()=>{localStorage.setItem('geoda-next.language','zh');window.dispatchEvent(new Event('geoda-next.language'))});
    await call('geoda_layer_add',{epoch});
  }else await toolbar(()=>document.querySelector('#layer-add').click());
  await wait(()=>source(()=>!!document.querySelector('#connect-source[open][data-overlay=true]')));
  const title=await source(()=>{
    const q=s=>document.querySelector(s);
    if(q('#input-file82 option[value=project]')||!q('[data-source=Recent][aria-pressed=true]')||!q('[data-source=Database]')||!q('[data-source=Web]'))throw Error('Unexpected sources');
    q('[data-source="Sample Data"]').click();
    return q('#connect-title').textContent;
  });
  if(title!==(menu?'添加地图图层':'Add Map Layer'))throw Error(title);
  await wait(()=>source(()=>!!document.querySelector('[data-sample=ChicagoCCA]')));
  if(capture)await capture('connect');
  await source(()=>{document.querySelector('[data-sample=ChicagoCCA]').click()});
  const list=await drive('layerSettings',async()=>{
    for(let i=0;i<450;i++){
      const q=document.querySelector('#layer-settings-dialog[open]');
      if(q){
        const items=[...q.querySelectorAll('[data-layer]')].map(el=>[el.dataset.layer,el.dataset.current]);
        q.querySelector('#layer-settings-close').click();return items;
      }
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Missing automatic settings '+document.body.innerText.slice(-150));
  },'addLayer243');
  if(JSON.stringify(list)!=='[["1","true"],["0","false"]]')throw Error(JSON.stringify(list));
  const verify=async names=>{
    const s=await wait(async()=>{const x=await state();return x.windows.some(w=>w.ready&&w.kind==='HISTOGRAM')&&x});
    if(s.layers.map(l=>l.name).join()!==names||s.rowCount!==1412||s.selectedCount!==207||!s.layers.at(-1).active||s.layers[0].rows!==77)
      throw Error(JSON.stringify([s.layers,s.rowCount,s.selectedCount]));
    return s.epoch;
  };
  const next=await verify('ChicagoCCA,Carjackings');
  const added=await call('geoda_layer_add',{epoch:next,name:'ChicagoSDOH'});
  const layers='ChicagoCCA,ChicagoSDOH,Carjackings';
  if(added.layers.map(l=>l.name).join()!==layers)throw Error(JSON.stringify(added));
  await verify(layers);
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));

  await verify(layers);
  return {layers,selected:207,list,title};
}
module.exports={addLayer};
