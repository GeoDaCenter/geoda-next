// I §20.3.2. The preview, fitted map and table must all address the same banks.
async function inspectBorderAssignment(task){
  const root=()=>document.querySelector('[data-study="dbscan30"]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,20));
  async function wait(test,label){
    for(let i=0;i<850;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
      if(test())return;
      await tick();
    }
    throw Error(task+' '+label+' '+root()?.innerText.slice(0,240));
  }
  async function click(s){
    await wait(()=>q(s)&&!q(s).disabled,s);
    q(s).click();await tick();
  }
  if(task==='small'){
    await click('[data-density-preset="dbscan50-8"]');
    await click('button[type=submit]');
    await click('[data-db-tab=inspect]');
    await click('[data-border-audit] summary');
  }
  if(task==='reverse')await click('[data-search-order="reverse"]');
  const [selector,n]={
    small:['[data-audit-members]',6],lost:['[data-already-assigned]',2],reverse:['[data-audit-members]',8],
    changed:['[data-all-changed]',2],shared:['[data-all-shared]',5],pair:['[data-ambiguous="256"] [data-contact="10"]',2]
  }[task];
  await click(selector);
  await wait(()=>+root().dataset.count===n&&all('[data-regions]').length===2&&
    all('[data-regions]').every(map=>map.querySelectorAll('[data-selected="true"]').length===n)&&
    all('[data-plane] [data-selected="true"]').length===n,'linked maps');
  const members=+q('[data-audit-members]').dataset.auditMembers;
  const lost=+q('[data-already-assigned]').dataset.alreadyAssigned;
  const {firstCore,numCore}=q('[data-first-core]').dataset;
  const contacts=all('[data-ambiguous]').map(tr=>[+tr.dataset.ambiguous,
    ...Array.from(tr.querySelectorAll('[data-contact]'),b=>[+b.dataset.contact,+b.dataset.distance,b.ariaPressed==='true'])]);
  const preview=q('[data-border-audit] [data-regions]');
  const fitted=all('[data-regions]').find(el=>!el.closest('[data-border-audit]'));
  if(!preview||!fitted||preview===fitted||fitted.querySelectorAll('[data-slot]').length!==261||
      preview.querySelectorAll('[data-slot]').length!==261)throw Error('Expected separate preview and fitted maps');
  const changes=all('[data-border-audit] [data-regions] [data-slot]').filter(el=>
      el.getAttribute('fill')!==fitted.querySelector('[data-slot="'+el.dataset.slot+'"]').getAttribute('fill')).map(el=>+el.dataset.slot);
  preview.scrollIntoView({block:task==='shared'?'start':'center'});
  return {members,lost,firstCore:+firstCore,numCore:+numCore,contacts,changes};
}

async function visitBorderAssignment(h){
  await h.load('ItalyBanks',261);
  await h.open('dbscan30','Clusters');
  const report={passed:true};
  for(const [task,n] of [['small',6],['lost',2],['reverse',8],['changed',2],['shared',5],['pair',2]]){
    report[task]=await h.study(inspectBorderAssignment,task);
    report[task].keys=await h.selected(n);
    if(task==='small'||task==='shared')await h.capture(task);
  }
  await h.close();
  return report;
}
module.exports={visitBorderAssignment};
