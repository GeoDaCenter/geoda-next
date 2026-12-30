async function exercisePcaReport(){
  const q=s=>document.querySelector(s);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,25));
  async function wait(check,label){
    for(let i=0;i<500;i++){
      if(q('[role=alert]')?.textContent)throw Error(q('[role=alert]').textContent);
      if(check())return;
      await tick();
    }
    throw Error('PCA worksheet '+label);
  }
  async function set(s,value){
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
    await tick();
    await wait(()=>q(s)?.value===value,s);
  }
  await wait(()=>q('[data-pca-method]'),'settings');
    await wait(()=>q('[data-study-example]'),'textbook fields');
    q('[data-study-example]').click();
    await wait(()=>q('[data-variable]'),'selected fields');
  await set('[data-pca-method]','SVD');
  q('.atool form button[type=submit]').click();
  await wait(()=>q('[data-pca-results]'),'results');
  q('[data-pca-summary]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
  await wait(()=>q('[data-summary-preview]'),'summary context menu');
  q('[data-summary-preview]').click();
  const summary='textarea[aria-label="PCA text summary"]';
  await wait(()=>q(summary),'plain text');
  const lines=q(summary).value.split('\n');
  if(!lines.includes('Divisor: 260')||lines.length!==35||lines.filter(line=>line.startsWith('Variable\tPC1\t')).length!==3)throw Error('PCA summary tables');
  q(summary).nextElementSibling.click();
  q('[data-score-panel] summary').click();
  await wait(()=>q('[data-score-sum]'),'work sheet');
  const sum=()=>+q('[data-score-sum]').dataset.scoreSum;
  const first=sum();
  const verify=()=>{
    const products=Array.from(document.querySelectorAll('[data-score-product]'),el=>+el.dataset.scoreProduct);
    if(products.length!==10||Math.abs(products.reduce((v,b)=>v+b,0)-sum())>1e-10||
       Math.abs(sum()-Number(q('[data-score-value]').dataset.scoreValue))>1e-10)throw Error('PCA score mismatch');
  };
  verify();
  await set('[data-score-row]','2');
  verify();
  const second=sum();
  if(Math.abs(first-2.2624)>5e-5||Math.abs(second-1.1769)>5e-5)throw Error('Fig. 2.8');
  q('[data-score-rank]').click();
  await tick();
  const rank=()=>Array.from(document.querySelectorAll('[data-score-name]'),e=>[e.dataset.scoreName,Math.round(1000*e.dataset.scoreR2)]).slice(0,3);
  const pc1=rank();
  await set('[data-score-pc]','1');
  const pc2=rank(),before=sum();
  if(pc1.map(e=>e[0]).join()!=='INTR_13,EQLN_13,CAPRAT13'||pc2.map(e=>e[0]).join()!=='NPL_13,LLP_13,Z_13')throw Error('PCA ranking');
  verify();
  q('[data-score-sign]').click();
  await tick();
  verify();
  if(Math.abs(sum()+before)>1e-10||JSON.stringify(pc2)!==JSON.stringify(rank()))throw Error('PCA sign reversal');
  q('[data-score-link]').click();
  await wait(()=>q('[data-study="pca"]').dataset.count==='1','linked observation');
  q('[data-score-worksheet]').scrollIntoView({block:'center'});
  return {first,second,pc1,pc2,lines:lines.length,selected:1};
}
async function visitPcaReport(h){
  await h.load('ItalyBanks',261);
  await h.open('pca','Clusters');
  const report=await h.study(exercisePcaReport);
  const keys=await h.selected(1);
  if(keys.join()!=='8')throw Error('Expected ItalyBanks ID 8');
  await h.capture('pca-worksheet');
  await h.close();
  return {...report,keys,passed:true};
}
module.exports={visitPcaReport};
