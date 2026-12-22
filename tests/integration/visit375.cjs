async function sqliteTables({call,toolbar,source=toolbar,capture,fixture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<350;i++){if(await f())return;await new Promise(r=>setTimeout(r,50))}
    throw Error('SQLite '+label+' '+await toolbar(()=>document.querySelector('[role=alert]')?.textContent));
  };
  const ready=()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled'));
  const opened=()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled'));
  const close=async()=>{
    await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
    await wait(ready,'empty workspace');
  };
  const check=async()=>{
    const {epoch}=await call('geoda_workspace_state',{});
    const {rows}=await call('geoda_table_read',{epoch,fields:['code','title','n','average'],limit:5});
    const expected=[['007','West',30,2.5],['008','East',20,null],['009','市中心',15,-0.7]];
    if(JSON.stringify(rows.map(r=>r.values))!==JSON.stringify(expected))throw Error(JSON.stringify(rows));
    return rows;
  };
  await wait(ready,'toolbar');
  if(capture)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const choices=[];
  for(const mixed of [true,false]){
    const layer=mixed?'Annual totals':undefined;
    await call('geoda_connect_source',{source:'file',format:'sqlite',...(layer?{layer}:{})});
    await wait(()=>source(()=>document.querySelector('#input-file82')?.value==='sqlite'),'format');
    if(fixture){
      fixture(mixed?'Mixed375.sqlite':'Records375.sqlite');
      await source(()=>document.querySelector('#connect-file').click());
    }else await toolbar(async()=>{
      const file=mixed?'Mixed375.sqlite':'Records375.sqlite';
      const list=new DataTransfer();
      list.items.add(new File([await (await fetch('/'+file)).blob()],file));
      const input=document.querySelector('.bar input[type=file]');
      input.addEventListener('click',e=>e.preventDefault(),{once:true});
      document.querySelector('#connect-file').click();
      input.files=list.files;
      input.dispatchEvent(new Event('change',{bubbles:true}));
    });
    await wait(()=>source(()=>{
      const issue=document.querySelector('#connect-source [role=alert]');
      if(issue)throw Error(issue.textContent);
      return !!document.querySelector('#database45-layer');
    }),'list');
    const choice=await source(()=>{
      const sel=document.querySelector('#database45-layer'),desc=document.querySelector('#database45-info');
      if(sel.value!=='Annual totals'||desc.dataset.size!=='3')throw Error(sel.outerHTML);
      return [Array.from(sel.options,o=>o.value).join(),desc.textContent];
    });
    if(choice[0]!==((mixed?'towns,projected,':'')+'Annual totals')||choice[1]!== (capture?'无几何':'No geometry'))throw Error(JSON.stringify(choice));
    choices.push(choice);
    if(capture&&mixed)await capture('connect');
    await source(()=>document.querySelector('#connect-open').click());
    await wait(opened,'open');
    await check();
    if(mixed)await close();
  }
  await save(wait);
  await close();
  await reopen();
  await wait(opened,'restore');
  return {choices,restored:await check()};
}
module.exports={sqliteTables};
