async function categoryTime({menu,call,toolbar,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const labels=['2000','2010','2020'];
  for(const name of ['p_P614NS','p_PJOB','p_PHA','p_CAR'])
    await call('geoda_time_group',{epoch,name,fields:labels.map(v=>name+v.slice(-2)),labels});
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
    set('#category-initial','p_PJOB00');await wait(()=>q('#category-initial-time'));
    set('#category-initial-time',1);await wait(()=>q('#category-initial').value==='p_PJOB10');
    q('.cat-prompt .main-action').click();
    await wait(()=>q('.cat-prompt input')?.value.includes('p_PJOB10'));
    q('.cat-prompt .main-action').click();
    await check([33.980,39.308,43.356,49.053]);
    if(q('#category-source').value!=='geoquantile'||q('#category-k').value!=='5'||q('#category-scheme').value!=='sequential')throw Error('Defaults');
    set('#category-period',0);await check([35.599,41.065,44.826]);
    set('#category-source','geoequal');await wait(()=>q('#category-apply:enabled'));
    set('#category-period',1);await check([19.383,32.771,46.159,59.548]);
    if(q('#category-break-1').value!=='32.771'||q('.cat-legend').textContent.includes('32.771314'))throw Error('Unformatted labels');
    q('#category-break-1').focus();await wait(()=>q('#category-break-1').value.startsWith('32.771314'));
    q('#category-break-1').blur();
    const before=[0,1,2,3].map(i=>+q('#category-break-'+i).title);before[0]=21;set('#category-break-0',21);
    await wait(()=>q('#category-source').value==='manual');
    set('#category-period',2);await check(before);
    if(q('#category-variable').value!=='p_PJOB20')throw Error('Stale group');
    return {breaks:before,counts:JSON.parse(q('.cat-bars').dataset.counts),label:q('#category-period').parentNode.firstChild.textContent};
  },'categoryTime237');
  if(capture)await capture('category-period','[data-study=categories] #category-period');
  if(ui.label!==(capture?'时间':'Time'))throw Error(ui.label);
  const run=opts=>call('geoda_custom_breaks',{epoch,field:'p_PJOB00',title:'PJOB reference',action:'preview',...opts});
  const q=await run({period:1,source:'geoquantile'});
  if(q.definition.breaks.map(v=>v.toFixed(3)).join()!=='33.980,39.308,43.356,49.053')throw Error(JSON.stringify(q));
  for(const opts of [{period:3,source:'geoequal'},{source:'geoequal',breaks:ui.breaks},{}]){
    let reject=false;try{await run(opts)}catch{reject=true}if(!reject)throw Error('Invalid spec');
  }
  const v=await run({action:'create',period:2,breaks:ui.breaks,colors:q.definition.colors});
  const s=await call('geoda_workspace_state',{});
  if(!v.created||v.field!=='p_PJOB20'||v.period!==2||s.time.index!==0||!s.mapStyles.includes(v.style)||
    v.legend.map(c=>c.count).join()!==ui.counts.join())throw Error(JSON.stringify([v,ui]));
  return {ui,quantiles:q.definition.breaks};
}
module.exports={categoryTime};
