const {setupMapAxes}=require('./thematic-maps.cjs');
async function inspectPartitionComparison(task){
  const root=()=>document.querySelector('[data-study="validity22"],[data-study="match22"]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,22));
  async function wait(test,label){
    for(let i=0;i<800;i++){
      const error=q('[role=alert]')?.textContent;
      if(error)throw Error(task+' · '+error);
      if(test())return;
      await tick();
    }
    throw Error(task+' · '+label+' '+root()?.innerText.slice(-220));
  }
  async function click(s){
    await wait(()=>q(s)&&!q(s).disabled,s);
    q(s).click();
    await tick();
  }
  const brush=n=>wait(()=>+root().dataset.count===n&&all('[data-regions]').map(e=>e.querySelectorAll('[data-selected="true"]').length).join()===n+','+n,'maps '+n);
  async function run(){
    await click('button[type=submit]');
    await wait(()=>all('[data-slot]').length===368&&q('[data-ari]'),'two maps');
  }
  if(task==='saved'){
    await wait(()=>document.querySelector('tbody[data-epoch]')?.closest('table').ariaBusy==='false'&&
      document.querySelector('[data-column="CL_COM"]'),'table result');
    return 'CL_COM';
  }
  // The chooser lists table fields first. Preserve the textbook's order
  // in the report and look up each cell by the two indicator names.
  const more=['skater','schc','redcap','field:CLazp','field:CLinit','field:CLmaxp'];
  const indicatorOrder=()=>['kmeans','ward',...Array.from(q('select[aria-label="Additional indicators"]').selectedOptions,o=>o.value)];
  const cell=(a,b)=>{
    const order=indicatorOrder();
    const pair=[order.indexOf(a),order.indexOf(b)];
    if(pair.includes(-1))throw Error('Missing indicator '+[a,b].join(' or '));
    return '[data-compare="'+pair.sort((x,y)=>x-y).join('-')+'"]';
  };
  if(task==='matrix'){
    await wait(()=>q('[data-regional-setting=origin]'),'validation');
    for(const [name,value] of [['origin','kmeans'],['target','ward']]){
      const el=q('[data-regional-setting="'+name+'"]');
      el.value=value;
      el.dispatchEvent(new Event('change',{bubbles:true}));
      await tick();
    }
    await click('form details summary');
    const input=q('select[aria-label="Additional indicators"]');
    for(const opt of input.options)opt.selected=more.includes(opt.value);
    input.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>input.selectedOptions.length===6,'three zoning columns');
    await run();
    const names=['kmeans','ward',...more];
    const order=indicatorOrder();
    const read=()=>Object.fromEntries(all('[data-compare]').map(b=>{
      const key=b.dataset.compare.split('-').map(i=>names.indexOf(order[i])).sort((a,b)=>a-b).join('-');
      return [key,+b.dataset.agreement];
    }));
    const ari=read();
    await click('[data-index=nid]');
    const nid=read();
    const ward=JSON.parse(all('[data-validity-row="0"]')[1].dataset.detail);
    await click(cell('kmeans','field:CLinit'));
    const init=JSON.parse(all('[data-validity-row="0"]')[1].dataset.detail);
    await click(cell('kmeans','skater'));
    await click('[data-derive] summary');
    const pairs=Object.fromEntries(all('[data-pair]').map(b=>[b.dataset.pair,+b.dataset.pairs]));
    await click('[data-cluster="0-0"]');
    await brush(31);
    q('[data-index=nid]').scrollIntoView({block:'start'});
    return {ari,nid,order:more,ward,init,pairs};
  }
  if(['n11','n01'].includes(task)){
    await click('[data-pair="'+task+'"]');
    await brush(2);
    q('[data-pair-ids]').scrollIntoView({block:'center'});
    return q('[data-pair-ids]').dataset.pairIds.split(',').map(Number);
  }
  if(task==='schc'){
    await click(cell('schc','redcap'));
    await click('[data-cluster="0-2"]');
    await brush(21);
    q('[data-regions]').scrollIntoView({block:'center'});
    return [+q('[data-overlap="2-3"]').textContent,+q('[data-overlap="2-1"]').textContent];
  }
  if(task==='overlap'){
    await click('[data-overlap="2-3"]');
    await brush(16);
    return true;
  }
  if(task==='match'){
    await click('button[type=submit]');
    await wait(()=>all('[data-regions]').length===1&&all('[data-slot]').length===184&&q('[data-ari]'),'match map');
    const unmatched=()=>+q('[data-unmatched]').dataset.unmatched;
    const single=unmatched();
    await click('[data-origin-check="0"]');
    const both=unmatched();
    await click('[data-origin-check="0"]');
    await click('[data-cluster="1-2"]');
    await wait(()=>+root().dataset.count===11&&all('[data-regions] [data-selected=true]').length===11,'linked match');
    await wait(()=>all('[data-regions] [fill="#ffffff"]').length===143,'unmatched');
    q('[data-match-save]').scrollIntoView({block:'center'});
    return {single,both,field:q('[data-match-field]').value};
  }
  q('[data-match-save]').click();
}
async function visitPartitionComparison(h){
  await h.load('Valid63',184,'gdan');
  await setupMapAxes(h);
  await h.open('validity22','Clusters');
  const result={passed:true};
  for(const [task,n] of [['matrix',31],['n11',2],['n01',2],['schc',21],['overlap',16]]){
    const values=await h.study(inspectPartitionComparison,task);
    // n11 and n01 are distinct two-municipality selections.
    const previous=task==='n01'?result.n11.keys:undefined;
    result[task]={values,keys:await h.selected(n,undefined,previous)};
    if(['matrix','n01','schc'].includes(task))await h.capture(task);
  }
  await h.close();
  await h.open('match22','Clusters');
  result.match=await h.study(inspectPartitionComparison,'match');
  result.match.keys=await h.selected(11);
  await h.capture('match');
  await h.study(inspectPartitionComparison,'save');
  result.saved=await h.table(inspectPartitionComparison,'saved');
  await h.closeAfterSave();
  result.after=await h.selected(11);
  return result;
}
module.exports={visitPartitionComparison};
