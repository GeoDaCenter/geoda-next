async function formatPage(step){
  const q=s=>document.querySelector(s);
  const wait=async f=>{
    for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
    throw Error(String(f)+' '+q('#table-separators')?.innerText);
  };
  const pref=()=>JSON.parse(localStorage.getItem('geoda.table.separators'));
  const header=()=>q('[data-column=TOT_POP]');
  const cell=()=>q('td[data-cell-index="'+header().closest('th').dataset.fieldIndex+'"]');
  await wait(()=>q('#table-separators[open]')&&header()&&cell());
  const value=()=>q('#table-separators output')?.textContent;
  if(step==='preview'){
    if(value()!=='1.234,56')throw Error('Incorrect preview');
    return {title:q('#separators-title').textContent,raw:cell().title};
  }
  if(step==='cancel'){
    const before=pref();
    q('#separator-reset + button').click();
    await wait(()=>!q('#table-separators'));
    if(JSON.stringify(pref())!==JSON.stringify(before))throw Error('Cancel');
    return true;
  }
  if(step==='save'){
    const raw=cell().title;
    q('#table-separators button[type=submit]').click();
    await wait(()=>!q('#table-separators')&&cell().textContent.includes('.'));
    if(cell().title!==raw||pref().decimal!==',')throw Error('Display only');
    header().dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:85,clientY:60}));
    await wait(()=>q('#selection-menu-separators'));
    q('#selection-menu-separators').click();
    await wait(()=>value()==='1.234,56');
    q('#separator-reset').click();
    await wait(()=>!q('#table-separators'));
    if(pref()!=='system')throw Error('System reset');
    return cell().textContent;
  }
  const expected=new Intl.NumberFormat().format(1234.56).replace(/\s/g,' ');
  if(value()!==expected)throw Error('Expected '+expected+', got '+value());
  return value();
}
async function numberFormat({call,menu,toolbar,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const show=separators=>call('geoda_table_show',{epoch,separators});
  for(const bad of [{decimal:'.'},{decimal:',',thousands:','}]){
    let blocked=false;
    try{await show(bad)}catch{blocked=true}
    if(!blocked)throw Error('Accepted invalid separators');
  }
  const custom={decimal:',',thousands:'.'};
  const result=await show(custom);
  if(!result.awaitingInput||result.preview!=='1.234,56')throw Error('Missing preview');
  const page=await drive('table',formatPage,'preview');
  if(menu?!page.title.includes('分隔符'):!page.title.includes('Separators'))throw Error(page.title);
  if(capture){
    await toolbar(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))));
    await capture('table');
  }
  await drive('table',formatPage,'cancel');
  await show(custom);
  const reset=await drive('table',formatPage,'save');
  await show({});
  const system=await drive('table',formatPage,'system');
  if((await call('geoda_workspace_state',{})).epoch!==epoch)throw Error('Epoch changed');
  return {page,reset,system};
}
module.exports={numberFormat};
