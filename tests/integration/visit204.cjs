// Explicit live integration probe. No authenticated endpoints or private data.
async function publicSources({call,toolbar,source=toolbar,capture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<360;i++){if(await f())return;await new Promise(r=>setTimeout(r,50))}
    throw Error('Public source '+label+' '+await toolbar(()=>document.querySelector('[role=alert]')?.textContent));
  };
  const state=()=>call('geoda_workspace_state',{});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')),'toolbar');
  if(capture)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const connect=async args=>{
    const r=await call('geoda_connect_source',args);
    if(!r.awaitingInput||r.source!==args.source)throw Error('Expected user-initiated request');
    await wait(()=>source(()=>!!document.querySelector('#source53-url')),'source');
  };
  let rejected=false;
  try{await call('geoda_connect_source',{source:'wfs',address:'file:///not-allowed'})}catch{rejected=true}
  if(!rejected)throw Error('Local path accepted');
  await connect({source:'wfs',address:'https://service.pdok.nl/kadaster/brk-bestuurlijke-gebieden/wfs/v1_0'});
  await source(async()=>{
    const q=s=>document.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<690;i++){
        if(q('#source53-error'))throw Error(q('#source53-error').textContent);
        if(f())return;
        await new Promise(r=>setTimeout(r,50));
      }
      throw Error(String(f));
    };
    if(q('#source53-type').value!=='wfs'||!q('#connect-open').disabled||q('#source53-list').disabled)throw Error('Source defaults');
    q('#source53-read').click();
    await wait(()=>q('select#source53-layer'));
    const sel=q('#source53-layer'),name='bestuurlijkegebieden:Provinciegebied';
    if(!Array.from(sel.options).some(o=>o.value===name))throw Error('Missing province layer');
    sel.value=name;sel.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('#source53-layer').value===name);
    q('#source53-read').click();
    await wait(()=>q('#source53-summary'));
    if(q('#source53-summary').dataset.count!=='12'||!q('[data-row-index]'))throw Error('Expected 12 text-only features');
  });
  if(capture)await capture('connect');
  await source(()=>document.querySelector('#connect-open').click());
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')),'WFS open');
  const check=async()=>{
    const {epoch}=await state();
    const p=await call('geoda_table_read',{epoch,fields:['GDA_ROW','naam','code'],limit:20});
    if(p.rows.length!==12||p.rows.some(({values:[i,n,c]},j)=>i!==j+1||!n||typeof c!=='string'))throw Error('Province attributes');
    return p.rows;
  };
  const initial=await check();
  rejected=false;
  try{await call('geoda_connect_source',{source:'file'})}catch{rejected=true}
  if(!rejected)throw Error('Active project');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));

  const restored=await check();
  if(JSON.stringify(initial)!==JSON.stringify(restored))throw Error('Row keys or attributes changed');
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')),'close');
  await connect({source:'geojson',address:'https://geodacenter.github.io/sample_data/sids.geojson'});
  await source(async()=>{
    const q=s=>document.querySelector(s);
    q('#source53-read').click();
    for(let i=0;i<650;i++){
      if(q('#source53-error'))throw Error(q('#source53-error').textContent);
      if(q('#source53-summary'))break;
      await new Promise(r=>setTimeout(r,50));
    }
    if(q('#source53-summary')?.dataset.count!=='100'||q('[data-row-index]'))throw Error('SIDS count');
    q('#connect-open').click();
  });
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')),'SIDS');
  return {provinces:restored.length,geojson:(await state()).rowCount};
}
module.exports={publicSources};
