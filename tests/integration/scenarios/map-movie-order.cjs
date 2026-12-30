// Map → Map Movie. Observe the controller, the active selection and
// both pages of the table, not just the animation label.
async function driveMapMovie(phase){
  const q=s=>document.querySelector('.stat-view '+s);
  const all=s=>Array.from(document.querySelectorAll('.stat-view '+s));
  const time=n=>new Promise(r=>setTimeout(r,n));
  async function wait(test){
    for(let i=0;i<600;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').innerText);
      if(test())return;
      await time(20);
    }
    throw Error(phase+' '+test+' '+q('.movie-tools')?.innerText);
  }
  await wait(()=>q('#movie-frame'));
  const input=(selector,value)=>{
    const el=q(selector);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,String(value));
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
  };
  const click=id=>q('#movie-'+id).click();
  const rank=k=>input('#movie-frame',k);
  const linked=()=>q('output')?.dataset.linked==='true';
  const count=()=>+document.querySelector('.animation').dataset.count;
  const playing=()=>q('#movie-play')?.getAttribute('aria-pressed')==='true';
  async function frame(k,key){
    await wait(()=>linked()&&+q('output').dataset.frame===k&&q('output').dataset.key===key);
    const out=q('output').dataset;
    if(q('svg'))throw Error('Animation should control the existing views');
    return {rank:+out.frame,key:out.key,record:+out.record,value:out.value?+out.value:null,
      slots:JSON.parse(document.querySelector('.animation').dataset.slots),fields:all('[data-stat-field]').map(s=>s.value),
      labels:all('.movie-range span').map(s=>s.textContent),order:q('input[type=radio]:checked').value,
      cumulative:q('#movie-cumulative').checked,loop:q('#movie-loop').checked,
      reverse:q('#movie-reverse').checked,speed:+q('#movie-speed').value,playing:playing()};
  }
  if(phase==='cut'){
    input('[data-stat-field="0"]','sanitation');
    await wait(()=>q('#movie-frame').max==='184');
    rank(21);
    const r=await frame(21,'2301208');
    if(!q('output').innerText.endsWith('0.536'))throw Error('Figure 5.11');
    return r;
  }
  if(phase==='desc'){
    q('input[value=desc]').click();
    return frame(21,'2311405');
  }
  if(phase==='field'){
    click('cumulative');
    await wait(()=>linked()&&count()===1);
    input('[data-stat-field="0"]','housing');
    return frame(21,'2313005');
  }
  if(phase==='manual'){
    input('[data-stat-field="0"]','sanitation');
    await frame(21,'2311405');
    q('input[value=asc]').click();
    await frame(21,'2301208');
    click('loop');
    click('reset');
    const clear=await frame(0,'');
    click('back');
    const last=await frame(184,'2304350');
    click('next');
    const wrap=await frame(0,'');
    click('next');
    const first=await frame(1,'2311959');
    click('back');
    return {clear,last,wrap,first,back:await frame(0,'')};
  }
  if(phase==='auto'){
    input('#movie-speed',5);
    rank(182);
    await wait(()=>linked()&&q('output').dataset.frame==='182');
    click('play');
    await wait(()=>!playing()&&q('output').dataset.frame==='184');
    const end=await frame(184,'2304350');
    click('reverse');
    rank(3);
    await wait(()=>linked()&&q('output').dataset.frame==='3');
    click('play');
    await wait(()=>!playing()&&q('output').dataset.frame==='1');
    return {end,begin:await frame(1,'2311959')};
  }
  if(phase==='loop'){
    input('#movie-speed',2);
    click('loop');
    rank(2);
    await frame(2,'2301000');
    click('play');
    await wait(()=>linked()&&playing()&&q('output').dataset.frame==='184');
    click('play');
    await wait(()=>!playing());
    const looped=await frame(184,'2304350');
    await time(620);
    const paused=await frame(184,'2304350');
    click('play');
    await wait(()=>linked()&&playing()&&q('output').dataset.frame==='183');
    click('play');
    await wait(()=>!playing());
    return {looped,paused,resumed:await frame(183,'2302503')};
  }
  if(phase==='drag'){
    click('cumulative');
    await wait(()=>linked()&&count()===183);
    for(const k of [12,14,17,24,21])rank(k);
    return frame(21,'2301208');
  }
  throw Error(phase);
}

async function readMovieTable(keys){
  const q=s=>document.querySelector(s),body=()=>q('tbody[data-epoch]');
  async function page(start){
    for(let i=0;i<600;i++){
      if(+body()?.dataset.start===start&&body().closest('table').ariaBusy==='false'){
        const rows=Array.from(body().rows,row=>[row.dataset.key,row.ariaSelected==='true']);
        if(rows.every(([key,on])=>keys.includes(key)===on))return rows;
      }
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Table flags from row '+start);
  }
  const a=await page(0);
  q('#next-page').click();
  const b=await page(a.length);
  q('[aria-label="First page"]').click();
  await page(0);
  return a.concat(b);
}

async function visitMapMovieOrder(h){
  await h.load('Ceara',184);
  await h.open('movie','Map');
  const r={passed:true};
  for(const phase of ['cut','desc','field','manual','auto','loop','drag']){
    const result=await h.study(driveMapMovie,phase);
    const latest=result.back||result.begin||result.resumed||result;
    if(phase==='cut'){
      // The initial acu_mic_4q column is absent for five selected rows.
      r.initialKeys=await h.selected(21,[16,0,0,0,0,0,0,0]);
      await require('./thematic-maps.cjs').setupMapAxes(h);
    }
    const keys=await h.selected(latest.slots.length);
    r[phase]={result,keys};
    if(phase==='cut'||phase==='desc'){
      r[phase].rows=await h.table(readMovieTable,keys);
      await h.capture('movie'+phase);
    }
  }
  await h.close();
  return r;
}
module.exports={visitMapMovieOrder};
