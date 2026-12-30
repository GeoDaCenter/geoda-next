async function averageFiles({menu,toolbar,call,drive,capture,exportFormat}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('averageFiles: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const kind='averages';
  await call('geoda_time_group',{epoch,name:'p_PHA',fields:['p_PHA00','p_PHA10','p_PHA20'],labels:['2000','2010','2020']});
  const rows=[];
  for(let offset=0;offset<570;offset+=200)rows.push(...(await call('geoda_table_read',{epoch,fields:['ALTID'],offset,limit:200})).rows);
  const choose=async inverse=>{
    let {revision}=await state();
    const keys=rows.filter(({values:[v]})=>(v>=1807&&v<=2616)!==inverse).map(r=>r.key);
    if(keys.length!==(inverse?380:190))throw Error('Altitude '+keys.length);
    for(let i=0;i<keys.length;i+=100){
      ({revision}=await call('geoda_selection',{epoch,revision,mode:i?'add':'replace',keys:keys.slice(i,i+100)}));
    }
    return revision;
  };
  const revision=await choose(false);
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const {view}=await call('geoda_view_open',{epoch,kind,fields:['p_PHA00','p_PHA10','p_PHA20'],seriesName:'p_PHA',
    meanGroups:['selected','unselected'],periods:[0,2],showSettings:true});
  const files={};
  for(const format of ['sqlite','parquet']){
    await drive('study',async step=>{
      const q=s=>document.querySelector('[data-study=averages] '+s);
      const wait=async f=>{
        for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,22))}
        throw Error(String(f)+' '+q('[role=alert]')?.textContent);
      };
      await wait(()=>q('[data-dummy116]:enabled'));
      const format=step.split(':')[1];
      if(format==='sqlite')q('[data-dummy116]').click();
      else{
        q('[data-inline-report]').click();q('[data-save116]').click();
        await wait(()=>q('[data-save116]').checked);
        q('aside .av-primary').click();await wait(()=>q('[data-confirm-results]'));q('[data-confirm-results]').click();
      }
      await wait(()=>q('[data-format116]'));
      const field=q('[data-format116]');
      if(field.options.length!==8)throw Error('Missing output formats');
      field.value=format;field.dispatchEvent(new Event('change',{bubbles:true}));
    },'averageFiles330:'+format);
    if(capture&&format==='parquet')await capture('save-panel','[data-panel116]');
    const name=format==='sqlite'?'Dummy.sqlite':'Diff-in-Diff.parquet';
    files[name]=await exportFormat(name,wait,'dummy');
    const file=await call('geoda_averages_panel',{epoch,id:view.id,revision,results:format==='parquet',format});
    if(file.total!==1140||file.base64!==files[name]||file.columns.length!==(format==='sqlite'?7:9))throw Error('Tool mismatch '+format);
  }
  return {files};
}
module.exports={averageFiles};
