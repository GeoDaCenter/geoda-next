const {exerciseMoranScatterPlot}=require('../moran-scatter-plot-ui.cjs');

// Executed in isolated study windows. Never access a regular browser profile.
async function exerciseSeedPreferences(step){
  const pause=()=>new Promise(r=>setTimeout(r,20));
  const q=s=>document.querySelector(s);
  const stats=()=>JSON.parse(q('[data-study]')?.dataset.numbers||'null');
  async function wait(fn){
    for(let i=0;i<700;i++){
      if(fn())return;
      await pause();
    }
    throw Error('Preferences '+step+': '+fn+' '+q('[data-study]')?.innerText.slice(-400));
  }
  async function click(s){
    await wait(()=>q(s)?.matches(':enabled'));
    q(s).click();await pause();
  }
  async function set(s,v){
    await wait(()=>q(s)?.matches(':enabled'));
    const el=q(s);
    if(el.tagName==='SELECT'){
      el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}));
    }else{
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,String(v));
      el.dispatchEvent(new Event('input',{bubbles:true}));
    }
    await pause();
    if(q(s).value!==String(v))throw Error(s+' did not accept '+v);
  }
  if(step==='pairs'){
    await wait(()=>document.querySelectorAll('input[name=sampling]').length===2);
    document.querySelectorAll('input[name=sampling]')[1].click();
    await wait(()=>q('.seed80 span'));
    return q('.seed80 span').textContent;
  }
  if(step==='local'){
    await set('#lisa26-variable','INCPERCAP');
    await set('#lisa26-weights','');
    await click('#lisa26-next');
    await set('#lisa26-permutations','999');
    if(!q('#lisa26-show-significance').checked)await click('#lisa26-show-significance');
    await click('#lisa26-run');
    await wait(()=>stats()?.permutations===999);
    await click('#lisa26-random');
    await wait(()=>q('#lisa26-seed'));
    const {counts,cuts,seed,ranges,fields}=stats();
    const map=type=>Array.from(document.querySelectorAll('[data-lisa-map='+type+'] path[data-slot]'),
      el=>[+el.dataset.slot,+el.dataset.category]).sort((a,b)=>a[0]-b[0]);
    return {counts,cuts,seed,ranges,fields,cluster:map('cluster'),shown:[+q('#lisa26-seed').value,+q('#lisa26-ranges').value]};
  }
  if(step==='custom'||step==='free'){
    await set('#moran23-variable','INCPERCAP');
    await set('#moran23-weights','@rook');
    await click('#moran23-run');
    await wait(()=>stats()?.n===77&&q('[data-moran-i]'));
    await click('#moran23-random');
    await wait(()=>q('#mor-seed'));
    if(step==='free')return q('#mor-seed').disabled;
    if(q('#mor-seed').disabled||q('#mor-seed').value!=='12345')throw Error('Global seed not propagated.');
    await set('#moran23-permutations','199');
    await click('#moran23-permute');
    await wait(()=>stats()?.random?.permutations===199&&q('[data-moran-p]'));
    const {i,n,name,fields,random}=stats();
    await set('#mor-seed',123);
    return {i,n,name,fields,random};
  }
  await wait(()=>q('[data-study=preferences]'));
  if(q('[data-study=preferences]').dataset.probe!=='true'||(location.protocol!=='file:'&&!['localhost','127.0.0.1'].includes(location.hostname)))
    throw Error('Use the isolated lesson profile.');
  const key='geoda-next.randomization.v1';
  const controls=()=>[q('#pref-fixed').checked,+q('#pref-seed').value,q('#pref-manual').checked,+q('#pref-ranges').value];
  const before=controls();
  if(step==='first'){
    const checkActions=()=>{
      const bounds=q('.pref128').getBoundingClientRect();
      const buttons=document.querySelectorAll('.pref128 footer button');
      if(buttons.length!==4)throw Error('Expected four Preferences actions.');
      for(const button of buttons){
        const r=button.getBoundingClientRect();
        if(!r.width||!r.height||r.top<Math.max(0,bounds.top)||r.bottom>Math.min(innerHeight,bounds.bottom)||
          r.left<Math.max(0,bounds.left)||r.right>Math.min(innerWidth,bounds.right))
          throw Error('Preferences action out of view: '+button.textContent);
      }
    };
    for(const tab of ['System','Data']){
      await click('#pref-tab-'+tab);
      checkActions();
      const panel=q('#pref-panel');
      panel.scrollTop=panel.scrollHeight;
      if(panel.scrollHeight>panel.clientHeight&&!panel.scrollTop)throw Error(tab+' settings cannot scroll.');
      checkActions();
      panel.scrollTop=0;
    }
    await click('#pref-tab-System');
    if(localStorage.getItem(key)!==null)throw Error('A fresh profile is required.');
    await set('#pref-seed',4294967296);await click('#pref-apply');
    checkActions();
    const seed=q('.pref128 [role=alert]')?.textContent;
    await set('#pref-seed',12345);await click('#pref-manual');
    await set('#pref-ranges',0);await click('#pref-apply');
    const ranges=q('.pref128 [role=alert]')?.textContent;
    if(!seed||!ranges||localStorage.getItem(key)!==null)throw Error('Rejected preferences were written.');
    await set('#pref-ranges',2);await click('#pref-apply');
    await wait(()=>q('.pref128 [role=status]'));
    checkActions();
    return {before,after:controls(),rejected:[seed,ranges],stored:JSON.parse(localStorage.getItem(key))};
  }
  if(step==='disable')await click('#pref-fixed');
  else await click('#pref-defaults');
  await click('#pref-apply');
  await wait(()=>q('.pref128 [role=status]'));
  return {before,after:controls(),disabled:q('#pref-seed').disabled,cleared:localStorage.getItem(key)===null};
}

async function visitSeedPreferences(h){
  const out={passed:true};
  await h.load('ChicagoCCA',77);
  async function run(kind,step,capture){
    await h.open(kind,kind==='preferences'?'File':'Space');
    try{
      const result=await h.study(exerciseSeedPreferences,step);
      if(step==='local')result.significance=await h.linked('significance',async()=>{
        for(let i=0;i<400;i++){
          const paths=document.querySelectorAll('[data-linked-lisa] [data-lisa-map=significance] path[data-slot]');
          if(paths.length===77)return Array.from(paths,el=>[+el.dataset.slot,+el.dataset.category]).sort((a,b)=>a[0]-b[0]);
          await new Promise(done=>setTimeout(done,20));
        }
        throw Error('Missing Chicago significance map');
      });
      if(capture)await h.capture(capture);
      return result;
    }finally{await h.close()}
  }
  out.custom=await run('preferences','first','preferences');
  try{
    out.rook=await run('moran','custom');
    out.repeat=await run('moran','custom');
    out.local=await run('lisa26','local','local-seed');
    out.pairs=await run('distanceScatter','pairs');
    out.disable=await run('preferences','disable');
    out.free=await run('moran','free');
  }finally{
    out.restore=await run('preferences','restore');
  }
  await h.open('moran','Space');
  out.queen=await h.study(exerciseMoranScatterPlot,'distribution');
  await h.capture('default-seed');
  await h.study(exerciseMoranScatterPlot,'quadrant');
  out.high=await h.selected(19);
  await h.close();
  return out;
}
module.exports={visitSeedPreferences};
