async function saveWorkspace({call,toolbar,menu,prompt=toolbar,capture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<420;i++){if(await f())return;await new Promise(r=>setTimeout(r,40))}
    throw Error('Save Project '+label);
  };
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Guerry');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const open=()=>prompt(()=>!!document.querySelector('#save-project[open]'));
  if(menu)await menu(null,'file-save');
  else await toolbar(async()=>{
    document.querySelector('[data-menu=File]').click();
    await new Promise(requestAnimationFrame);
    document.querySelector('[data-command=file-save]').click();
  });
  await wait(open,'File menu');
  await prompt(async()=>{
    const input=document.querySelector('#save-project input');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'../wrong');
    input.dispatchEvent(new Event('input',{bubbles:true}));
    await new Promise(requestAnimationFrame);
    if(!document.querySelector('#save-project [type=submit]:disabled'))throw Error('Invalid name accepted');
    document.querySelector('#save-project [type=button]').click();
  });
  await wait(async()=>!await open(),'cancel');
  if((await call('geoda_project_info',{epoch})).projectFile)throw Error('Written on cancel');
  let rejected=false;
  try{await call('geoda_save_project',{epoch,filename:'../bad'})}catch{rejected=true}
  if(!rejected)throw Error('Accepted a path');
  const preview=await call('geoda_save_project',{epoch,filename:'Guerry379'});
  if(!preview.awaitingInput||preview.filename!=='Guerry379.gda')throw Error(JSON.stringify(preview));
  await wait(open,'tool dialog');
  const ui=await prompt(()=>{
    const dlg=document.querySelector('#save-project');
    for(const button of dlg.querySelectorAll('button')){
      const b=button.getBoundingClientRect();
      if(b.height>48||b.bottom>Math.min(innerHeight,dlg.getBoundingClientRect().bottom)||button.scrollWidth>button.clientWidth+1)throw Error('Project button clipped');
    }
    return [dlg.querySelector('input').value,dlg.querySelector('h2').textContent];
  });
  if(ui[0]!==preview.filename||ui[1]!== (capture?'保存项目':'Save Project'))throw Error(JSON.stringify(ui));
  if(capture)await capture('saveProject');
  await save(wait,preview.filename);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')),'close');
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')),'restore');
  const restored=await call('geoda_workspace_state',{});
  const info=await call('geoda_project_info',{epoch:restored.epoch});
  if(info.records!==85||restored.epoch===epoch)throw Error(JSON.stringify(info));
  return {preview,ui,restored:info.records};
}
module.exports={saveWorkspace};
