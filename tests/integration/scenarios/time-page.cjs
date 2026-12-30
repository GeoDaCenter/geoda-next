async function timePage({menu,toolbar,call,drive,capture,exportFormat}){
  const wait=async(f,label)=>{
    for(let i=0;i<700;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('timePage: '+(label||f));
  };
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const t=await call('geoda_time_group',{epoch,name:'Cars',labels:['2000','2010','2020'],fields:['p_CAR00','','p_CAR20']});
  await call('geoda_weights',{epoch,action:'create',kind:'queen',name:'Queen327'});
  const {rows}=await call('geoda_table_read',{epoch,fields:['p_CAR00','p_CAR20'],limit:1});
  const {revision}=await call('geoda_workspace_state',{});
  await call('geoda_selection',{epoch,revision,mode:'replace',keys:[rows[0].key]});
  const page=offset=>call('geoda_time_table',{epoch,offset,limit:2});
  const a=await page(569),b=await page(1140);
  if(a.end!==571||a.total!==1710||a.rows[1][0]!==571||a.rows[1][2]!==1||a.rows[1].at(-1)!==null||
    b.rows[0].at(-1)!==rows[0].values[1]||!a.gal||!a.columns.includes('SELECT'))throw Error(JSON.stringify(a));
  let rejected=false;try{await page(1710)}catch{rejected=true}
  if(!rejected)throw Error('Outside range');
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
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(name,'Year327');
    name.dispatchEvent(new Event('input',{bubbles:true}));
    await wait(()=>q('#time-save:enabled'));
  },'timePage327');
  if(capture)await capture('save','[data-study=timeEditor] #time-export');
  const files={};
  for(const ext of ['csv','gal'])files[ext]=await exportFormat('Year327.'+ext,wait,'time');
  return {files,columns:a.columns,total:b.total,weight:a.weights};
}
module.exports={timePage};
