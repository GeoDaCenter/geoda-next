async function inspectSignificanceSensitivity(step,arg){
  const root=()=>document.querySelector('[data-study=lisa26]');
  const q=s=>root()?.querySelector(s);
  const all=s=>[...root()?.querySelectorAll(s)||[]];
  const pause=()=>new Promise(r=>setTimeout(r,25));
  async function wait(test){
    for(let i=0;i<2600;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').innerText);
      if(test())return;
      await pause();
    }
    throw Error(step+' '+test+' '+root()?.innerText.slice(-290));
  }
  const click=async s=>{await wait(()=>q(s)?.matches(':enabled'));q(s).click();await pause()};
  async function set(s,v){
    await wait(()=>q(s)?.matches(':enabled'));
    q(s).value=String(v);
    q(s).dispatchEvent(new Event('change',{bubbles:true}));await pause();
    if(q(s)?.value!==String(v))throw Error('Cannot set '+s);
  }
  function table(){
    return all('[data-level]').map(tr=>{
      const columns=Array.from(tr.querySelectorAll('[data-select]'),b=>+b.dataset.count);
      const left=+tr.querySelector('[data-left]').dataset.left;
      const right=+(tr.querySelector('[data-right]')?.dataset.right||0);
      return [tr.dataset.level,left,right,...columns,tr.querySelector('th button').disabled];
    });
  }
  if(step==='infer'){
    await set('#lisa26-variable','p_PHA10');
    if(q('#lisa26-next'))await click('#lisa26-next');
    await set('#lisa26-permutations',arg);
    if(q('#lisa26-show-significance')&&!q('#lisa26-show-significance').checked)await click('#lisa26-show-significance');
    await click('#lisa26-run');
    await click('#sensitivity58');
    await wait(()=>q('[data-level=fdr]'));
    return table();
  }
  if(step==='close'){
    await click('#end58');return true;
  }
  if(step==='compare'){
    await click('#compare46');
    await set('#lisa46-other','medianLocal');
    await click('#lisa46-go');
    await wait(()=>q('#lisa46-cross:enabled')&&q('[data-right]'));
    return table();
  }
  if(step==='apply'){
    await click('[data-filter=fdr]');
    await wait(()=>q('[data-level=fdr]')?.ariaCurrent==='true');
    return all('[data-lisa-map=cluster]').map(el=>Array.from(el.querySelectorAll('[data-lisa-cluster]'),b=>+b.dataset.n));
  }
  const [level,action,n]=arg;
  const key=['neighbors','both'].includes(action)?'add':'select';
  const s='[data-level="'+level+'"] [data-'+key+'="'+action+'"]';
  await click(s);
  await wait(()=>+root()?.dataset.count===n);
  return all('[data-lisa-map=cluster]').map(el=>Array.from(el.querySelectorAll('[data-marked=true]'),p=>+p.dataset.slot));
}
async function visitSignificanceSensitivity(h){
  await h.load('Oaxaca',570);
  await h.open('lisa26','Space');
  const ui=(step,arg=null)=>h.study(inspectSignificanceSensitivity,step,arg);
  const limited=await ui('infer',999);
  await h.capture('minimum');
  await ui('close');
  const full=await ui('infer',99999);
  const compare=await ui('compare');
  const linked={};
  for(const [level,action,n] of [
    ['0.05','first',33],['0.05','second',15],['0.05','common',84],
    ['fdr','common',3],['fdr','core',17],['fdr','neighbors',84],['fdr','both',101]
  ]){
    const slots=await ui('mark',[level,action,n]);
    slots.push(await h.linked('paired',require('../linked-marks.cjs'),'cluster',slots[0]));
    linked[level+'-'+action]={slots,ids:await h.selected(n)};
    if(n===3)await h.capture('sensitivity');
  }
  const applied=await ui('apply');
  applied.push(await h.linked('paired',async()=>{
    const legend='[data-linked-lisa] [data-lisa-cluster]';
    for(let i=0;i<400;i++){
      const counts=Array.from(document.querySelectorAll(legend),b=>+b.dataset.n);
      if(counts.length&&counts[0]===567)return counts;
      await new Promise(done=>setTimeout(done,20));
    }
    throw Error('No paired FDR legend');
  }));
  await ui('close');
  const retained=await h.selected(101);
  await h.capture('extent');
  return {passed:true,limited,full,compare,linked,applied,retained};
}
module.exports={visitSignificanceSensitivity};
