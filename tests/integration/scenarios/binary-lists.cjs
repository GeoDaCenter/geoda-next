async function binaryLists({call,toolbar,menu,drive,capture}){
  const start=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoSDOH');
  if(menu)await toolbar(()=>{localStorage.setItem('geoda-next.language','zh');window.dispatchEvent(new Event('geoda-next.language'))});
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<400;i++){
      const r=await f();if(r)return r;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(String(f));
  };
  const epoch=start;
  const expected={joinLocal:'651,30,42,68',joinBi:'790,0,1,0',joinCo:'716,31,20,24'};
  const output={};
  for(const kind of Object.keys(expected)){
    if(menu)menu('Space',kind);
    else{
      await toolbar(()=>document.querySelector('[data-tool=lisa-menu]').click());
      await wait(()=>toolbar(()=>!!document.querySelector('[data-command='+kind+']')));
      await toolbar(()=>document.querySelector('[data-command='+kind+']').click());
    }
    const step='binaryLists316:'+kind;
    const overlap=await drive('study',async step=>{
      const kind=step.split(':')[1],q=s=>document.querySelector('[data-study='+kind+'] '+s);
      const wait=async f=>{for(let i=0;i<220;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
      await wait(()=>q('#lisa29-cancel'));
      const set=(e,v)=>{e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}))};
      const x=q('#lisa29-variable-0'),y=q('#lisa29-variable-1');
      let overlap='';
      if(kind==='joinCo'){
        for(const f of ['CAR','Blk']){
          const row=q('input[data-candidate][value='+f+']');
          row.click();await wait(()=>row.checked);
        }
      }else{
        if(x.size!==12||x.querySelector('[value=ChldPvt14]'))throw Error(x.outerHTML);
        if(y){
          if(y.size!==12||x.getBoundingClientRect().right>y.getBoundingClientRect().left)throw Error('Layout');
          set(x,'CAR');set(y,'Blk');await wait(()=>q('[data-join-warning]')&&q('#lisa26-run:disabled'));
          overlap=q('[data-join-warning]').textContent;
          if(!overlap.includes('167'))throw Error(overlap);
          set(x,'Hisp');await wait(()=>!q('[data-join-warning]'));
          q('#swap88').click();await wait(()=>x.value==='Blk'&&y.value==='Hisp');
          q('#swap88').click();await wait(()=>x.value==='Hisp'&&y.value==='Blk');
        }else set(x,'Hisp');
      }
      set(q('#lisa26-weights'),'@knn');
      await wait(()=>q('#lisa28-epsg')?.value==='3435'&&q('#lisa26-run:enabled'));
      return overlap;
    },step);
    if(capture&&kind==='joinBi')await capture('lists','[data-study=joinBi]');
    await drive('study',async step=>{
      const q=s=>document.querySelector('[data-study='+step.split(':')[1]+'] '+s);
      q('#lisa26-run').click();
      for(let i=0;i<240;i++){
        if(q('[data-lisa-significance="1"]')){
          if(q('.cart-tools').querySelectorAll('button').length!==10)throw Error('Toolbar');
          return;
        }
        await new Promise(r=>setTimeout(r,25));
      }
      throw Error('Join map '+q('[role=alert]')?.textContent);
    },step);
    const w=await wait(async()=>(await state()).windows.find(w=>w.kind===kind&&w.ready));
    const graph=await call('geoda_lisa_navigate',{epoch,id:w.id,map:'significance',connectivity:kind==='joinBi'?{showNeighbors:true}:{showGraph:true}});
    output[kind]={cuts:w.summary.cuts.join(),fields:w.fields,overlap,graph:graph.connectivity.edges};
  }
  if(Object.keys(expected).some(k=>output[k].cuts!==expected[k]))throw Error(JSON.stringify(output));
  return output;
}
module.exports={binaryLists};
