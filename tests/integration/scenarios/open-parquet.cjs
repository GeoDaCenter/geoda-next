// Classic is GeoDa's export of phase207/projected. Next and Time are
// unchanged Save As results from phases 211 and 328 respectively.
async function openColumnar({call,toolbar,source=toolbar,capture,fixture},format){
  const wait=async(f,label)=>{
    for(let i=0;i<450;i++){if(await f())return;await new Promise(r=>setTimeout(r,45))}
    throw Error(format+' '+label+' '+await toolbar(()=>document.body.innerText.slice(-450)));
  };
  const ready=()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled'));
  await wait(ready,'toolbar');
  if(capture)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const evidence={};
  for(const sample of ['Classic','Next','Time']){
    const filename=sample+'.'+format;
    await call('geoda_connect_source',{source:'file',format});
    await wait(async()=>await source(()=>document.querySelector('#input-file82')?.value)===format,'filter');
    if(fixture){
      fixture(filename);
      await source(()=>document.querySelector('#connect-file').click());
    }else await toolbar(async()=>{
      const list=new DataTransfer();
      list.items.add(new File([await (await fetch('/'+filename)).blob()],filename));
      document.querySelector('#connect-source').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:list}));
    });
    await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')),'open '+sample);
    const {epoch}=await call('geoda_workspace_state',{});
    const info=await call('geoda_project_info',{epoch});
    const fields=sample==='Classic'?['code','City','count']:sample==='Next'?['geoda_id','ID']:['STID','ID','TIME','Cars'];
    const {rows}=await call('geoda_table_read',{epoch,fields,limit:2});
    evidence[sample]={info,rows};
    const first=rows[0].values;
    const ok=sample==='Classic'?info.fields===3&&first.join()==='001,Chicago,10'&&rows[1].values[0]==='002'&&
      info.boundsWgs84.every((v,i)=>Math.abs(v-[-87.69,41.88,-87.65,41.90][i])<1e-7):
      sample==='Next'?first[0]==='12243012'&&first[1]===12243012&&rows[0].key==='12243012':
      info.records===1710&&first.slice(0,3).join()==='1,0,2000'&&Math.abs(first[3]-2.962962963)<1e-8;
    if(!ok||sample!=='Time'&&(info.sourceEpsg!==3857||info.records!==2))throw Error(JSON.stringify(evidence[sample]));
    if(sample!=='Time'){
      await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
      await wait(ready,'close');
    }
  }
  return evidence;
}
const openParquet=host=>openColumnar(host,'parquet');
module.exports={openParquet,openColumnar};
