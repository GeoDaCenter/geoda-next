async function sparseBreaks({menu,call,toolbar,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  await call('geoda_time_group',{epoch,name:'Sparse',labels:['1990','2000','2010','2020'],fields:['','p_PJOB00','','p_PJOB20']});
  if(capture)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await menu('Map','map-custom-new');
  const ui=await drive('study',async()=>{
    const q=s=>document.querySelector('.category-editor '+s);
    const wait=async f=>{
      for(let i=0;i<310;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent+' '+q('#category-break-0')?.value);
    };
    const set=(s,value)=>{
      const el=q(s);Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,String(value));
      el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    };
    const cuts=()=>[0,1,2,3].map(i=>+q('#category-break-'+i)?.value);
    const check=values=>wait(()=>q('#category-apply:enabled')&&values.every((v,i)=>Math.abs(v-cuts()[i])<=.00051));
    await wait(()=>q('#category-initial'));
    if(!q('#category-initial option[value=p_PJOB00]')?.textContent.includes('Sparse (2000)'))throw Error('Missing group');
    set('#category-initial','p_PJOB00');
    await wait(()=>q('#category-initial-time'));
    if(!q('#category-initial-time').options[0].disabled)throw Error('Enabled missing period');
    set('#category-initial-time',3);
    await wait(()=>q('#category-initial').value==='p_PJOB20');
    q('.cat-prompt .main-action').click();
    await wait(()=>q('.cat-prompt input')?.value.includes('p_PJOB20'));
    q('.cat-prompt .main-action').click();
    await wait(()=>q('#category-apply:enabled'));
    set('#category-k',6);
    await wait(()=>q('#category-break-4')&&q('#category-apply:enabled'));
    set('#category-source','geoequal');
    await check([23.195,33.262,43.330,53.398]);
    const time=q('#category-period');
    if([...time.options].map(o=>Number(o.disabled)).join()!=='1,0,1,0')throw Error('Period choices');
    q('#category-all-periods').click();
    const range=[7.272727273,83.62720403];
    const expected=Array.from({length:5},(_,i)=>range[0]+(i+1)*(range[1]-range[0])/6);
    await wait(()=>q('#category-apply:enabled')&&expected.every((v,i)=>Math.abs(+q('#category-break-'+i).title-v)<1e-8));
    return {counts:JSON.parse(q('.cat-bars').dataset.counts),expected,label:time.options[2].textContent};
  },'sparseBreaks404');
  if(!ui.label.includes(capture?'占位符':'placeholder'))throw Error(ui.label);
  if(capture)await capture('ranges','[data-study=categories] #category-all-periods');
  const run=opts=>call('geoda_custom_breaks',{epoch,action:'preview',title:'Shared range',field:'p_PJOB00',period:3,k:6,source:'geoequal',allPeriods:true,...opts});
  for(const opts of [{period:2},{source:'geoquantile'},{field:'pepov_10',period:undefined}]){
    if(await run(opts).then(()=>true,()=>false))throw Error('Invalid period range');
  }
  const v=await run({action:'create'});
  if(!v.created||v.period!==3||v.field!=='p_PJOB20'||v.availablePeriods.join()!=='1,3'||
    v.definition.breaks.some((b,i)=>Math.abs(ui.expected[i]-b)>1e-8)||v.legend.map(c=>c.count).join()!==ui.counts.join()||
    (await call('geoda_workspace_state',{})).time.index!==0)throw Error(JSON.stringify(v));
  return {counts:ui.counts,range:v.periodRange,periods:v.availablePeriods};
}
module.exports={sparseBreaks};
