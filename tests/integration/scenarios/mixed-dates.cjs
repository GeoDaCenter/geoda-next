// Fig. 2.19. Source time is local, never use the browser's Date parser.
async function conversionPage(){
  const q=s=>document.querySelector(s);
  const wait=async f=>{
    for(let i=0;i<400;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f)+' '+(q('#variable-dialog')?.innerText?.slice(-420)||q('[role=alert]')?.textContent));
  };
  const click=async s=>{await wait(()=>q(s)&&!q(s).disabled);q(s).click();await new Promise(requestAnimationFrame)};
  const set=async(id,v)=>{
    const el=q('#variable-'+id);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);
    el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
    await new Promise(requestAnimationFrame);
  };
  await click('[data-edit-type=Date]');
  await wait(()=>q('.variable-current #variable-type'));
  await set('type','datetime');
  const input=q('#variable-pattern');
  if(input.value||q('#variable-remember'))throw Error('Expected Automatic');
  await wait(()=>q('.variable-preview[data-invalid="0"][data-rows="1412"]'));
  const text=q('.conversion-list').innerText;
  if(!text.includes('2024-02-29 00:00:00')||!text.includes('2020-08-09 20:30:00'))throw Error(text);
  await set('pattern','%m/%d/%Y %I:%M:%S %p');
  await wait(()=>q('.variable-preview[data-invalid="1"]'));
  if(!q('#variable-apply:disabled'))throw Error('Single-format check ignored the leap day');
  await set('pattern','');
  await wait(()=>q('.variable-preview[data-invalid="0"]'));
  const label=input.placeholder;
  await click('#variable-apply');
  await wait(()=>!q('#variable-dialog')&&q('[data-edit-type=Date]'));
  return label;
}
async function mixedDates({call,menu,toolbar,drive}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Carjackings');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const read=async()=> (await call('geoda_table_read',{epoch,fields:['Date'],limit:2})).rows;
  const key=(await read())[0].key;
  const refresh=async()=>{epoch=(await call('geoda_workspace_state',{})).epoch};
  const edit=async input=>{
    await call('geoda_table_cell',{epoch,field:'Date',key,input});
    await refresh();
  };
  const patterns=['%Y-%m-%d','%m/%d/%Y %I:%M:%S %p'];
  const convert=(opts={})=>call('geoda_table_type',{epoch,field:'Date',action:'preview',target:'datetime',patterns,...opts});
  await edit('2023-02-29');
  const bad=await convert();
  if(bad.invalid!==1||bad.problems[0].key!==key)throw Error('Missing invalid date');
  for(const args of [{action:'apply'},{pattern:patterns[0]},{patterns:[]},{target:'integer'},{patterns:['%z']}]){
    let rejected=false;
    try{await convert(args)}catch{rejected=true}
    if(!rejected)throw Error('Expected rejection '+JSON.stringify(args));
  }
  if((await read())[0].values[0]!=='2023-02-29')throw Error('Failed conversion modified date');
  await edit('2024-02-29');
  const preview=await convert();
  if(preview.valid!==1412||preview.invalid||preview.missing)throw Error('Missing date');
  epoch=(await convert({action:'apply'})).epoch;
  const converted=await read();
  if(converted.some((row,i)=>row.values[0]!==preview.examples[i].after))throw Error('Preview and apply differ');
  await call('geoda_table_history',{epoch,action:'undo'});
  await refresh();
  if((await read())[0].values[0]!=='2024-02-29')throw Error('Undo date conversion');
  await call('geoda_table_show',{epoch});
  const label=await drive('table',conversionPage,'mixedDates491');
  if(label!==(menu?'自动识别 · 偏好设置':'Automatic · Preferences'))throw Error(label);
  await refresh();
  const rows=await read();
  if(JSON.stringify(rows)!==JSON.stringify(converted))throw Error('UI and tool conversion differ');
  return {label,invalid:bad.invalid,valid:preview.valid,rows};
}
module.exports={mixedDates};
