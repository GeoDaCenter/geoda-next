async function decodePage(step){
  const q=s=>document.querySelector(s);
  const wait=async f=>{
    for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
    throw Error(String(f)+' '+q('[data-encode]')?.innerText);
  };
  if(step==='apply'){
    const epoch=q('tbody[data-epoch]').dataset.epoch;
    q('#variable-apply').click();
    await wait(()=>!q('[data-encode]')&&q('tbody[data-epoch]')?.dataset.epoch!==epoch);
    return true;
  }
  await wait(()=>q('[data-column=community]'));
  q('[data-column=community]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:85,clientY:60}));
  await wait(()=>q('#selection-menu-recode'));
  q('#selection-menu-recode').click();
  await wait(()=>q('[data-encode] #encode-from'));
  const from=q('#encode-from');
  const set=name=>{from.value=name;from.dispatchEvent(new Event('change',{bubbles:true}))};
  for(const name of ['gbk','big5','shift_jis','euc-jp','euc-kr'])
    if(!Array.from(from.options,o=>o.value).includes(name))throw Error(name);
  set('shift_jis');await wait(()=>q('[data-invalid="1"]')&&q('#variable-apply:disabled'));
  set('gbk');await wait(()=>q('[data-text-changes="1"]')&&q('#variable-apply:enabled'));
  if(!q('.conversion-list').textContent.includes('上海'))throw Error('Missing city');
  return {label:from.selectedOptions[0].textContent,from:from.options.length,to:q('#encode-to').options.length};
}
async function asianText({call,menu,toolbar,drive,capture}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const field='community',state=()=>call('geoda_workspace_state',{});
  const read=async()=>(await call('geoda_table_read',{epoch,fields:[field,'TOT_POP'],limit:100})).rows;
  const rows=await read(),key=rows[0].key;
  const repair=(from,confirm)=>call('geoda_table_encode',{epoch,field,from,encoding:'utf-8',...(confirm&&{confirm:field})});
  const set=async input=>{
    await call('geoda_table_cell',{epoch,field,key,input});
    epoch=(await state()).epoch;
  };
  const verify=async city=>{
    epoch=(await state()).epoch;
    const saved=await read();
    if(saved.length!==77||saved.some((r,i)=>r.key!==rows[i].key||r.values[0]!== (i?rows[i].values[0]:city)||r.values[1]!==rows[i].values[1]))throw Error(city);
  };
  await set('涓婃捣');
  const preview=await repair('gbk');
  if(preview.invalid||preview.changed!==1||preview.examples[0][2]!=='上海')throw Error('Preview GBK');
  await call('geoda_table_show',{epoch});
  const result=await drive('table',decodePage,'asianText386');
  if(capture)await capture('table');
  await drive('table',decodePage,'apply');await verify('上海');
  await set('譌･譛ｬ');
  await repair('shift_jis',true);await verify('日本');
  await set('∠');
  let blocked=false;
  try{await repair('shift_jis',true)}catch{blocked=true}
  if(!blocked)throw Error('Ambiguous byte source');
  await verify('∠');
  return {result,blocked};
}
module.exports={asianText};
