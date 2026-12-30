async function inspectMatrixReconstruction(step){
  const q=s=>document.querySelector(s);
  const all=s=>[...document.querySelectorAll(s)];
  const pause=()=>new Promise(r=>setTimeout(r,20));
  async function wait(test){
    for(let i=0;i<800;i++){
      const error=q('[data-study=pca] [role=alert]')?.innerText;
      if(error)throw Error(error);
      if(test())return;
      await pause();
    }
    throw Error(step+' '+test+' '+document.body.innerText.slice(-260));
  }
  async function click(s){
    await wait(()=>q(s));
    const el=q(s);
    el.scrollIntoView({block:'nearest'});el.click();
    await pause();
  }
  async function set(s,value){
    await wait(()=>q(s));
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,String(value));
    el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
    await pause();
    if(q(s).value!==String(value))throw Error(s);
  }
  const worksheet=()=>{
    const view=JSON.parse(q('[data-summary62]').dataset.summary62);
    const terms=all('[data-kept=true]').map(tr=>Array.from(tr.querySelectorAll('td'),v=>Number(v.title)));
    return {view,terms};
  };
  if(step==='start'){
    await wait(()=>q('[data-study-example]'),'textbook fields');
    q('[data-study-example]').click();
    await wait(()=>q('[data-variable]'),'selected fields');
    await set('[data-pca-method]','SVD');
    await set('[data-pca-transform]','z');
    await click('.atool form button[type=submit]');
    await click('[data-decompose62] summary');
    await click('[data-example62] summary');
    const demo=[];
    for(let i=0;i<=2;i++){
      await click('[data-vector62="'+i+'"]');
      demo.push(JSON.parse(q('[data-matrix62]').dataset.matrix62));
    }
    q('[data-example62]').scrollIntoView({block:'center'});
    return demo;
  }
  if(step==='inspect'){
    await click('[data-example62] summary');
    await set('[data-i62]',5);
    await set('[data-j62]',7);
    await set('[data-record62]',2);
    await set('[data-keep62]',1);
    const one=worksheet();
    await click('[data-limit62]');
    const limit=worksheet();
    await click('[data-link62]');
    await wait(()=>q('[data-study=pca]').dataset.count==='1');
    q('.factors62').scrollIntoView({block:'center'});
    return {one,limit};
  }
  await click('[data-all62]');
  const full=worksheet();
  await set('[data-record62]',0);
  const blocked=!!q('.factors62 [role=alert]')&&q('[data-link62]').disabled&&!q('[data-summary62]');
  return {full,blocked};
}
async function visitMatrixReconstruction(h){
  await h.load('ItalyBanks',261);
  await h.open('pca','Clusters');
  const demo=await h.study(inspectMatrixReconstruction,'start');
  await h.capture('eigenvector');
  const inspected=await h.study(inspectMatrixReconstruction,'inspect');
  const keys=await h.selected(1);
  await h.capture('reconstruction');
  return {passed:true,demo,keys,...inspected,...await h.study(inspectMatrixReconstruction,'finish')};
}
module.exports={visitMatrixReconstruction};
