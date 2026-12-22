// Run python3 tests/integration/mapinfo208.py "$PWD/runs/phase208" first.
async function mapInfoOpen({call,toolbar,source=toolbar,fixture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<380;i++){
      if(await f())return;
      if(!fixture){const err=await toolbar(()=>document.querySelector('[role=alert]')?.textContent);if(err)throw Error(label+' '+err)}
      await new Promise(r=>setTimeout(r,50));
    }
    throw Error('MapInfo '+label+' '+await toolbar(()=>document.querySelector('[role=alert]')?.textContent));
  };
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')),'ready');
  if(fixture)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const report={};
  async function check(epsg){
    const {epoch}=await call('geoda_workspace_state',{});
    const info=await call('geoda_project_info',{epoch});
    if(info.sourceEpsg!==epsg||info.records!==3||info.fields!==3||info.boundsWgs84.some((x,i)=>Math.abs(x-[-87.73,41.88,-87.65,41.92][i])>3e-7))
      throw Error(JSON.stringify(info));
    const result=await call('geoda_table_read',{epoch,fields:['code','City','count'],limit:4});
    if(JSON.stringify(result.rows.map(r=>r.values))!==JSON.stringify([['001','Chicago',10],['002','Evanston',11],['003','Oak Park',12]]))throw Error(JSON.stringify(result));
    return info;
  }
  for(const [base,exts,epsg] of [['towns208',['mid','mif'],4326],['areas208',['tab','map','id','dat'],3857]]){
    await call('geoda_connect_source',{source:'file',format:'mapinfo'});
    await wait(()=>source(()=>document.querySelector('#input-file82')?.value==='mapinfo'),'format');
    if(fixture){
      fixture(base+'.'+exts[0]);
      await source(()=>document.querySelector('#connect-file').click());
    }else await toolbar(async()=>{
      const list=new DataTransfer();
      for(const ext of exts){
        const name=base+'.'+ext;
        list.items.add(new File([await (await fetch('/'+name)).blob()],name));
      }
      document.querySelector('#connect-source').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:list}));
    });
    await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')),base);
    report[base]=await check(epsg);
    if(epsg===4326){
      await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
      await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')),'close');
    }
  }
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));

  report.restored=await check(3857);
  return report;
}
module.exports={mapInfoOpen};
