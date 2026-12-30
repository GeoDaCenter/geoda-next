// Fig 16.12 and chapter 17. The same study owns the original map and
// comparison, so a changed selection cannot trigger a fresh experiment.
async function compareLocalStatistics(step,value){
  const root=()=>document.querySelector('[data-study="lisa26"]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const pause=()=>new Promise(r=>setTimeout(r,25));
  async function wait(test){
    for(let i=0;i<2200;i++){
      const error=q('[role=alert]')?.innerText;
      if(error)throw Error(error);
      if(test())return;
      await pause();
    }
    throw Error(step+' '+value+' '+test+' '+root()?.innerText.slice(-260));
  }
  const click=async s=>{await wait(()=>q(s)?.matches(':enabled'));q(s).click();await pause();};
  async function set(s,v){
    await wait(()=>q(s)?.matches(':enabled'));
    q(s).value=String(v);
    q(s).dispatchEvent(new Event('change',{bubbles:true}));
    await pause();
    if(q(s)?.value!==String(v))throw Error('Could not set '+s+' to '+v);
  }
  const marked=n=>+root()?.dataset.count===n;
  async function ranks(){
    await click('#lisa26-inference');
    await click('#lisa46-ranked');
    await wait(()=>q('[data-rank="18"]'));
  }
  if(step==='rank'){
    await set('#lisa26-variable','p_PHA10');
    if(q('#lisa26-next'))await click('#lisa26-next');
    await set('#lisa26-permutations',99999);
    if(q('#lisa26-show-significance')&&!q('#lisa26-show-significance').checked)await click('#lisa26-show-significance');
    await click('#lisa26-run');
    await wait(()=>+q('[data-lisa-cluster="1"]')?.dataset.n===42);
    await ranks();
    await click('[data-select-rank=fdr]');
    await wait(()=>marked(17));
    const rows=all('[data-rank]').map(tr=>[+tr.dataset.rank,+tr.cells[1].innerText,tr.querySelector('button').innerText,
      +tr.querySelector('[data-p]').dataset.p,+tr.querySelector('[data-limit]').dataset.limit,
      tr.querySelector('[data-included]').dataset.included==='true']);
    q('[data-rank="17"]').scrollIntoView({block:'center'});
    return rows;
  }
  if(step==='ranked'){
    await click('[data-rank="17"] button');
    await wait(()=>marked(1));
    await click('#lisa26-done');
    return true;
  }
  if(step==='save'){
    await ranks();
    await click('#ranks-save');
    await wait(()=>q('.lisa-save'));
    const fields=all('.lisa-save input[type=text]').map(el=>el.value);
    await click('#lisa26-commit');
    return fields;
  }
  if(step==='compare'){
    if(q('.lisa-popup'))await click('#lisa26-done');
    await click('#compare46');
    await set('#lisa46-other',value);
    await click('#lisa46-go');
    await wait(()=>q('#lisa46-cross:enabled')&&all('[data-lisa-map=cluster]').length===1&&!q('.lisa-popup'));
    await click('#lisa46-cross');
    await wait(()=>q('[data-cross="all-all"]'));
    return all('table.cross46 tbody tr').map(el=>Array.from(el.querySelectorAll('[data-cross]'),b=>+b.dataset.count));
  }
  if(step==='stop'){
    await click('#lisa26-done');
    await click('#lisa46-stop');
    await wait(()=>!q('#lisa46-stop')&&all('[data-lisa-map=cluster]').length===1);
    return true;
  }
  const [key,n]=value;
  const s='[data-cross="'+key+'"]';
  await click(s);
  await wait(()=>marked(n)&&+q(s).dataset.selected===n);
  const selected=all('[data-lisa-map=cluster]').map(el=>
    [...el.querySelectorAll('[data-marked=true]')].map(p=>+p.dataset.slot));
  if(selected.length!==1||selected[0].length!==n)throw Error('Maps disagree');
  return selected[0];
}
async function readSavedComparison(names){
  const q=s=>document.querySelector(s);
  for(let i=0;i<650;i++){
    if(names.every(f=>q('[data-column="'+f+'"]'))&&q('tbody[data-epoch]')?.closest('table').ariaBusy==='false')return names;
    await new Promise(r=>setTimeout(r,25));
  }
  throw Error('Missing fields '+names);
}
async function visitLocalComparison(h){
  await h.load('Oaxaca',570);
  await h.open('lisa26','Space');
  const ui=(step,value)=>h.study(compareLocalStatistics,step,value??null);
  const rows=await ui('rank'),keys=await h.selected(17);
  await h.capture('fdr-ranks');
  await ui('ranked');
  const focal=await h.selected(1);
  const report={passed:true,rows,keys,focal};
  for(const [kind,groups] of [
    ['medianLocal',[['all-1',35]]],
    ['gearyLocal',[['1-1',16],['all-4',16]]],
    ['getis',[['all-1',54],['3-1',12],['all-2',63],['4-2',15]]],
  ]){
    const counts=await ui('compare',kind);
    const cells={};
    for(const [tag,n] of groups){
      const slots=await ui('cell',[tag,n]);
      await h.linked('paired',require('./linked-marks.cjs'),'cluster',slots);
      const ids=await h.selected(n);
      cells[tag]={slots,ids};
      if(tag===groups[0][0])await h.capture('compare-'+kind);
    }
    report[kind]={counts,cells};
  }
  await ui('stop');
  report.fields=await h.table(readSavedComparison,await ui('save'));
  return report;
}
module.exports={visitLocalComparison};
