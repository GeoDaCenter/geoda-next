async function sqliteMetadata({call,toolbar,source=toolbar,fixture,menu,drive,menuItems,capture}){
  const wait=async f=>{
    for(let i=0;i<500;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const empty=()=>wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await empty();
  if(menuItems)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const load=async layer=>{
    await call('geoda_connect_source',{source:'file',format:'sqlite',layer});
    await wait(()=>source(()=>document.querySelector('#input-file82')?.value==='sqlite'));
    if(fixture){
      fixture('Mixed375.sqlite');
      await source(()=>document.querySelector('#connect-file').click());
    }else await toolbar(async()=>{
      const file='Mixed375.sqlite';
      const list=new DataTransfer();
      list.items.add(new File([await (await fetch('/'+file)).blob()],file));
      const input=document.querySelector('.bar input[type=file]');
      input.addEventListener('click',e=>e.preventDefault(),{once:true});
      document.querySelector('#connect-file').click();
      input.files=list.files;
      input.dispatchEvent(new Event('change',{bubbles:true}));
    });
    await wait(()=>source(()=>{
      const problem=document.querySelector('#connect-source [role=alert]');
      if(problem)throw Error(problem.textContent);
      return !!document.querySelector('#database45-system');
    }));
  };
  await load('geometry_columns');
  const choices=await source(async()=>{
    const q=s=>document.querySelector(s),tick=()=>new Promise(requestAnimationFrame);
    const sel=q('#database45-layer'),box=q('#database45-system');
    const all=()=>Array.from(sel.options,o=>o.value);
    const visible=all();
    if(sel.value!=='geometry_columns'||!box.checked||!visible.includes('spatial_ref_sys')||
      visible.some(v=>/^(sqlite_|annual_view|SpatialIndex|KNN2|sql_statements_log|spatialite_history)/i.test(v)))
      throw Error('Unexpected metadata '+visible);
    box.click();await tick();
    if(all().join()!=='towns,projected,Annual totals'||sel.value!=='towns'||box.checked)
      throw Error('Cannot hide metadata '+all());
    box.click();await tick();
    sel.value='geometry_columns';sel.dispatchEvent(new Event('change',{bubbles:true}));await tick();
    if(q('#database45-info').dataset.size!=='2')throw Error('Geometry catalog row count');
    return visible;
  });
  if(capture)await capture('connect');
  await source(()=>document.querySelector('#connect-open').click());
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const {epoch}=await call('geoda_workspace_state',{});
  const {rows}=await call('geoda_table_read',{epoch,fields:['f_table_name','srid'],limit:3});
  if(rows.map(r=>r.values.join()).sort().join('|')!=='projected,3857|towns,4326')throw Error(JSON.stringify(rows));
  await menu('File','preferences');
  await drive('study',async()=>{
    const q=s=>document.querySelector(s),tick=()=>new Promise(requestAnimationFrame);
    q('#pref-tab-Data').click();await tick();
    const el=q('#pref-hide-sqlite');
    if(!el.checked)throw Error('Default visibility');
    el.click();await tick();
    q('#pref-apply').click();await tick();
    q('#pref-defaults').click();await tick();
    if(!el.checked)throw Error('Reset');
    q('.pref128 footer button:nth-child(2)').click();
  },'sqliteMetadata489');
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await empty();
  await load('Annual totals');
  const restored=await source(()=>document.querySelector('#database45-system').checked&&
    document.querySelector('#database45-layer').value==='Annual totals'&&
    Array.from(document.querySelector('#database45-layer').options,o=>o.value));
  if(JSON.stringify(restored)!==JSON.stringify(choices))throw Error('Visibility lost');
  await source(()=>document.querySelector('#connect-source [aria-label=Close]').click());
  return {choices,rows};
}
module.exports={sqliteMetadata};
