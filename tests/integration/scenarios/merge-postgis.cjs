async function mergePostgis({call,toolbar,menu,table=toolbar,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const merge=patch=>call('geoda_table_merge',{epoch,...patch});
  const wait=async f=>{
    for(let i=0;i<350;i++){if(await table(f))return;await new Promise(r=>setTimeout(r,30))}
    throw Error('Merge input '+String(f)+' '+await table(()=>document.querySelector('.tool-error,[role=alert]')?.textContent));
  };
  let rejected=false;
  try{await merge({source:'postgis',apply:true})}catch{rejected=true}
  if(!rejected)throw Error('Connect and merge combined');
  const result=await merge({source:'postgis'});
  if(!result.awaitingInput)throw Error('Automatic connection');
  await wait(()=>!!document.querySelector('#table-source[open] #postgis-host'));
  await table(async()=>{
    const q=s=>document.querySelector(s),tick=()=>new Promise(r=>setTimeout(r,40));
    const click=async s=>{q(s).click();await tick()};
    await click('[data-source=Web]');
    q('#source53-type').value='wfs';
    q('#source53-type').dispatchEvent(new Event('change',{bubbles:true}));
    await tick();
    if(!q('#source53-version')||!q('#connect-open').disabled)throw Error('Web service defaults');
    await click('#table-source-close');
    if(q('#table-source')||q('#merge-source').value||!q('#tools-preview').disabled)throw Error('Cancel');
    await click('#data-source');
  });
  await wait(()=>!!document.querySelector('#postgis-host'));
  await table(async()=>{
    const q=s=>document.querySelector(s);
    for(const [k,v] of Object.entries({host:'127.0.0.1',port:'49632',database:'postgres',user:'reader332',password:'fixture-only-332'})){
      const el=q('#postgis-'+k);
      if(el.readOnly)continue;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,v);
      el.dispatchEvent(new Event('input',{bubbles:true}));
      await new Promise(r=>setTimeout(r,24));
    }
    q('#connect-open').click();
  });
  await wait(()=>document.querySelector('#postgis-layer')?.value.includes('Cities 332'));
  if(capture)await capture('table');
  await table(()=>document.querySelector('#connect-open').click());
  await wait(()=>document.querySelector('#merge-source')?.value==='overlay'&&!document.querySelector('#table-source'));
  const {tables}=await merge({});
  const t=tables.find(t=>t.name==='overlay');
  if(!t||!t.spatial||t.rows!==5)throw Error(JSON.stringify(t));
  const spec={table:'overlay',mode:'key',currentKey:'area_num_1',importKey:'id',fields:['people'],targets:['added334']};
  const preview=await merge(spec);
  if(preview.matched!==5||preview.unmatched!==72||preview.applied)throw Error(JSON.stringify(preview));
  const applied=await merge({...spec,apply:true});
  const {rows}=await call('geoda_table_read',{epoch:applied.epoch,fields:['area_num_1','added334'],limit:100});
  if(rows.length!==77||rows.some(({values:[id,p]})=>p!==(id<=5?id*100:null)))throw Error('Wrong values');
  return {source:t,rows:rows.length,matched:preview.matched};
}
module.exports={mergePostgis};
