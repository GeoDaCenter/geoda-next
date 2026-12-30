async function distanceSlider({call,toolbar,menu,drive,capture,save,reopen}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const wait=async(f,label)=>{
    for(let i=0;i<700;i++){const a=await f();if(a)return a;await new Promise(r=>setTimeout(r,25))}
    throw Error(label||String(f));
  };
  const {view:c}=await call('geoda_view_open',{epoch,kind:'spatialCorrelogram',fields:['peduc_20'],distancePosition:250,statistics:true});
  const stats=c.summary;
  if(stats.distanceSlider?.estimatedPairs!==40968||stats.count!==77711||stats.bound.toFixed(5)!=='1.11759'||
     stats.bins[0].count!==1422||stats.bins[8].count!==11199||stats.range.estimate.toFixed(3)!=='0.549')
    throw Error(JSON.stringify(stats).slice(0,1100));
  if(capture)await capture('bins','.pairs23 [data-range]');
  let bad=false;
  try{await call('geoda_view_update',{epoch,id:c.id,distancePosition:500,cutoff:1})}catch{bad=true}
  if(!bad)throw Error('Accepted two cutoffs');
  await call('geoda_view_close',{epoch,id:c.id});
  const kind='distanceScatter';
  const {view:d}=await call('geoda_view_open',{epoch,kind,fields:['ppov_20'],distancePosition:250,diagonal:true});
  const check=v=>{
    if(v.summary.count!==37151||v.summary.bound.toFixed(6)!=='0.700136'||!v.options.diagonal||
      v.summary.distanceSlider?.position!==250||v.summary.distanceSlider.estimatedPairs!==40968)
      throw Error(JSON.stringify([v.options,v.summary.distanceSlider,v.summary.bound,v.summary.count]));
  };
  check(d);
  const {view:half}=await call('geoda_view_update',{epoch,id:d.id,distancePosition:500,diagonal:false});
  if(half.summary.count!==148104||half.summary.distanceSlider.estimatedPairs!==81367)throw Error('Midpoint');
  const help=await drive('study',async()=>{
    const q=s=>document.querySelector('.pairs23 '+s);
    const wait=async f=>{for(let i=0;i<500;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    await wait(()=>q('[data-parameters]'));
    q('[data-parameters]').click();
    await wait(()=>q('[data-estimated="81367"]'));
    const pos=q('[data-max-distance]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(pos,'250');
    pos.dispatchEvent(new Event('input',{bubbles:true}));
    await wait(()=>q('[data-estimated="40968"]'));
    const limit=q('[aria-label="Slider limit"]');
    limit.value='diagonal';limit.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>Number(q('[aria-label="Distance cutoff"]').value).toFixed(6)==='0.700136');
    q('[data-distance-help] summary').click();
    const text=q('[data-distance-help]').textContent;
    q('.pair-launch button').click();
    await wait(()=>q('[data-pairs="37151"]'));
    return text;
  },'distanceSlider464');
  if(!help.includes('250 / 1000')||!help.includes(menu?'实际距离':'actual distances'))throw Error(help);
  await wait(async()=>(await state()).windows.some(w=>w.id===d.id&&w.ready&&w.summary.count===37151));
  if(capture)await capture('scatter','.pairs23 [data-pairs]');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  check(await wait(async()=>(await state()).windows.find(w=>w.kind===kind&&w.ready&&w.summary.distanceSlider)));
  return {estimate:stats.distanceSlider.estimatedPairs,observed:[stats.count,d.summary.count],restored:d.summary.bound};
}
module.exports={distanceSlider};
