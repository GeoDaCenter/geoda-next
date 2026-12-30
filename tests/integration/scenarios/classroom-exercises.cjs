async function driveClassroomExercises(step,arg){
  const q=s=>document.querySelector(s);
  const all=s=>[...document.querySelectorAll(s)];
  const tick=()=>new Promise(r=>setTimeout(r,23));
  async function wait(test){
    for(let i=0;i<850;i++){
      const err=q('#connect-source [role=alert]')?.innerText;
      if(err)throw Error(step+' '+err);
      if(test())return;
      await tick();
    }
    throw Error(step+' '+test+' '+(q('#connect-source')||document.body).innerText.slice(-360));
  }
  async function click(s){
    await wait(()=>q(s)&&!q(s).disabled);
    q(s).scrollIntoView({block:'nearest'});q(s).click();await tick();
  }
  async function set(s,v){
    await wait(()=>q(s));
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,String(v));
    el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
    await tick();
    if(q(s).value!==String(v))throw Error(s+' '+v);
  }
  const box=()=>q('tbody[data-epoch]');
  if(step==='epoch'){
    await wait(()=>box()?.dataset.epoch&&box().closest('table').ariaBusy==='false');
    return box().dataset.epoch;
  }
  if(step==='pick'){
    await wait(()=>box()?.dataset.epoch&&box().dataset.epoch!==arg&&box().rows[0]?.dataset.key&&box().closest('table').ariaBusy==='false');
    const key=box().rows[0].dataset.key;
    box().rows[0].click();
    return key;
  }
  if(step==='open'){
    await click('[data-source=Textbook]');
    await wait(()=>q('.lessons74 select'));
    const chapters=Array.from(q('.lessons74 select').options,o=>o.value).filter(Boolean);
    const count=all('[data-key74]').length;
    await set('.lessons74 input','__no_such_lesson__');
    if(q('[data-lesson74]'))throw Error('Stale lesson');
    await set('.lessons74 input','');
    await set('.lessons74 select',arg[0]);
    await set('.lessons74 input',arg[1]);
    await wait(()=>q('[data-lesson74]')?.dataset.lesson74===arg[0]);
    const title=q('[data-lesson74] strong').innerText;
    const action=q('[data-lesson74] .route74').textContent;
    await click('[data-lesson74] summary');
    const answer=q('[data-lesson74] details[open] p')?.textContent;
    const button=q('.files74 button').getBoundingClientRect(),panel=q('[data-lesson74]').getBoundingClientRect();
    const visible=button.top>=panel.top&&button.bottom<=panel.bottom;
    if(!visible)throw Error('Open button out of view '+title);
    return {visible,chapters:chapters.length,count:count>=100,unique:new Set(chapters).size,title,action,answer};
  }
  if(step==='database'){
    await click('[data-practice74="Chicago45.gpkg"]');
    await wait(()=>q('#database45-layer')?.options.length===3);
    const names=Array.from(q('#database45-layer').options,o=>o.value);
    if(names.pop()!=='attributes')throw Error('Missing attribute table');
    await set('#database45-layer',names[1]);
    await wait(()=>q('#database45-info')?.dataset.size==='44');
    return {names,crs:q('#database45-info').dataset.crs,rows:+q('#database45-info').dataset.size};
  }
  if(step==='cancel'){
    if(window.geo?.action){q('#connect-source [aria-label=Close]').click();return}
    await click('#connect-source [aria-label=Close]');
    return;
  }
  if(step==='file'){
    if(window.geo?.action){q('[data-practice74="Chicago72.gdan"]').click();return}
    await click('[data-practice74="Chicago72.gdan"]');
    await wait(()=>!q('#connect-source')&&q('#layer-active')?.title.includes('77 observations'));
    return;
  }
  if(step==='sample'){
    if(window.geo?.action){q('[data-sample74="ItalyBanks"]').click();return}
    await click('[data-sample74="ItalyBanks"]');
    await wait(()=>!q('#connect-source')&&q('#layer-active')?.title.includes('261 observations'));
  }
}
async function visitClassroomExercises(h){
  await h.load('Guerry',85);
  const run=(step,arg)=>h.connect(driveClassroomExercises,step,arg??null);
  const db=await run('open',['1/2','Chicago45.gpkg']);
  const layers=await run('database');
  await run('cancel');
  const project=await run('open',['1/13','Chicago72.gdan']);
  await h.capture('exercise','connect');
  const load=async key=>{
    const before=await h.table(driveClassroomExercises,'epoch',null);
    await run(key);
    await h.imported?.(key==='file'?77:261);
    const first=await h.table(driveClassroomExercises,'pick',before);
    return {first,keys:await h.selected(1)};
  };
  const chicago=await load('file');
  const lesson=await run('open',['2/3','TE_OUT_13']);
  await h.capture('volumes','connect');
  const banks=await load('sample');
  return {passed:true,db,layers,project,chicago,lesson,banks};
}
module.exports={visitClassroomExercises};
