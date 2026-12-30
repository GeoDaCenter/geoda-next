// Read only the disposable PostGIS cluster created by postgis.sh.
async function catalogPage(){
  const q=s=>document.querySelector(s),tick=()=>new Promise(r=>setTimeout(r,25));
  for(const [k,v] of Object.entries({host:'127.0.0.1',port:'49632',database:'postgres',user:'reader332',password:'fixture-only-332'})){
    const el=q('#postgis-'+k);
    if(el.readOnly){if(el.value!==v)throw Error('Unexpected server');continue}
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,v);
    el.dispatchEvent(new Event('input',{bubbles:true}));await tick();
  }
  const metadata=q('#postgis-metadata');
  const preferred=metadata.checked;
  if(!preferred){metadata.click();await tick()}
  q('#connect-open').click();
  for(let i=0;i<350&&!q('#postgis-layer');i++){
    if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
    await tick();
  }
  const select=q('#postgis-layer');
  if(!select)throw Error('No catalog');
  const choices=Array.from(select.options,o=>o.value);
  if(choices.length!==4||!choices.includes('geometry_columns')||!choices.includes('spatial_ref_sys')||choices.some(x=>x.includes('hidden')))
    throw Error('Unexpected catalog '+choices);
  if(!preferred){
    select.value='spatial_ref_sys';
    select.dispatchEvent(new Event('change',{bubbles:true}));
    await tick();
  }
  return {preferred,chosen:select.value};
}
async function metadataPg({call,toolbar,source=toolbar,table=toolbar,capture}){
  const wait=async(f,label)=>{
    for(let i=0;i<580;i++){if(await f())return;await new Promise(r=>setTimeout(r,30))}
    throw Error(label);
  };
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')),'Open');
  if(capture)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const open=layer=>call('geoda_connect_source',{source:'database',driver:'postgis',layer});
  let rejected=false;try{await open('pg_catalog.pg_class')}catch{rejected=true}
  if(!rejected)throw Error('Arbitrary catalog');
  if(!(await open('geometry_columns')).awaitingInput)throw Error('Automatic connection');
  await wait(()=>source(()=>!!document.querySelector('#postgis-host')),'Database form');
  const catalog=await source(catalogPage);
  if(!catalog.preferred||catalog.chosen!=='geometry_columns')throw Error('Layer hint');
  if(capture)await capture('connect');
  await source(()=>document.querySelector('#connect-open').click());
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')),'Read metadata');
  const state=await call('geoda_workspace_state',{});
  if(/reader332|fixture-only-332|49632/.test(JSON.stringify(state)))throw Error('Connection leaked');
  const {epoch}=state;
  const {rows}=await call('geoda_table_read',{epoch,fields:['f_table_name','srid','type'],limit:5});
  if(JSON.stringify(rows.map(r=>r.values))!==JSON.stringify([['Cities 332',3857,'POINT'],['zones',4326,'POLYGON']]))throw Error(JSON.stringify(rows));
  const merge=opts=>call('geoda_table_merge',{epoch,...opts});
  await merge({source:'postgis'});
  await wait(()=>table(()=>!!document.querySelector('#table-source[open] #postgis-host')),'Merge form');
  const sourceTable=await table(catalogPage);
  if(sourceTable.preferred||sourceTable.chosen!=='spatial_ref_sys')throw Error('Temporary override');
  await table(()=>document.querySelector('#connect-open').click());
  await wait(()=>table(()=>document.querySelector('#merge-source')?.value==='overlay'),'Load reference system');
  const t=(await merge({})).tables.find(t=>t.name==='overlay');
  if(!t||t.spatial||t.rows<1000)throw Error(JSON.stringify(t));
  const joined=await merge({table:'overlay',mode:'key',currentKey:'srid',importKey:'srid',fields:['auth_name'],targets:['authority493']});
  if(joined.matched!==2||joined.applied)throw Error('Reference join');
  return {catalog,rows,metadataRows:t.rows,matched:joined.matched};
}
module.exports={metadataPg};
