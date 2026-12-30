async function averagesChart({menu,toolbar,call,drive,capture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('averagesChart: '+(label||f));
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
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Explore',kind);
  }else{
    await toolbar(()=>document.querySelector('[data-menu=Explore]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=averages]')));
    await toolbar(()=>document.querySelector('[data-command=averages]').click());
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=averages] '+s);
    const wait=async f=>{
      for(let i=0;i<410;i++){if(f())return;await new Promise(r=>setTimeout(r,22))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    const by=k=>q('select[aria-label="'+k+'"]');
    const pick=async(k,v)=>{
      const e=by(k);e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));
      await wait(()=>by(k).value===v&&q('.avg20[aria-busy=false]'));
    };
    await wait(()=>by('Averages variable'));
    if(!by('Period 2').disabled)throw Error('Single period');
    await pick('Averages variable','time:p_PHA');
    await pick('Comparison groups','all');
    if(!by('Group 1').disabled||by('Period 2').value!=='1')throw Error('All');
    await pick('Comparison groups','compare');
    if(by('Group 2').disabled||by('Period 2').value!=='0')throw Error('Regimes');
    await pick('Period 2','2');
    await wait(()=>q('aside .av-primary:enabled'));
    q('[data-save116]').click();
    q('aside .av-primary').click();
    await wait(()=>q('[data-cancel-results]'));
    q('[data-cancel-results]').click();
  },'averagesChart202');
  const find=async()=>(await state()).windows.find(w=>w.kind===kind&&w.ready);
  await wait(async()=>(await state()).windows.some(w=>w.role==='averagesReport'&&w.ready),'report');
  if(capture)await capture('did','[data-averages-report] pre');
  const {id}=await find();
  const read=(opt={})=>call('geoda_averages_panel',{epoch,id,revision,...opt});
  const {report:r,rows:panel,total,columns}=await read({results:true,limit:100});
  function near(x,y,tol=.00001){if(!(Math.abs(x-y)<tol))throw Error(x+' != '+y)}
  near(r.sd,34.3691,.00005);near(r.mean,44.5403,.00005);
  near(r.r2,.830374);near(r.adjusted,.829926);near(r.logLikelihood,-4638.68,.01);
  near(r.aic,9285.36,.01);near(r.schwarz,9305.51,.01);
  const c=r.coefficients.find(x=>x.term==='INTERACT');
  near(c.estimate,9.90215);near(c.se,1.78181);near(c.t,5.55735);
  if(total!==1140||panel.length!==100||columns.length!==9)throw Error('Panel shape');
  for(const row of panel)near(row.at(-1)+row.at(-2),row[3]);
  const page=await read({offset:570,limit:1});
  if(page.rows[0][2]!=='2020'||page.rows[0][4]!==1||page.columns.length!==7)throw Error('Time dummy');
  const update=async o=>(await call('geoda_view_update',{epoch,id,...o})).view;
  const all=await update({meanGroups:['all','all']});
  if(all.options.periods.join()!=='0,1')throw Error('Default periods');
  near((await read()).report.r2,.525070);
  await update({meanGroups:['unselected','selected'],periods:[0,2]});
  near((await read()).report.coefficients.at(-1).estimate,c.estimate);
  const next=await choose(true);
  let rejected=false;
  try{await read()}catch{rejected=true}
  if(!rejected)throw Error('Stale panel');
  await wait(async()=>!!await find(),'inverted');
  const inverted=(await read({revision:next})).report.coefficients.at(-1).estimate;
  near(inverted,-c.estimate);
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));

  await wait(async()=>(await find())?.options.periods.join()==='0,2','restored');
  if((await find()).options.meanGroups.join()!=='unselected,selected')throw Error('Restored groups');
  return {total,interaction:c.estimate,inverted,aic:r.aic,schwarz:r.schwarz,r2:r.r2};
}
module.exports={averagesChart};
