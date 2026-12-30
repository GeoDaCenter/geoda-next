// Dedicated live test, run only for Web-source changes.
async function mergeWeb({call,toolbar,menu,table=toolbar,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const merge=patch=>call('geoda_table_merge',{epoch,...patch});
  const wait=async f=>{
    for(let i=0;i<780;i++){if(await table(f))return;await new Promise(r=>setTimeout(r,45))}
    throw Error('Web input '+String(f)+' '+await table(()=>document.querySelector('.tool-error,[role=alert]')?.textContent));
  };
  await merge({source:'geojson'});
  await wait(()=>!!document.querySelector('#source53-url'));
  const widths=await table(async()=>{
    const q=s=>document.querySelector(s);
    const controls=Array.from(document.querySelectorAll('#table-source nav button'));
    if(controls.length!==2||controls.some(b=>b.scrollWidth>b.clientWidth||b.clientWidth<60))throw Error('Clipped tabs');
    const url=q('#source53-url');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(url,'https://geodacenter.github.io/sample_data/sids.geojson');
    url.dispatchEvent(new Event('input',{bubbles:true}));
    await new Promise(r=>setTimeout(r,40));
    q('#source53-read').click();
    return controls.map(b=>b.clientWidth);
  });
  await wait(()=>!!document.querySelector('#source53-error')||document.querySelector('#source53-summary')?.dataset.count==='100');
  const error=await table(()=>document.querySelector('#source53-error')?.textContent);
  if(error)throw Error(error);
  const separate=await table(()=>getComputedStyle(document.querySelector('#source53-summary strong')).display==='block');
  if(!separate)throw Error('Geometry and first field overlap');
  if(capture)await capture('table');
  await table(()=>document.querySelector('#connect-open').click());
  await wait(()=>document.querySelector('#merge-source')?.value==='overlay'&&!document.querySelector('#table-source'));
  const {tables}=await merge({});
  const t=tables.find(t=>t.name==='overlay');
  if(!t?.spatial||t.rows!==100)throw Error(JSON.stringify(t));
  const field=t.columns.find(c=>/^BIR74$/i.test(c));
  const result=await merge({table:t.name,mode:'order',fields:[field]});
  if(result.matched!==77||result.unused!==23||result.applied)throw Error('Wrong preview');
  return {widths,matched:result.matched,unused:result.unused,field};
}
module.exports={mergeWeb};
