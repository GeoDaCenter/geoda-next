async function projectDetails({call,toolbar,source=toolbar,information=toolbar,info,capture,fixture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<380;i++){if(await f())return;await new Promise(r=>setTimeout(r,50))}
    throw Error('Project Information '+label);
  };
  const ready=()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled'));
  const opened=()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled'));
  await wait(ready,'toolbar');
  if(capture)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await call('geoda_connect_source',{source:'file',format:'parquet'});
  await wait(()=>source(()=>document.querySelector('#input-file82')?.value==='parquet'),'picker');
  if(fixture){
    fixture('Classic.parquet');
    await source(()=>document.querySelector('#connect-file').click());
  }else await toolbar(async()=>{
    const list=new DataTransfer();
    list.items.add(new File([await (await fetch('/Classic.parquet')).blob()],'Classic.parquet'));
    document.querySelector('#connect-source').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:list}));
  });
  const read=async()=>{
    await wait(opened,'active');
    const {epoch}=await call('geoda_workspace_state',{});
    const data=await call('geoda_project_info',{epoch});
    if(data.sourceEpsg!==3857||!data.proj4?.includes('+proj=merc')||
        !data.boundsSource?.every((v,i)=>Math.abs(v-[-9761606.1477,5143020.9407,-9757153.368,5146011.6793][i])<1e-4)||
        /[\\/]/.test([data.sourceFile,data.projectFile].join()))throw Error(JSON.stringify(data));
    return data;
  };
  const initial=await read();
  if(initial.projectFile||initial.sourceFile!=='Classic.parquet'||initial.sourceType!=='Parquet')throw Error(JSON.stringify(initial));
  if(info)await info();
  else await toolbar(async()=>{
    document.querySelector('[data-menu=File]').click();
    await new Promise(requestAnimationFrame);
    document.querySelector('[data-command=file-info]').click();
  });
  await wait(()=>information(()=>!!document.querySelector('[data-info-field]')),'rows');
  if(capture)await capture('information');
  const ui=await information(()=>{
    const dlg=document.querySelector('#project-information');
    const values=Object.fromEntries([...dlg.querySelectorAll('dd')].map(el=>[el.dataset.infoField,el.textContent]));
    if(dlg.scrollWidth>dlg.clientWidth+1)throw Error('clipped fields');
    const ok=dlg.querySelector('button'),box=ok.getBoundingClientRect(),frame=dlg.getBoundingClientRect();
    if(box.bottom>Math.min(innerHeight,frame.bottom)||box.top<frame.top||!box.height)throw Error('OK button clipped');
    ok.click();
    return {...values,heading:dlg.querySelector('h2').textContent};
  });
  if(ui.heading!==(capture?'项目信息':'Project Information')||ui['CRS (proj4 format)']!==initial.proj4||
    ui['Data Source Type']!=='Parquet'||!ui['Data Source File'].endsWith(capture?'/Classic.parquet':'Classic.parquet')||
    !ui['Lower left (source)'].startsWith('-9761606.1477'))throw Error(JSON.stringify(ui));
  await save(wait);
  const saved=await read();
  if(!saved.projectFile?.endsWith('.gda')||saved.sourceFile!==initial.sourceFile)throw Error(JSON.stringify(saved));
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(ready,'close');
  await reopen();
  const restored=await read();
  if(!restored.projectFile?.endsWith('.gda')||restored.sourceFile!==restored.projectFile)throw Error(JSON.stringify(restored));
  return {initial,heading:ui.heading,saved,restored};
}
module.exports={projectDetails};
