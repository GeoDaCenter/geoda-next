// §§6.2–6.4. Compare totals, relative risk and estimated sampling uncertainty.
async function inspectRateDetails(kind){
  const q=s=>document.querySelector(s);
  const tick=()=>new Promise(r=>setTimeout(r,20));
  async function wait(test,label){
    for(let i=0;i<640;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').innerText);
      if(test())return;
      await tick();
    }
    throw Error(kind+' '+label+' '+document.body.innerText.slice(-250));
  }
  async function click(s){await wait(()=>q(s)&&!q(s).disabled,s);q(s).click();await tick();}
  await click('[data-rate-case="'+(kind==='eb'?'acu_zik_3q':'gdp')+'"]');
  await click('.atool button[type=submit]');
  await click('[data-rate32] summary');
  const read=()=>JSON.parse(q('[data-rate32-slot]').dataset.rate32Values);
  async function pick(which,key){
    await click('[data-rate32-pick="'+which+'"]');
    await wait(()=>+q('[data-rate32-slot]').dataset.rate32Slot===key,'linked record '+key);
    return read();
  }
  if(kind==='eb'){
    const small=await pick(-1,68),large=await pick(1,58);
    if(small.base!==3720||large.base!==2591188||small.events!==0||large.events!==1303||
      +(small.mu*1e5).toFixed(1)!==25.4||+(small.estimate*1e5).toFixed(1)!==5.5||
      small.weight>=large.weight||small.mu/small.base<=large.mu/large.base)
      throw Error('Unexpected small/large-base comparison');
    for(const r of [small,large])if(Math.abs(r.estimate-r.posterior)>1e-15||
        Math.abs(r.estimate-r.weight*r.raw-(1-r.weight)*r.mu)>1e-15)
      throw Error('Poisson–Gamma posterior disagrees with shrinkage formula');
    return {small,large};
  }
  const top=await pick(0,151);
  if(top.events!==776829||top.base!==19412||+top.mu.toFixed(2)!==9.21||
    +(top.events/top.expected).toFixed(2)!==4.34||
    Math.abs(top.estimate-(kind==='risk'?top.events/top.expected:top.raw))>1e-10)
    throw Error('Unexpected Quixeré result '+JSON.stringify(top));
  return top;
}
async function visitRateOptions(h){
  await h.load('Ceara',184);
  // Both axes must have an observation for each of the three municipalities.
  await h.toolbar(require('./scenarios/thematic-maps.cjs').selectMapAxes);
  const report={passed:true};
  for(const kind of ['rate','risk','eb']){
    await h.open(kind,'Rates');
    const result=await h.study(inspectRateDetails,kind);
    const keys=await h.selected(1);
    if(keys[0]!== (kind==='eb'?'2304400':'2311504'))throw Error('Rate selection '+keys);
    report[kind]={...result,keys};
    await h.capture(kind+'32');
    await h.close();
  }
  return report;
}
module.exports={visitRateOptions};
