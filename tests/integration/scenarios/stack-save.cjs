async function stackDialog(){
  const q=s=>document.querySelector(s);
  const wait=async f=>{
    for(let i=0;i<500;i++){
      if(q('.tool-error'))throw Error(q('.tool-error').innerText);
      if(f())return;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error(String(f)+' '+q('#tools-ready')?.innerText.slice(0,360));
  };
  await wait(()=>q('#tools-ready[data-tool=merge][data-ready=true]')&&q('#data-files'));
  const transfer=new DataTransfer();
  const features=[1,78].map((area_num_1,i)=>{
    const x=-89+i;
    return {type:'Feature',properties:{area_num_1,TOT_POP:9000+i,note389:i?'new':'matched'},
      geometry:{type:'Polygon',coordinates:[[[x,41],[x+.01,41],[x+.01,41.01],[x,41.01],[x,41]]]}};
  });
  transfer.items.add(new File([JSON.stringify({type:'FeatureCollection',features})],'Extra.geojson'));
  const input=q('#data-files');
  input.files=transfer.files;
  input.dispatchEvent(new Event('change',{bubbles:true}));
  await wait(()=>q('#merge-stack:enabled')&&q('#merge-exclude')?.length===3);
  q('#merge-stack').click();
  await wait(()=>q('#merge-order:checked')&&q('#stack45-overwrite:checked'));
  q('#merge-all').click();
  await wait(()=>q('#tools-preview:enabled'));
  q('#tools-preview').click();
  await wait(()=>q('#stack45-summary[data-appended="2"]')&&q('#stack-save:enabled'));
  const caption=q('#stack-save').innerText;
  q('#stack-save').click();
  await wait(()=>q('#export-save:enabled'));
  if(q('#export-project')||q('#export-format').value!=='geojson'||!q('#export-dialog').innerText.includes('79'))throw Error(q('#export-dialog').innerText);
  return caption;
}
async function stackSave({call,toolbar,menu,table=toolbar,drive,capture,exportFormat}){
  const wait=async(f,label)=>{
    for(let i=0;i<550;i++){if(await f())return;await new Promise(r=>setTimeout(r,38))}
    throw Error(label+' '+await table(()=>document.querySelector('[role=alert]')?.innerText));
  };
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  const original=async()=>(await call('geoda_table_read',{epoch,fields:['area_num_1','TOT_POP'],limit:100})).rows;
  const source=await original();
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Table','table-merge');
  }else{
    await toolbar(()=>document.querySelector('[data-menu=Table]').click());
    await toolbar(()=>document.querySelector('[data-command=table-merge]').click());
  }
  const caption=await drive('table',stackDialog,'stackSave389');
  if(capture)await capture('table');
  const read=async name=>{
    const data=await exportFormat(name+'.geojson',wait);
    const {features}=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(data),c=>c.charCodeAt(0))));
    if(new Set(features.map(f=>f.id)).size!==features.length||features.some(f=>Object.keys(f.properties).some(k=>/^__/.test(k))))throw Error('Keys leaked');
    return features;
  };
  const append=await read('Stacked');
  if(append.length!==79||append.slice(0,77).some((f,i)=>f.properties.TOT_POP!==source[i].values[1]||f.properties.note389!=null)||
     append[77].properties.note389!=='matched'||append[78].properties.TOT_POP!==9001)throw Error('Append order');
  await table(()=>document.querySelector('#export-close').click());
  await wait(()=>table(()=>!!document.querySelector('#stack-save:enabled')),'Return to preview');
  const spec={epoch,table:'overlay',mode:'key',currentKey:'area_num_1',importKey:'area_num_1',stackName:'Keys389',
    fields:['area_num_1','TOT_POP','note389'],overwrite:true,saveAs:'geojson'};
  for(const bad of [{apply:true},{epsg:3857},{stackName:'../unsafe'}]){
    let rejected=false;
    try{await call('geoda_table_merge',{...spec,...bad})}catch{rejected=true}
    if(!rejected)throw Error('Accepted '+JSON.stringify(bad));
  }
  const result=await call('geoda_table_merge',spec);
  if(!result.awaitingInput||result.matched!==1||result.appended!==1||result.total!==78)throw Error(JSON.stringify(result));
  await wait(()=>table(()=>!!document.querySelector('#export-save:enabled')),'Keyed save');
  const keyed=await read('Keys389');
  if(keyed.length!==78||keyed.slice(0,77).some((f,i)=>JSON.stringify(f.geometry)!==JSON.stringify(append[i].geometry)||
      f.properties.TOT_POP!==(source[i].values[0]===1?9000:source[i].values[1]))||
      keyed[77].properties.area_num_1!==78||keyed[77].geometry.coordinates[0][0][0]!==-88)throw Error('Keyed geometry');
  if(JSON.stringify(await original())!==JSON.stringify(source))throw Error('Source changed');
  return {caption,order:append.length,keyed:keyed.length,matched:result.matched};
}
module.exports={stackSave};
