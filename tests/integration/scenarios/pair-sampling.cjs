// Vol. I §§15.3.2.2 and 15.4.1. Runs inside each isolated renderer.
async function demonstratePairSampling(step){
  const q=s=>document.querySelector('.pairs23 '+s);
  const all=s=>Array.from(document.querySelectorAll('.pairs23 '+s));
  const pause=()=>new Promise(r=>setTimeout(r,18));
  async function wait(check){
    for(let i=0;i<920;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
      if(check())return;
      await pause();
    }
    throw Error(step+' waiting for '+check+' '+q('article')?.textContent.slice(-230));
  }
  async function click(s){
    await wait(()=>q(s)&&!q(s).disabled);
    q(s).click();
    await pause();
  }
  async function set(label,value){
    const el=q('[aria-label="'+label+'"]');
    if(!el)throw Error(label);
    if(el.multiple){
      for(const option of el.options)option.selected=value.includes(option.value);
    }else{
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,String(value));
    }
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await pause();
  }
  async function flag(label,value){
    const input=all('label').find(l=>l.textContent===label)?.querySelector('input');
    if(!input)throw Error(label);
    if(input.checked!==value){input.click();await pause()}
    if(input.checked!==value)throw Error(label+' expected '+value);
  }
  const cutoff=async()=>{
    await flag('Max Distance',true);
    await flag('Half of maximum distance',false);
    await wait(()=>q('[aria-label="Distance cutoff"]'));
    await set('Distance cutoff',150000);
  };
  async function apply(){
    await click('.pair-params [type=submit]');
    await wait(()=>q('[data-pairs]')&&!q('.pair-params [type=submit]').disabled);
    return +q('[data-pairs]').dataset.pairs;
  }
  async function draw(){
    const count=await apply();
    const params=JSON.parse(q('[data-draws80]').dataset.draws80);
    const bins=all('[data-bin]').map(el=>el.dataset);
    return {...params,count,counts:bins.map(b=>+b.count),avg:bins.map(b=>+b.value)};
  }
  async function seed(v){
    await click('.seed80 button');
    await set('Seed',v);
    await click('.seed80 button');
    await wait(()=>!q('.seed80 input'));
  }
  await wait(()=>q('.pair-params .pair-launch'));
  if(step==='sample'){
    await cutoff();
    await set('Number of Bins',15);
    await flag('Random Sample',true);
    if(q('[aria-label="Sample size"]').value!=='1000000')throw Error('Sample Size');
    await flag('Use Specified Seed',false);
    if(q('.seed80'))throw Error('Seed still editable');
    await flag('Use Specified Seed',true);
    const distinct=await draw();
    await set('Draw method','legacy');
    const million=await draw();
    await set('Sample size',10000);
    const small=await draw();
    await seed(31);
    const changed=await draw();
    await seed(123456789);
    const repeat=await draw();
    if(JSON.stringify(small)!==JSON.stringify(repeat))throw Error('Repeating original seed');
    await set('Sample size',1000000);
    const repeated=await draw();
    if(JSON.stringify(million)!==JSON.stringify(repeated))throw Error('Repeat million');
    await click('[data-lisa-trigger]');await click('[data-submenu=View]');
    await flag('Display Statistics',true);
    await click('tbody button');
    await wait(()=>q('[data-bin="0"]').dataset.linked==='260');
    return {distinct,million,small,changed,repeat};
  }
  if(step==='diagonal'){
    await set('Slider limit','diagonal');
    const slider=q('[data-max-distance]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(slider,'1000');
    slider.dispatchEvent(new Event('input',{bubbles:true}));await pause();
    const count=await apply();
    return {count,bound:+q('[data-bound]').dataset.bound};
  }
  const label='Variable Distance';
  if(step==='euclidean'){
    await cutoff();
    await click('[data-candidate][value=TE_IN_16]');
    await set('Span',.5);
  }else await set(label,step);
  const count=await apply();
  await click('[data-lisa-trigger]');await click('[data-submenu="Axis Option"]');
  await flag('Enable User Defined Value Range of Y-Axis',true);
  q('article').dispatchEvent(new MouseEvent('pointerdown',{bubbles:true}));
  const curve=JSON.parse(q('[data-fit]').dataset.fit);
  await click('.pair-details80 summary');
  const get=()=>JSON.parse(q('[data-pair80]').dataset.pair80);
  const witness=[get()];
  for(const k of [76,301,6579]){
    await set('Pair by distance',k);
    witness.push(get());
  }
  await set('Pair by distance',1);
  await click('#link-pair80');
  // The preceding sampling window leaves 260 rows highlighted. Wait for
  // the replacement selection before reading the number of visible pairs.
  await wait(()=>q('[data-highlighted]').closest('[data-study]').dataset.count==='2'
    &&+q('[data-highlighted]').dataset.highlighted>0);
  return {count,curve,witness,top:q('svg g text').textContent,linked:+q('[data-highlighted]').dataset.highlighted,
    ids:all('.pair-details80 tbody th').map(el=>el.textContent)};
}

async function visitPairSampling(h){
  await h.load('ItalyBanks',261);
  await h.open('spatialCorrelogram','Space');
  const sampling=await h.study(demonstratePairSampling,'sample');
  sampling.keys=await h.selected(260);
  await h.capture('draws');
  await h.close();
  await h.open('distanceScatter','Space');
  const multivariate={};
  for(const metric of ['euclidean','cityblock','rootL1']){
    const result=await h.study(demonstratePairSampling,metric);
    result.keys=await h.selected(2);
    multivariate[metric]=result;
    if(metric!=='cityblock')await h.capture(metric==='rootL1'?'legacy':metric);
  }
  const diagonal=await h.study(demonstratePairSampling,'diagonal');
  await h.close();
  return {passed:true,sampling,multivariate,diagonal};
}
module.exports={visitPairSampling};
