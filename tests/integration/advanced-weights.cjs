// Each DOM function is self-contained for Electron executeJavaScript.
async function exerciseAdvancedWeights(){
  const q=s=>document.querySelector('[data-study="weights22"] '+s);
  const tick=()=>new Promise(r=>setTimeout(r,20));
  async function wait(fn){
    for(let i=0;i<700;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').innerText);
      if(fn())return;
      await tick();
    }
    throw Error('Weights Manager '+fn);
  }
  async function click(s){await wait(()=>q(s)?.matches(':enabled'));q(s).click();await tick();}
  async function set(s,v){
    await wait(()=>q(s)?.matches(':enabled'));
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await tick();
    if(q(s)?.value!==v)throw Error('Failed setting '+s);
  }
  await wait(()=>q('#weights22-active')?.value==='epa');
  await click('#weights22-new');
  await set('#weights22-id','idd');
  await click('#weights22-advanced');
  await set('#advanced22-family','kernel');
  await click('#advanced22-km');
  await set('#advanced22-kernel','epanechnikov');
  await set('#advanced22-diagonal','apply');
  await set('#advanced22-bandwidth','adaptive');
  if(q('input[aria-label="Number of neighbors"]').value!=='7')throw Error('Wrong default k');
  await set('#weights22-name','italy_epa');
  await click('#weights22-create');
  await wait(()=>q('#weights22-active')?.value==='italy_epa'&&q('[data-property="Mean neighbors"]')&&!q('#weights22-create'));
  const mean=+q('[data-property="Mean neighbors"]').innerText;
  const links=+q('[data-property=Links]').innerText.replaceAll(',','');
  if(mean!==8||links!==2088)throw Error('Expected 7 neighbors and the diagonal per bank');
  return {mean,links};
}

async function exerciseSpatialLag(){
  const q=s=>document.querySelector(s);
  const tick=()=>new Promise(r=>setTimeout(r,20));
  async function wait(fn){
    for(let i=0;i<800;i++){
      const err=q('#tools-ready .tool-error');
      if(err)throw Error(err.innerText);
      if(fn())return;
      await tick();
    }
    throw Error('Spatial lag '+fn+' '+q('#tools-ready')?.innerText.slice(-150));
  }
  async function click(s){await wait(()=>q(s)?.matches(':enabled'));q(s).click();await tick();}
  async function choose(name){
    await wait(()=>Array.from(q('#calc-weights')?.options||[]).some(o=>o.value===name));
    const el=q('#calc-weights');el.value=name;el.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('#calc-weights').value===name&&q('#calc-standard'));
  }
  const results={};
  async function preview(key,v){
    if(q('[data-preview]'))throw Error('Preview survived changed settings');
    await click('#tools-preview');
    await wait(()=>q('#tools-apply:enabled')&&q('[data-preview]')?.rows.length===100);
    const y=Number(q('[data-preview] tr td').textContent);
    if(!Number.isFinite(y)||Math.abs(y-v)>5.1e-7)throw Error(key+' = '+y);
    results[key]=+y.toFixed(6);
  }
  await click('#calculator-toggle');
  await wait(()=>q('#tools-ready[data-ready=true][data-tool=calculate]'));
  await click('#calc-lag');
  await choose('d73k6');
  const input=q('#calc-x');input.value='SERV_16';input.dispatchEvent(new Event('change',{bubbles:true}));
  await wait(()=>q('#calc-x').value==='SERV_16');
  await preview('mean',.605840);
  await click('#calc-standard');
  await preview('sum',3.635042);
  await click('#calc-median');
  if(!q('#calc-standard').disabled||!q('#calc-diagonal').disabled)throw Error('Median must exclude self');
  await preview('median',.637403);
  await click('#calc-median');
  await click('#calc-diagonal');
  await click('#calc-standard');
  await preview('windowSum',4.275251);
  await click('#calc-standard');
  await preview('window',.610750);
  await choose('idk');
  await preview('potential',.093700);
  await click('#calc-standard');
  await preview('standard',.564334);
  await choose('italy_epa');
  if(!q('#calc-standard').disabled||!q('#calc-diagonal').disabled||!q('#calc-diagonal').checked)
    throw Error('Kernel controls');
  await preview('kernel',1.508157);
  q('[data-preview] tr').click();
  await wait(()=>q('[data-preview] tr[aria-selected=true]'));
  await click('#tools-close');
  await wait(()=>q('#calculator-toggle'));
  return results;
}

async function exerciseSpatialRates(name){
  const root=()=>document.querySelector('[data-study=spatialrate],[data-study=spatialeb]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  async function wait(fn){
    for(let i=0;i<600;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').innerText);
      if(fn())return;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Spatial rate '+name+' '+fn);
  }
  await wait(()=>q('[data-rate-weights]')&&q('[data-rate-case=DIS20]'));
  const el=q('[data-rate-weights]');
  el.value=name;el.dispatchEvent(new Event('change',{bubbles:true}));
  await wait(()=>el.value===name&&!q('[data-rate-map]'));
  const theme=q('[data-rate-theme]');
  theme.value='box15';
  theme.dispatchEvent(new Event('change',{bubbles:true}));
  await wait(()=>q('[data-rate-theme]').value==='box15');
  q('button[type=submit]').click();
  await wait(()=>all('[data-rate-map] path[data-slot]').length===570);
  const field=q('[data-rate-field]').value;
  if(field!==(name==='region'?'R_SPAT_EBS':'R_SPAT_RT'))throw Error(field);
  const groups=all('[data-group]').map(g=>Number(g.innerText.split('·').at(-1)));
  const values=all('[data-rate-map] path[data-slot]').map(el=>+el.dataset.value);
  const min=+Math.min(...values).toFixed(4),max=+Math.max(...values).toFixed(4);
  const [n,lo,hi]={q1:[23,.0390,.1370],q2:[21,.0468,.1164],region:[10,.0167,.2389]}[name];
  if(n!==groups.at(-1)||min!==lo||max!==hi)throw Error(JSON.stringify({groups,min,max}));
  q('[data-group="5"]').click();
  await wait(()=>all('[data-rate-map] path[data-selected="true"]').length===n);
  const slots=all('[data-rate-map] path[data-selected="true"]').map(el=>+el.dataset.slot);
  return {field,groups,min,max,slots};
}

async function visitAdvancedWeights(h){
  const result={};
  await h.load('ItalyBanks',261,'gdan');
  await h.open('weights22','Tools');
  result.kernel=await h.study(exerciseAdvancedWeights);
  await h.capture('kernel');
  await h.close();
  result.lags=await h.table(exerciseSpatialLag);
  result.bank=await h.selected(1);
  await h.load('Oaxaca',570,'gdan');
  for(const name of ['q2','q1','region']){
    await h.open(name==='region'?'spatialeb':'spatialrate','Rates');
    const resultMap=await h.study(exerciseSpatialRates,name);
    result[name]={...resultMap,selected:await h.selected(resultMap.slots.length)};
    if(name!=='q1')await h.capture('rate-'+name);
    await h.close();
  }
  return result;
}
module.exports={visitAdvancedWeights,exerciseAdvancedWeights,exerciseSpatialLag,exerciseSpatialRates};
