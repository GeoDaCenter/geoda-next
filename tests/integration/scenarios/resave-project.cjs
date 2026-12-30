async function resaveProject({call,toolbar,save,reopen,checkResave}){
  const wait=async(f,label)=>{
    for(let i=0;i<400;i++){if(await f())return;await new Promise(r=>setTimeout(r,40))}
    throw Error('Resave '+label);
  };
  await require('./classic-menus.cjs').sample(toolbar,call,'Guerry');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')),'close');
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')),'restore');
  const {epoch}=await call('geoda_workspace_state',{});
  const info=()=>call('geoda_project_info',{epoch});
  if((await info()).projectFile!=='project.gda')throw Error('MCP path leak');
  const warning=await checkResave(wait);
  if((await info()).records!==85)throw Error('Lost workspace');
  return {warning};
}
module.exports={resaveProject};
