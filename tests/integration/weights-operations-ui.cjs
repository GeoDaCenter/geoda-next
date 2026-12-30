// Original Weights Manager actions operate on the active matrix and the
// additional checked matrices. Also verify results in Table → Calculator.
async function driveWeightOperations(step){
  const root=()=>document.querySelector('[data-study=weights22]');
  const q=s=>root()?.querySelector(s);
  const tick=()=>new Promise(r=>setTimeout(r,25));
  async function wait(check){
    for(let i=0;i<650;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').innerText);
      if(check())return;
      await tick();
    }
    throw Error(step+' '+check+' '+root()?.innerText.slice(-380));
  }
  async function click(s){
    await wait(()=>q(s)&&!q(s).disabled);
    q(s).click();await tick();
  }
  async function set(s,v){
    await wait(()=>q(s)?.matches(':enabled'));
    const el=q(s);
    if(el.value===v)return;
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);
    el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
    await tick();
    if(s==='#weights22-active')await wait(()=>q(s)?.value===v);
    if(q(s).value!==v)throw Error('Set '+s+' = '+v);
  }
  const prop=k=>q('[data-property="'+k+'"]')?.innerText;
  async function ready(name){
    await wait(()=>q('.wm22')?.dataset.weights===name&&q('#weights22-active:enabled')?.value===name&&prop('Links'));
    const [min,max]=prop('Min / Max').split(' / ').map(Number);
    return {min,max,links:+prop('Links'),median:+prop('Median'),density:parseFloat(prop('Non-zero')),
      symmetric:prop('Symmetric')==='Yes',isolates:+prop('Isolates')};
  }
  async function newMatrix(name){
    await set('#weights22-name',name);await click('#weights22-create');
    if(name==='d73')await click('#threshold120-yes');
    return ready(name);
  }
  async function start(method){
    if(!q('#weights22-id'))await click('#weights22-new');
    await set('#weights22-id','idd');
    await click('#weights22-distance');
    await set('#distance22-method',method);
  }
  async function select(name){
    await set('#weights22-active',name);
    await ready(name);
  }
  if(step==='initial'){
    const stats={};
    for(const name of ['d73','k6']){
      await start(name==='d73'?'band':'knn');
      await set('#distance22-source','xy');
      await set('[aria-label="Distance X"]','XKM');await set('[aria-label="Distance Y"]','YKM');
      if(name==='d73'){
        await wait(()=>+q('[data-threshold]')?.dataset.threshold>124&&+q('[data-threshold]').dataset.threshold<125);
        stats.threshold=+q('[data-threshold]').dataset.threshold;
        await set('#distance22-threshold','73');
        await wait(()=>q('.d22-info .d22-notice'));
      }else{
        await set('[aria-label="Number of neighbors"]','6');
        await set('#ties39-seed','42');
      }
      stats[name]=await newMatrix(name);
    }
    return stats;
  }
  if(step==='ties'){
    const answer={};
    for(const method of ['random','all']){
      await start('knn');
      await set('#distance22-source','variables');
      await click('#distance22-variables [data-clear-variables]');
      for(const value of ['TE_OUT_11','TE_OUT_17'])await click('#distance22-variables [value="'+value+'"]');
      await set('[aria-label="Distance transformation"]','raw');
      await set('[aria-label="Number of neighbors"]','3');
      await set('#ties39',method);
      if(method==='random')await set('#ties39-seed','42');
      const stats=await newMatrix(method);
      await click('#weights32-view');await set('#weights32-id','3');
      const ids=Array.from(root().querySelectorAll('[data-weights32-target]'),tr=>tr.dataset.weights32Target);
      if(ids.length!==(method==='all'?5:3))throw Error('Tied endpoints '+ids);
      answer[method]={stats,ids};
      await click('#weights32-neighbors');
      await wait(()=>+root().dataset.count===ids.length);
      await click('#weights32-close');
    }
    return answer;
  }
  if(step==='average'){
    await start('average');
    await set('[aria-label="First weights"]','k6');
    return newMatrix('average');
  }
  await select('k6');
  if(!q('#ops39-intersection').disabled||!q('#ops39-union').disabled)throw Error('Required two matrices');
  const operation=step==='three'?'union':step;
  if(step==='mutual'){
    await click('#ops39-mutual');
  }else if(step!=='inclusive'){
    const list=q('#weights22-active');
    for(const o of list.options)if(o.value==='d73'||step==='three'&&o.value==='inclusive')o.selected=true;
    list.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('#ops39-union:enabled'));
    if(!q('#ops39-inclusive').disabled)throw Error('Make Symmetric requires one matrix');
  }
  await set('#ops39-name',step);
  await click('#ops39-'+operation);
  const stats=await ready(step);
  if(step==='mutual'){
    await click('#weights32-isolates');
    await wait(()=>+root().dataset.count===3);
  }
  return stats;
}
async function inspectAveragedWeights(){
  const q=s=>document.querySelector(s);
  const tick=()=>new Promise(r=>setTimeout(r,25));
  async function wait(check){
    for(let i=0;i<600;i++){
      if(q('.tool-error'))throw Error(q('.tool-error').innerText);
      if(check())return;
      await tick();
    }
    throw Error('Average weights '+check+' '+q('#calc-weights')?.outerHTML+' '+q('#tools-ready')?.innerText.slice(-240));
  }
  async function click(s){await wait(()=>q(s)&&!q(s).disabled);q(s).click();await tick();}
  async function preview(){
    await click('#tools-preview');
    await wait(()=>q('tbody[data-preview] tr td')&&q('#tools-apply:enabled'));
    return +q('tbody[data-preview] tr td').textContent;
  }
  await click('#calculator-toggle');
  await wait(()=>q('#tools-ready[data-ready=true][data-tool=calculate]'));
  await click('#calc-lag');
  await wait(()=>q('#calc-weights')?.value==='average'&&q('#calc-standard'));
  const input=q('#calc-x');input.value='SERV_16';input.dispatchEvent(new Event('change',{bubbles:true}));
  await wait(()=>q('#calc-x').value==='SERV_16');
  if(q('#calc-standard').checked)throw Error('Expected stored weights');
  const sum=await preview();
  await click('#calc-standard');
  const weighted=await preview();
  await click('#calc-binary');
  const binary=await preview();
  await click('tbody[data-preview] tr');
  await wait(()=>q('tbody[data-preview] tr[aria-selected=true]'));
  return {sum,weighted,binary};
}
async function visitWeightOperations(h){
  await h.load('ItalyBanks',261);
  await h.open('weights22','Tools');
  const result=await h.study(driveWeightOperations,'initial');
  for(const name of ['intersection','union','inclusive','mutual','three']){
    result[name]=await h.study(driveWeightOperations,name);
    if(name==='mutual'){
      result.isolated=await h.selected(3);
      await h.capture('mutual39');
    }
  }
  await h.capture('sets39');
  result.ties=await h.study(driveWeightOperations,'ties');
  result.ends=await h.selected(5);
  await h.capture('ties39');
  result.average=await h.study(driveWeightOperations,'average');
  await h.close();
  result.first=await h.table(inspectAveragedWeights);
  result.focus=await h.selected(1);
  await h.capture('average39');
  return {passed:true,...result};
}
module.exports={visitWeightOperations};
