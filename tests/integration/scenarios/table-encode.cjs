async function repairDialog(step){
  const q=s=>document.querySelector(s);
  async function wait(f){
    for(let i=0;i<350;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f)+' '+(q('[data-encode]')?.innerText||q('[role=alert]')?.textContent));
  }
  if(step==='open'){
    await wait(()=>q('[data-column=community]'));
    q('[data-column=community]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:80,clientY:70}));
    await wait(()=>q('#selection-menu-recode'));
    q('#selection-menu-recode').click();
    await wait(()=>q('[data-text-changes="1"]')&&q('#variable-apply:enabled'));
    if(q('#encode-field').value!=='community'||!q('.conversion-list').textContent.includes('São Paulo'))throw Error('Preview');
    const count=q('#encode-to').options.length;
    if(count<25)throw Error('Incomplete menu');
    return {count,title:q('#encode-title').textContent};
  }
  if(step==='cancel'){
    q('[data-encode] button[type=button]').click();
    await wait(()=>!q('[data-encode]'));
    return true;
  }
  await wait(()=>q('#encode-field'));
  const el=q('#encode-field');
  el.value='community';el.dispatchEvent(new Event('change',{bubbles:true}));
  await wait(()=>q('[data-text-changes="1"]')&&q('#variable-apply:enabled'));
  const epoch=q('tbody[data-epoch]').dataset.epoch;
  q('#variable-apply').click();
  await wait(()=>!q('[data-encode]')&&q('tbody[data-epoch]')?.dataset.epoch!==epoch);
  return true;
}

async function tableEncode({toolbar,drive,menu,call,capture}){
  const initial=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const field='community',bad='SÃ£o Paulo',good='São Paulo';
  const read=async epoch=>(await call('geoda_table_read',{epoch,fields:[field,'TOT_POP'],limit:100})).rows;
  const original=await read(initial),key=original[0].key;
  await call('geoda_table_cell',{epoch:initial,field,key,input:bad});
  const epoch=(await state()).epoch;
  await call('geoda_table_show',{epoch});
  const status=await drive('table',repairDialog,'open');
  if(status.title!==(menu?'编码':'Encode'))throw Error(status.title);
  if(capture)await capture('table');
  await drive('table',repairDialog,'cancel');
  const repair=opts=>call('geoda_table_encode',{epoch,field,from:'windows-1252',encoding:'utf-8',...opts});
  const review=await repair({});
  if(review.changed!==1||review.invalid||review.examples[0].join()!==[key,bad,good].join())throw Error('Review');
  for(const opts of [{confirm:'district'},{field:'TOT_POP'},{encoding:'windows-1252'},{encoding:'utf-16le',confirm:field}]){
    let ok=false;
    try{await repair(opts)}catch{ok=true}
    if(!ok)throw Error('Accepted '+JSON.stringify(opts));
  }
  if(menu)menu('Table','table-recode');
  else{
    await toolbar(()=>document.querySelector('[data-menu=Table]').click());
    await toolbar(()=>document.querySelector('[data-command=table-recode]').click());
  }
  await drive('table',repairDialog,'apply');
  const verify=async first=>{
    const current=(await state()).epoch;
    const rows=await read(current);
    if(rows.length!==77||rows.some(({key,values:[v,p]},i)=>key!==original[i].key||p!==original[i].values[1]||v!==(i?original[i].values[0]:first)))throw Error('Text changed');
    return current;
  };
  const applied=await verify(good);
  await call('geoda_table_history',{epoch:applied,action:'undo'});
  const restored=await verify(bad);
  await repair({epoch:restored,confirm:field});
  await verify(good);
  return {...status,rows:review.rows,changed:review.changed,undo:true};
}
module.exports={tableEncode};
