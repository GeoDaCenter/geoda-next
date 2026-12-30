// Exercise actual row clicks on Desktop and Web, including result invalidation.
async function controls(kind){
  const q=s=>document.querySelector('.variable-picker '+s);
  const all=s=>Array.from(document.querySelectorAll('.variable-picker '+s));
  const tick=()=>new Promise(r=>setTimeout(r,20));
  async function wait(fn){
    for(let i=0;i<400;i++){
      if(fn())return;
      await tick();
    }
    throw Error(kind+' '+fn+' '+document.body.innerText.slice(-360));
  }
  const candidates=()=>all('[data-candidate]');
  const chosen=()=>candidates().filter(c=>c.checked).sort((a,b)=>a.dataset.variable-b.dataset.variable).map(c=>c.value);
  const submit=()=>document.querySelector('.atool [type=submit],.region21 [type=submit],#model-run,[data-co-ok]');
  const check=(ok,step)=>{if(!ok)throw Error(kind+' '+step)};
  const click=async el=>{check(el&&!el.disabled,'missing or disabled control');el.click();await tick()};
  if(kind==='regression'){
    await wait(()=>document.querySelector('[data-reg-advanced]'));
    await click(document.querySelector('[data-reg-advanced]'));
  }
  if(kind==='pam'){
    const input=()=>document.querySelector('[aria-label="Input Variables"]');
    await wait(input);
    input().value='0';
    input().dispatchEvent(new Event('change',{bubbles:true}));
  }
  await wait(()=>candidates().length>2&&submit());
  const before=chosen(),n=candidates().length;
  const row=name=>candidates().find(c=>c.value===name).closest('label');
  check(new Set(candidates().map(c=>c.value)).size===n,'duplicate candidate');
  if(kind==='regression')check(!candidates().some(c=>c.value===document.querySelector('#model-y').value),'dependent variable');
  if(['colocation','pca','mds','tsne','kmeans','kmedians','pam','spectral','azp','maxp'].includes(kind))check(!chosen().length&&q('[data-clear-variables]').disabled,'choose comparable codes before mapping');
  else await click(q('[data-clear-variables]'));
  check(!chosen().length&&submit().disabled,'empty selection');
  const cap={pca:32,regression:16,scmeans:30}[kind];
  if(cap){
    for(const input of candidates().slice(0,cap))input.click();
    await tick();
    check(chosen().length===cap&&candidates()[cap].disabled,'selection cap');
    await click(candidates()[0]);
    check(!candidates()[cap].disabled,'unlock after removal');
    await click(q('[data-clear-variables]'));
  }
  const names=candidates().slice(0,3).map(c=>c.value);
  for(const name of names)await click(row(name));
  await click(row(names[1]));
  check(chosen().join() === [names[0],names[2]].join(),'remove middle');
  await click(row(names[1]));
  check(chosen().join() === [names[0],names[2],names[1]].join(),'reselect');
  await click(q('.vp-switch button:last-child'));
  check(candidates().length===3,'selected only');
  await click(row(names[1]));
  await click(q('.vp-switch button:first-child'));
  check(candidates().length===n&&chosen().length===2,'back to all');
  const search=q('[type=search]');
  if(search){
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(search,names[0].toLowerCase());
    search.dispatchEvent(new Event('input',{bubbles:true}));await tick();
    check(candidates().length&&candidates().every(c=>c.value.toLowerCase().includes(names[0].toLowerCase())),'filter');
    await click(q('.vp-switch button:last-child'));
    check(chosen().length===2,'filter lost values');
  }
  if(kind==='mds'){
    await click(row(names[2]));
    check(submit().disabled,'one MDS variable');
  }
  if(kind==='colocation'){
    await wait(()=>!submit().disabled);
    await click(row(names[2]));
    check(submit().disabled&&!document.querySelector('.stat-panel'),'stale categories');
  }else if(kind!=='pam'){
    const reset=()=>Array.from(document.querySelectorAll('form button')).find(b=>b.innerText==='Reset');
    await click(reset());
    check(chosen().join()===before.join()&&candidates().length===n,'reset');
    if(kind==='pca'){
      for(const name of names)await click(row(name));
      await click(submit());
      await wait(()=>document.querySelector('[data-pca-results]')&&!submit().disabled);
      await click(row(names[0]));
      check(!document.querySelector('[data-pca-results]'),'stale result');
      await click(reset());
      for(const name of names)await click(row(name));
      await click(q('.vp-switch button:last-child'));
      await click(submit());
      await wait(()=>document.querySelector('[data-pca-results]')&&!submit().disabled);
    }
  }
  return {n,initial:before.length};
}
async function visitAnalysisWindows(h){
  const report={passed:true};
  await h.load('ChicagoSDOH',791);
  for(const kind of ['pca','mds','tsne','kmeans','kmedians','ward','pam','spectral','azp','maxp','skater','schc','redcap','scmeans','regression','colocation']){
    if(kind==='colocation')await h.load('Ceara',184);
    await h.open(kind,kind==='regression'?'Regression':kind==='colocation'?'Map':'Clusters');
    report[kind]=await h.study(controls,kind);
    if(['pca','mds','regression'].includes(kind))await h.capture(kind);
    await h.close();
  }
  return report;
}
module.exports={visitAnalysisWindows};
