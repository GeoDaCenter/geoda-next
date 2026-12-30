async function averageDatabase({menu,toolbar,call,drive,capture}){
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
  const panel=options=>call('geoda_averages_panel',{epoch,id:view.id,revision,format:'postgis',...options});
  for(const args of [{limit:5},{revision:'-1'},{showReport:true}]){
    if(await panel(args).then(()=>true,()=>false))throw Error('Conflicting request');
  }
  const notices=[];
  for(const results of [false,true]){
    if(results){
      const confirm=await panel({results:true});
      if(!confirm.requiresConfirmation||confirm.columns.length!==9||confirm.total!==1140)throw Error(JSON.stringify(confirm));
    }
    await drive('study',async step=>{
      const q=s=>document.querySelector('[data-study=averages] '+s);
      const wait=async f=>{
        for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,22))}
        throw Error(String(f)+' '+q('[role=alert]')?.textContent);
      };
      const fit=step.endsWith(':fit');
      if(!fit){
        await wait(()=>q('[data-dummy116]:enabled'));
        q('[data-dummy116]').click();await wait(()=>q('[data-format116]'));
        if(q('[data-format116]').options.length!==8)throw Error('Lost file outputs');
        q('[data-destination116=Database]').click();
      }
      await wait(()=>q('#database-host:enabled'));
      if(!q('[data-destination116=Database]').checked||q('[data-format116]'))throw Error('Expected database');
      const name=(fit?'Fit_':'Dummy_')+(window.study?'desktop':'web');
      for(const [k,v] of Object.entries({'[data-file116]':name,'#database-host':'127.0.0.1','#database-port':'49632','#database-database':'postgres','#database-user':'writer333','#database-password':'fixture-only-333'})){
        const el=q(k);
        if(el.readOnly){if(el.value!==v)throw Error('Unexpected gateway');continue}
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,v);
        el.dispatchEvent(new Event('input',{bubbles:true}));
        await new Promise(requestAnimationFrame);
      }
    },'averageDatabase373:'+(results?'fit':'dummy'));
    if(capture&&results)await capture('panel','[data-panel116] #database-host');
    if(await panel({results:!results}).then(()=>true,()=>false))throw Error('Replaced active dialog');
    notices.push(await drive('study',async()=>{
      const q=s=>document.querySelector('[data-panel116] '+s);
      q('button[type=submit]').click();
      for(let i=0;i<350&&!q('[data-created116]');i++){
        if(q('[role=alert]'))throw Error(q('[role=alert]').innerText);
        await new Promise(r=>setTimeout(r,25));
      }
      const text=q('[data-created116]')?.innerText;
      if(!text?.includes('1140')||q('#database-password'))throw Error('Receipt '+text);
      q('button').click();
      await new Promise(requestAnimationFrame);
      return text;
    },'averageDatabase373'));
  }
  return {notices};
}
module.exports={averageDatabase};
