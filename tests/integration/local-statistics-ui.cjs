const {exerciseTimeEditor}=require('./time-groups.cjs');

// The same function executes inside each Electron study and Web floating view.
async function exerciseLocalStatistics(kind,expected){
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
  const diff=kind==='diffLocal',eb=kind==='ebLocal';
  if(diff||eb){
    await choose('#moran24-variable-0',eb?'DIS20':'p_PHA00');
    if(eb)await choose('#moran24-variable-1','PTOT20');
    else{
      await choose('#moran24-period-0','2');
      await choose('#moran24-period-1','1');
    }
  }else{
    await choose('#lisa27-variable','p_PHA00');
    await choose('#lisa27-period',q('#lisa27-period option[value=p_PHA10]')?'p_PHA10':'1');
  }
  if(q('#lisa26-next'))await click('#lisa26-next');
  await choose('#lisa26-permutations','999');
  if(q('#lisa26-show-significance')&&!q('#lisa26-show-significance').checked)await click('#lisa26-show-significance');
    await click('#lisa26-run');
  await wait(()=>stats()?.permutations===999&&q('[data-lisa-cluster="1"]'),'Cluster map');
  const {fields,counts,cuts,seed,center}=stats();
  if(counts.join()!==expected.join()||seed!==123456789)throw Error('Expected '+expected+' but got '+JSON.stringify(stats()));
  if(kind==='medianLocal'&&(Math.abs(center.z-.16129)>.00001||Math.abs(center.lag-.17865)>.00001))throw Error('Wrong medians');
  await click('#lisa26-save');
  await wait(()=>q('.lisa-save input[type=text]'),'Save Results');
  const names=Array.from(root().querySelectorAll('.lisa-save input[type=text]'),e=>e.value);
  const required={diffLocal:'DIFF_VAL2',ebLocal:'LISA_EB',gearyLocal:'Geary_CL',getis:'G',getisStar:'G_STR',medianLocal:'LISA_I'};
  if(!names.includes(required[kind]))throw Error('Expected '+required[kind]+' in '+names);
  await click('#lisa26-done');
  await click('[data-lisa-cluster="1"]');
  await wait(()=>+root()?.dataset.count===counts[1],'High–High');
  return {passed:true,fields,counts,cuts,seed,center,names};
}
async function visitLocalStatistics(h){
  await h.load('Oaxaca',570);
  await h.open('timeEditor','Time');
  await h.study(exerciseTimeEditor);
  await h.close();
  const r={passed:true};
  for(const [kind,expected] of [
    ['medianLocal',[470,35,50,10,5]], ['diffLocal',[414,59,75,10,12]], ['ebLocal',[426,47,69,12,16]],
    ['gearyLocal',[443,53,50,5,19]], ['getis',[454,52,64]], ['getisStar',[454,52,64]]
  ]){
    await h.open(kind,'Space');
    const report=await h.study(exerciseLocalStatistics,kind,expected);
    r[kind]={...report,keys:await h.selected(expected[1])};
    await h.capture(kind);
    await h.close();
  }
  if(r.getis.keys.join()!==r.getisStar.keys.join())throw Error('G and G* hot spots differ');
  return r;
}
module.exports={visitLocalStatistics};
