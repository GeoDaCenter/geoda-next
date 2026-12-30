// Use the same table commands as the classroom workflow. Read through every
// Grid page after applying and compare it with the keyed proposal.
async function driveCalculator(step,epoch) {
  const q=s=>document.querySelector(s);
  const all=s=>Array.from(document.querySelectorAll(s));
  const sleep=()=>new Promise(r=>setTimeout(r,18));
  async function wait(test) {
    for(let i=0;i<900;i++){
      const error=q('.tool-error');
      if(error)throw Error(error.innerText);
      if(test())return;
      await sleep();
    }
    throw Error('Calculator '+step+' '+test+' '+q('#tools-ready')?.textContent.slice(-110));
  }
  async function click(selector){
    await wait(()=>q(selector)?.matches(':enabled'));
    const el=q(selector);
    el.scrollIntoView({block:'nearest'});
    el.click();await sleep();
  }
  async function set(selector,v){
    await wait(()=>q(selector)?.matches(':enabled'));
    const el=q(selector);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await sleep();
    if(q(selector)?.value!==v||q('#tools-apply:enabled')||q('[data-preview]'))throw Error('Stale '+selector+' '+v);
  }
  async function open(){
    await click('#calculator-toggle');
    await wait(()=>q('#tools-ready[data-tool="calculate"][data-ready="true"]'));
  }
  async function preview(n){
    await click('#tools-preview');
    await wait(()=>q('#tools-apply:enabled')&&all('[data-preview] tr').length===Math.min(n,100));
    return all('[data-preview] tr').map(tr=>{
      const v=+tr.cells[1].textContent;
      if(!Number.isFinite(v))throw Error('Invalid preview for '+tr.dataset.key);
      return [tr.dataset.key,+v.toPrecision(12)];
    });
  }
  async function pick(key,n) {
    const button='[data-part96="'+key+'"]';
    await click(button);
    await wait(()=>q(button)?.dataset.selected===String(n)&&q(button).ariaPressed==='true');
    return +q(button).dataset.n;
  }
  if(step==='apply'){
    const prior=q('[data-preview]').dataset.epoch;
    await click('#tools-apply');
    await wait(()=>q('#calculator-toggle')&&q('tbody[data-epoch]')&&q('tbody').dataset.epoch!==prior);
    return true;
  }
  if(step==='preview-page'){
    // A toolbar edit commits in the host before the replacement grid paints.
    await wait(()=>q('tbody[data-epoch]')?.dataset.epoch===epoch);
    await open();
    await set('#calc-field','CheckCars');
    await click('#calc-univariate');
    await set('#calc-x','p_CAR00');
    await set('#calc-operation','assign');
    await preview(570);
    await click('[aria-label="Last preview page"]');
    await wait(()=>all('[data-preview] tr').length===70);
    return all('[data-preview] tr').map(tr=>[tr.dataset.key,tr.cells[1].textContent]);
  }
  if(step==='dismiss-preview'){
    await click('#tools-close');
    await wait(()=>q('#calculator-toggle')&&!q('[data-preview]'));
    return true;
  }
  if(step==='income'){
    await open();
    await set('#calc-field','IncomeZ');
    await click('#calc-bivariate');
    await set('#calc-x','INCPERCAP');
    await set('#calc-y','TOT_POP');
    const binary={},univariate={};
    for(const op of ['add','subtract','multiply','divide','power']){
      await set('#calc-operation',op);
      if(op==='power'){await set('#calc-y','');await set('#calc-b','2');}
      binary[op]=await preview(77);
    }
    await click('#calc-univariate');
    await set('#calc-x','INCPERCAP');
    for(const op of ['assign','shuffle','center','mad','adjust','range','z']){
      await set('#calc-operation',op);
      const rows=await preview(77);
      if(op==='assign'){univariate.assign=rows;continue;}
      if(op==='shuffle'){
        const values=array=>array.map(r=>r[1]).sort((a,b)=>a-b).join();
        const again=await preview(77);
        univariate.shuffle={first:values(rows)===values(univariate.assign),second:values(again)===values(rows),
          different:again.some((item,i)=>item[1]!==rows[i][1])};
        continue;
      }
      const stats=Object.fromEntries(all('[data-stat96]').map(s=>[s.dataset.stat96,+(+s.dataset.value).toFixed(10)]));
      univariate[op]={rows,stats};
    }
    return {binary,univariate,maximum:await pick('high',1)};
  }
  if(step==='calendar'){
    await open();
    await click('#calc-date');
    await set('#calc-date-column','Date');
    const periods={};
    for(const part of ['Year','Day','Minute','Second','Month']){
      await set('#calc-date-part',part);
      if(q('#calc-field').value!==part)throw Error('Date part name '+part);
      const rows=await preview(1412);
      const groups=all('[data-part96]').map(b=>[+b.dataset.part96,+b.dataset.n]);
      periods[part]={rows,groups};
    }
    return {periods,november:await pick(11,207)};
  }
  if(step==='hour'){
    await set('#calc-date-format','%Y-%m-%d');
    const formula=q('#calc-expression').value;
    await click('#tools-preview');
    await wait(()=>q('[data-missing="1412"]'));
    const blocked=q('#tools-apply').disabled;
    await set('#calc-date-format','%m/%d/%Y %I:%M:%S %p');
    await set('#calc-date-column','ID');
    const changed=q('#calc-expression').value;
    await set('#calc-date-column','');
    const blank=q('#tools-preview').disabled;
    await set('#calc-date-column','Date');
    await set('#calc-field','Hour96');
    await set('#calc-date-part','Hour');
    if(q('#calc-field').value!=='Hour96')throw Error('Custom field changed');
    const rows=await preview(1412);
    const groups=all('[data-part96]').map(b=>[+b.dataset.part96,+b.dataset.n]);
    return {formula,changed,blocked,blank,rows,groups,midnight:await pick(0,75)};
  }
  if(step==='noon')return pick(12,44);
  throw Error(step);
}

async function readCalculatedFields(names,n){
  const q=s=>document.querySelector(s),header=n=>q('[data-column="'+n+'"]');
  const page=()=>q('tbody[data-epoch]');
  async function wait(test){
    for(let i=0;i<710;i++){
      if(page()?.closest('table').ariaBusy==='false'&&test())return;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Table '+names+' '+test+' '+page()?.dataset.start);
  }
  await wait(()=>names.every(header));
  const indices=names.map(n=>header(n).closest('th').dataset.fieldIndex);
  if(+page().dataset.start>0)q('[aria-label="First page"]').click();
  const out=[];
  for(let i=0;i<n;i+=100){
    await wait(()=>+page().dataset.start===i&&page().rows.length===Math.min(100,n-i));
    for(const tr of page().rows){
      const values=indices.map(j=>{
        const text=tr.querySelector('[data-cell-index="'+j+'"]').title;
        if(text==='Missing')return null;
        if(!text||!Number.isFinite(+text))throw Error('Saved cell '+text);
        return +text;
      });
      out.push([tr.dataset.key,...values]);
    }
    if(i+100<n)q('[aria-label="Next page"]').click();
  }
  page().rows[0].lastElementChild.scrollIntoView({block:'nearest',inline:'end'});
  return out;
}

async function visitFieldCalculator(h) {
  await h.load('ChicagoCCA',77);
  const income=await h.table(driveCalculator,'income');
  income.keys=await h.selected(1);
  await h.capture('standard');
  await h.table(driveCalculator,'apply');
  income.saved=await h.table(readCalculatedFields,['IncomeZ'],77);
  await h.load('Carjackings',1412);
  const calendar=await h.table(driveCalculator,'calendar');
  calendar.keys=await h.selected(207);
  await h.capture('months');
  const hour=await h.table(driveCalculator,'hour');
  hour.keys=await h.selected(75);
  hour.noon=await h.table(driveCalculator,'noon');
  hour.selected=await h.selected(44);
  await h.capture('hours');
  await h.table(driveCalculator,'apply');
  hour.saved=await h.table(readCalculatedFields,['Hour96'],1412);
  return {passed:true,income,calendar,hour};
}
module.exports={visitFieldCalculator,readCalculatedFields,driveCalculator};
