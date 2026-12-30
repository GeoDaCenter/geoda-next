async function timeBinary({menu,toolbar,call,drive,capture,exportFormat}){
  const wait=async(f,label)=>{
    for(let i=0;i<700;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('timeBinary: '+(label||f));
  };
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const t=await call('geoda_time_group',{epoch,name:'Cars',labels:['2000','2010','2020'],fields:['p_CAR00','','p_CAR20']});
  const kind='timeEditor';
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Time',kind);
  }else{
    await toolbar(()=>document.querySelector('[data-menu=Time]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=timeEditor]')));
    await toolbar(()=>document.querySelector('[data-command=timeEditor]').click());
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=timeEditor] '+s);
    const wait=async f=>{
      for(let i=0;i<410;i++){if(f())return;await new Promise(r=>setTimeout(r,22))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    await wait(()=>q('#time-source'));
    q('#time-export-open').click();await wait(()=>q('#time-format'));
    if(q('#time-format').value!=='csv')throw Error('Initial format');
    const name=q('#time-filename');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(name,'Year328');
    name.dispatchEvent(new Event('input',{bubbles:true}));
    await wait(()=>q('#time-save:enabled'));
  },'timeBinary328');
  if(capture)await capture('save','[data-study=timeEditor] #time-export');
  const files={},errors={};
  for(const format of ['dbf','ods','sqlite','arrow','parquet','gdb']){
    const ext=format==='gdb'?'zip':format;
    try{
      await drive('study',async step=>{
        const field=document.querySelector('#time-format');
        field.value=step.split(':')[1];field.dispatchEvent(new Event('change',{bubbles:true}));
        if(!field.value||field.options.length!==7)throw Error('Format choices');
      },'timeBinary328:'+format);
      files[ext]=await exportFormat('Year328.'+ext,wait,'time');
    }catch(e){errors[format]=e.message.slice(0,320)}
  }
  try{
    const api=await call('geoda_time_table',{epoch,format:'arrow'});
    if(api.rows!==1710||!api.base64||files.arrow!==api.base64)throw Error('Tool file different '+api.rows+' '+api.base64?.length);
  }catch(e){errors.api=e.message.slice(0,320)}
  if(Object.keys(errors).length)throw Error(JSON.stringify(errors));
  return {files,errors};
}
module.exports={timeBinary};
