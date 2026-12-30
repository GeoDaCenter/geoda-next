const {exerciseTimeEditor}=require('./time-groups.cjs');

// The same function executes inside each Electron study and Web floating view.
async function exerciseMultivariateMoran(kind,n){
  const root=()=>document.querySelector('[data-study="'+kind+'"]');
  const q=s=>root()?.querySelector(s);
  const stats=()=>JSON.parse(root()?.dataset.numbers||'null');
  const tick=()=>new Promise(r=>setTimeout(r,20));
  async function wait(check,label){
    for(let i=0;i<750;i++){
      const error=q('[role=alert]');
      if(error)throw Error(kind+' '+label+' '+error.innerText);
      if(check())return;
      await tick();
    }
    throw Error(kind+' '+label+' '+root()?.innerText.slice(-240));
  }
  async function choose(s,v){
    await wait(()=>q(s)?.matches(':enabled'),s);
    const e=q(s);
    if(e.value!==v){
      e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));
      await tick();
    }
    if(q(s)?.value!==v)throw Error('Expected '+s+' = '+v);
  }
  async function click(s){
    await wait(()=>q(s)?.matches(':enabled'),s);
    q(s).click();await tick();
  }
  const eb=kind==='moranEB',bi=kind==='moranBi';
  await choose('#moran24-variable-0',eb?'DIS20':'p_PHA00');
  if(bi)await choose('#moran24-variable-1','p_PHA00');
  if(eb)await choose('#moran24-variable-1','PTOT20');
  else{
    await choose('#moran24-period-0','2');
    await choose('#moran24-period-1','1');
  }
  await choose('#moran23-weights','');
  await click('#moran23-run');
  await wait(()=>stats()?.n===570&&q('[data-moran-panel=full] [data-moran-i]'),'Moran scatter plot');
  const expected=eb ? .2680213881960578:bi?-.00825089049892056:.27889133288190954;
  if(Math.abs(stats().i-expected)>1e-11)throw Error('Wrong Moran’s I '+stats().i);
  await click('#moran23-random');
  await choose('#moran23-permutations','999');
  if(q('#mor-seed').value!=='123456789')throw Error('Expected fixed seed');
  await click('#moran23-permute');
  await wait(()=>stats()?.random?.permutations===999&&q('[data-moran-p]'),'Permutation reference');
  const {i,fields,random}=stats();
  if(random.p!==(bi ? .363:.001))throw Error('Pseudo-p '+random.p);
  await click('#moran23-done');
  await click('[data-moran-quad="1"]');
  await wait(()=>+root()?.dataset.count===n,'High–High');
  const report={passed:true,i,fields,p:random.p,z:random.z,selected:n};
  if(bi){
    await click('#moran24-compare');
    await wait(()=>q('[data-serial-joint]'),'Serial regressions');
    report.slopes=Array.from(root().querySelectorAll('[data-serial]'),r=>Number(r.cells[3].textContent));
    if(report.slopes.join()!=='0.1572,0.0733,-0.0279')throw Error('Regression slopes '+report.slopes);
    await click('[data-serial=space_time] button');
    await wait(()=>q('[data-serial=space_time][aria-current=true]')&&q('.serial24 canvas'),'Space-time plot');
  }
  return report;
}
async function visitMultivariateMoran(h){
  await h.load('Oaxaca',570);
  await h.open('timeEditor','Time');
  await h.study(exerciseTimeEditor);
  await h.close();
  const r={passed:true};
  for(const [kind,tag,count] of [['moranDiff','differential',148],['moranEB','ebrate',156],['moranBi','serial',173]]){
    await h.open(kind,'Space');
    const result=await h.study(exerciseMultivariateMoran,kind,count);
    r[tag]={...result,keys:await h.selected(count)};
    await h.capture(tag);
    await h.close();
  }
  return r;
}
module.exports={visitMultivariateMoran,exerciseMultivariateMoran};
