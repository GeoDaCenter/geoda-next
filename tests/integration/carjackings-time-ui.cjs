const {exerciseTimeEditor,exerciseTimePlayer}=require('./time-groups.cjs');
const {setTimeMap}=require('./spatial-regimes-ui.cjs');

async function readTimeline(){
  const node=()=>document.querySelector('[data-study=timePlayer]');
  const q=s=>node()?.querySelector(s);
  const input=label=>Array.from(node().querySelectorAll('label')).find(v=>v.textContent.trim()===label)?.querySelector('input');
  const period=()=>+q('[aria-label="Current time"]').value;
  async function wait(test){
    for(let i=0;i<420;i++){
      if(test())return;
      await new Promise(r=>setTimeout(r,22));
    }
    throw Error('Reverse time '+test+' '+node()?.innerText);
  }
  if(!input('Loop').checked||input('Reverse').checked||period()!==2)throw Error('Playback defaults');
  input('Loop').click();
  input('Reverse').click();
  const speed=q('label input[type=range]');
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(speed,'67');
  speed.dispatchEvent(new Event('input',{bubbles:true}));
  await wait(()=>q('.t20-playback').dataset.delay==='480');
  const reverse=[2];
  q('[aria-label="Play"]').click();
  await wait(()=>q('[aria-label="Pause"]'));
  await wait(()=>{
    if(period()!==reverse.at(-1))reverse.push(period());
    return q('[aria-label="Play"]')&&period()===0;
  });
  if(reverse.join()!=='2,1,0')throw Error('Reverse playback missed a period '+reverse);
  return reverse;
}

async function timeInterval(){
  const q=s=>document.querySelector('.category-editor '+s);
  const ready=()=>q('#category-apply:enabled');
  const bars=()=>JSON.parse(q('.cat-bars')?.dataset.counts||'[]');
  const cuts=()=>Array.from(document.querySelectorAll('.category-editor input[id^=category-break-]'),el=>+el.value);
  const tick=()=>new Promise(r=>setTimeout(r,24));
  async function wait(test){
    for(let i=0;i<600;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
      if(test())return;
      await tick();
    }
    throw Error('Category interval '+test+' '+q('header')?.innerText+' '+q('[data-category="5"]')?.outerHTML.slice(0,220));
  }
  async function set(id,value){
    const el=q('#category-'+id);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await tick();
  }
  await wait(()=>ready()&&q('#category-variable').value==='p_CAR00');
  await set('title','car_map');
  await set('scheme','sequential');
  await set('k','6');
  await wait(()=>ready()&&cuts().length===5);
  await set('source','geoequal');
  await wait(()=>ready()&&q('#category-all-periods'));
  const max=()=>+q('#category-limit-1').value;
  const first=max();
  q('#category-all-periods').click();
  await wait(()=>ready()&&max()>65);
  const pooled=max();
  if(Math.abs(first-46.75467547)>1e-6||Math.abs(pooled-65.81103222)>1e-6)throw Error('Range '+first+' '+pooled);
  await set('limit-1','0');
  for(let i=0;i<120&&!q('[role=alert]');i++)await tick();
  const invalid=q('[role=alert]')?.textContent;
  if(!invalid?.includes('minimum below the maximum')||ready())throw Error('Accepted a reversed range');
  await set('limit-1','66');
  for(let i=0;i<120&&q('[role=alert]');i++)await tick();
  await wait(()=>ready()&&cuts().join()==='11,22,33,44,55'&&bars().join()==='444,101,20,4,1,0');
  const limits=[+q('#category-limit-0').value,max()];
  ready().click();
  await wait(()=>ready()&&q('#category-profile')?.value==='car_map'&&q('[role=status]').textContent.startsWith('Applied'));
  q('[data-category="4"]').click();
  await wait(()=>ready()&&q('header span')?.textContent.endsWith('4 selected')&&!q('[data-category="5"]').disabled);
  q('[data-category="5"]').dispatchEvent(new MouseEvent('click',{shiftKey:true,bubbles:true}));
  await wait(()=>q('header span')?.textContent.endsWith('5 selected'));
  return {first,pooled,limits,invalid};
}

async function selectPeriod(method,index){
  const legend=()=>document.querySelector('.gda-legend');
  const field='p_CAR'+['00','10','20'][index];
  const entries=()=>Array.from(legend()?.querySelectorAll('[data-legend-item]')||[]);
  for(let i=0;i<600;i++){
    if(legend()?.dataset.mapField===field&&legend()?.dataset.method===method&&entries().length===6){
      const counts=entries().map(el=>+el.dataset.count);
      const selected=entries().map(el=>+el.dataset.selected);
      if(counts.reduce((a,b)=>a+b)===570 && (method==='geoquantile'||selected.reduce((a,b)=>a+b)===5)){
        return {field,counts,breaks:JSON.parse(legend().dataset.breaks),selected};
      }
    }
    await new Promise(r=>setTimeout(r,24));
  }
  throw Error('Map not updated '+field+' '+method+' '+legend()?.outerHTML.slice(0,230));
}

async function visitCarjackingsTimeline(h){
  await h.load('Oaxaca',570);
  await h.open('timeEditor','Time');
  const groups=await h.study(exerciseTimeEditor,['p_CAR']);
  await h.close();
  await h.toolbar(setTimeMap,'p_CAR00');
  await h.open('timePlayer','Time');
  const quantile=[],fixed=[];
  for(const i of [0,1,2]){
    await h.study(exerciseTimePlayer,i);
    quantile.push(await h.toolbar(selectPeriod,'geoquantile',i));
  }
  const reverse=await h.study(readTimeline);
  await h.toolbar(selectPeriod,'geoquantile',0);
  await h.close();
  await h.open('map-custom-new','Map');
  await h.study(require('./category-prompt.cjs'));
  const range=await h.study(timeInterval);
  const keys=await h.selected(5);
  await h.capture('car-map-breaks');
  await h.close();
  await h.open('timePlayer','Time');
  for(const i of [0,1,2]){
    await h.study(exerciseTimePlayer,i);
    const state=await h.toolbar(selectPeriod,'custom:car_map',i);
    if(state.breaks.join()!=='11,22,33,44,55'||state.counts.slice(3).reduce((a,b)=>a+b)!==[5,48,84][i]||
      (await h.selected(5)).join()!==keys.join())throw Error('Changed car ownership breaks or IDs');
    fixed.push(state);
  }
  await h.capture('car-map-player','toolbar');
  await h.close();
  return {groups,quantile,reverse,range,keys,fixed};
}
module.exports={visitCarjackingsTimeline};
