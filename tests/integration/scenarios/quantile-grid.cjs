async function quantileGrid({menu,toolbar,call,drive,capture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('quantileGrid: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoSDOH');
  const kind='quantileMulti';
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Space','quantileMulti');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=lisa-menu]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=quantileMulti]')));
    await toolbar(()=>document.querySelector('[data-command=quantileMulti]').click());
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=quantileMulti] '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    async function set(s,v){
      const el=q(s);Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
      await wait(()=>q(s).value===v);
    }

    await wait(()=>q('#lisa29-target'));
    await set('#lisa29-source','ChldPvt14');
    q('#lisa29-add').click();
    await wait(()=>q('#lisa29-field').value==='QT2');
    await set('#lisa29-at','5');q('#lisa29-add').click();
    const table=q('#lisa29-target');
    await wait(()=>table.rows.length===3);
    if(table.rows[0].cells.length!==4||table.rows[1].cells[2].textContent!=='1'||table.rows[2].cells[2].textContent!=='5')throw Error(table.innerText);
    table.rows[2].focus();table.rows[2].dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowUp',bubbles:true}));
    await wait(()=>table.rows[1].getAttribute('aria-selected')==='true');
    q('#lisa29-remove').click();
    await wait(()=>q('#lisa29-field').value==='QT1'&&q('#lisa29-at').value==='1'&&table.rows.length===2);
    q('#lisa29-add').click();await wait(()=>table.rows.length===3);
    q('#lisa29-separate').click();await wait(()=>q('#swap92'));
    q('#swap92').click();await wait(()=>table.rows[1].cells[3].textContent==='QT1');
    q('#lisa29-manager').click();
  },'quantileGrid317');
  const manager=async()=>(await state()).windows.find(w=>w.kind==='weights22');
  await wait(manager,'manager');
  await call('geoda_view_close',{epoch,id:(await manager()).id});
  await wait(async()=>!await manager(),'manager closed');
  const grid=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=quantileMulti] '+s);
    const table=q('#lisa29-target');
    if(!q('#lisa29-separate').checked||!q('#lisa29-write').checked||q('#lisa29-source').size!==13||q('#lisa26-run').disabled)throw Error('Lost draft');
    const weights=q('#lisa26-weights');weights.value='@knn';weights.dispatchEvent(new Event('change',{bubbles:true}));
    return Array.from(table.rows,r=>Array.from(r.cells,c=>c.textContent));
  },'quantileGrid317');
  if(capture)await capture('grid','[data-study=quantileMulti]');
  await drive('study',()=>{
    const run=document.querySelector('[data-study=quantileMulti] #lisa26-run');
    const bounds=run.closest('.lisa-root').getBoundingClientRect();
    if(bounds.width>700&&bounds.height>=680&&run.getBoundingClientRect().bottom>bounds.bottom)throw Error('Run below fold');
    run.click();
  },'quantileGrid317');
  const find=async k=>(await state()).windows.find(w=>w.kind===k&&w.ready);
  await wait(async()=>{
    try{return epoch!==(await state()).epoch&&await find(kind)}
    catch(e){if(!/Workspace is busy|StaleEpoch/.test(e.message))throw e}
  },'write and restore');
  const a=await find(kind),next=a.id.split('/')[0];
  const read=async(epoch,fields)=>{
    const rows=[];
    for(let offset=0;offset<791;offset+=100)rows.push(...(await call('geoda_table_read',{epoch,fields,offset,limit:100})).rows);
    return {rows};
  };
  const check=async epoch=>{
    const result=await read(epoch,['QT1','QT2']);
    const pairs=result.rows.map(x=>x.values);
    if(pairs.length!==791||pairs.some(([l,h])=>l+h>1)||[0,1].some(i=>pairs.filter(p=>p[i]===1).length!==158))throw Error('Indicator values');
  };
  await check(next);
  if(a.summary.cuts.join()!=='790,1,0,0'||a.options.quantiles.map(b=>b.field).join()!=='QT1,QT2')throw Error(JSON.stringify(a));
  const {view}=await call('geoda_view_open',{epoch:next,kind:'quantileLocal',fields:['ChldPvt14'],quantiles:[{k:5,at:5,field:'PVT5K6'}],
    weights:'@knn',metric:'euclidean',neighborCount:6,epsg:3435});
  if(view.summary.cuts.join()!=='715,23,36,17'||view.summary.sites!==158)throw Error(JSON.stringify(view));
  if(capture)await capture('single','[data-study=quantileLocal]');
  return {grid,lowHigh:a.summary.cuts,high:view.summary.cuts,sites:view.summary.sites};
}
module.exports={quantileGrid};
