// Call in fresh Ceará Clusters → AZP and max-p views, respectively.
async function exerciseZoning22(){
  const root=()=>document.querySelector('[data-study="azp"]');
  const q=s=>root()?.querySelector(s);
  const count=()=>Number(root()?.dataset.count);
  const marked=()=>root()?.querySelectorAll('[data-regions] [data-selected="true"]').length;
  const metric=k=>JSON.parse(q('[data-metric="'+k+'"]')?.title||'null');
  async function wait(check,label){
    for(let i=0;i<850;i++){
      const error=q('[role=alert]');
      if(error)throw Error(label+' · '+error.textContent);
      if(check())return;
      await new Promise(done=>setTimeout(done,20));
    }
    throw Error('azp '+label+' '+root()?.textContent.slice(0,260));
  }
  async function run(preset,expected){
    await wait(()=>q('[data-zone="'+preset+'"]:enabled'),preset);
    q('[data-zone="'+preset+'"]').click();
    await wait(()=>!q('[data-metric]')&&q('button[type=submit]:enabled'),'update '+preset);
    q('button[type=submit]').click();
    await wait(()=>q('[data-metric=withinSS]')&&root().querySelectorAll('[data-regions] [data-slot]').length===184,preset+' result');
    const before=metric('initialSS'),after=metric('withinSS'),ratio=metric('betweenRatio'),sizes=metric('sizes');
    if(Math.abs(after-expected)>.00001 || after>before || metric('components').some(v=>v!==1))
        throw Error('azp '+preset+' objective '+after);
    return {initial:+before.toFixed(6),within:+after.toFixed(6),ratio:+ratio.toFixed(6),sizes};
  }
  await wait(()=>q('button[type=submit]')&&root().querySelectorAll('[data-variable]').length===6,'Ceará variables');

  const greedy=await run('greedy',670.704092);
  const tabu=await run('tabu50',658.326264);
  const schc=await run('schc',549.596509);
  if(Math.abs(schc.initial-588.39149)>.0001)throw Error('SCHC starting partition');
  q('[data-group="0"]').click();
  await wait(()=>count()===95&&marked()===95,'AZP first region');
  return {passed:true,greedy,tabu,schc,selected:count(),painted:marked()};
}

async function exerciseMaxp22(){
  const root=()=>document.querySelector('[data-study="maxp"]');
  const q=s=>root()?.querySelector(s);
  const count=()=>Number(root()?.dataset.count);
  const marked=()=>root()?.querySelectorAll('[data-regions] [data-selected="true"]').length;
  const metric=k=>JSON.parse(q('[data-metric="'+k+'"]')?.title||'null');
  async function wait(check,label){
    for(let i=0;i<850;i++){
      const error=q('[role=alert]');
      if(error)throw Error(label+' · '+error.textContent);
      if(check())return;
      await new Promise(done=>setTimeout(done,20));
    }
    throw Error('maxp '+label+' '+root()?.textContent.slice(0,260));
  }
  async function run(preset,expected){
    await wait(()=>q('[data-zone="'+preset+'"]:enabled'),preset);
    q('[data-zone="'+preset+'"]').click();
    await wait(()=>!q('[data-metric]')&&q('button[type=submit]:enabled'),'update '+preset);
    q('button[type=submit]').click();
    await wait(()=>q('[data-metric=withinSS]')&&root().querySelectorAll('[data-regions] [data-slot]').length===184,preset+' result');
    const before=metric('initialSS'),after=metric('withinSS'),ratio=metric('betweenRatio'),sizes=metric('sizes');
    if(Math.abs(after-expected)>.00001 || after>before || metric('components').some(v=>v!==1))
        throw Error('maxp '+preset+' objective '+after);
    return {initial:+before.toFixed(6),within:+after.toFixed(6),ratio:+ratio.toFixed(6),sizes};
  }
  await wait(()=>q('button[type=submit]')&&root().querySelectorAll('[data-variable]').length===6,'Ceará variables');

  const result=await run('max10',818.511651);
  const totals=metric('lowerSums');
  if(totals.length!==6||totals.some(v=>v<845238))throw Error('Population bound');
  q('[data-group="0"]').click();
  await wait(()=>count()===59&&marked()===59,'max-p first region');
  return {passed:true,result,totals,selected:count(),painted:marked()};
}
module.exports={exerciseZoning22,exerciseMaxp22};
