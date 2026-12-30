const {selectMapAxes}=require('./thematic-maps.cjs');

async function inspectTreeCutOptions(task){
  const root=()=>document.querySelector('[data-study=skater]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,20));
  async function wait(test,label){
    for(let i=0;i<1100;i++){
      const error=q('[role=alert]')?.textContent;
      if(error)throw Error(task+' · '+error);
      if(test())return;
      await tick();
    }
    throw Error(task+' · '+label+' '+root()?.innerText.slice(-180));
  }
  async function click(s){
    await wait(()=>q(s)&&!q(s).disabled,s);
    q(s).click();
    await tick();
  }
  async function set(s,v){
    await wait(()=>q(s)&&!q(s).disabled,s);
    const input=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input),'value').set.call(input,v);
    input.dispatchEvent(new Event(input.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await tick();
    await wait(()=>q(s)?.value===v,s+' '+v);
  }
  const change=(key,v)=>set('[data-regional-setting="'+key+'"]',String(v));
  const k=Number(task.slice(-2));
  if(task==='size12')await change('minSize',10);
  if(task==='pop07'){
    await change('minSize',1);
    await click('[aria-label="Minimum Bound"]');
    await change('boundField','pop');
    await change('bound',845238);
  }
  await change('k',k);
  await click('button[type=submit]');
  await click('[data-inspect119]');
  await wait(()=>q('[data-focus119]'),'focused edge');
  await set('[data-edge119]','1');
  await set('[data-edge119]','0');
  const box=q('[data-cuts119]');
  const {cuts119:eligibleCutCount,blocked,edge}=box.dataset;
  const sides=all('[data-cuts119] tbody tr').map(el=>['count','sum','short','deficit'].map(k=>+el.dataset[k]));
  const n=sides[0][0];
  await click('[data-child119="0"]');
  await wait(()=>+root().dataset.count===n&&all('[data-regions] [data-slot][data-selected="true"]').length===n,'side preview');
  box.scrollIntoView({block:'start'});
  return {n,sides,edge:edge.split(',').map(Number),eligible:+eligibleCutCount,blocked:+blocked,
    focus:all('[data-focus119]').length,k:all('[data-regional-group]').length,
    shortfall:!!q('[data-region-shortfall]'),ratio:+q('[data-region-ratio]').textContent};
}
async function visitTreeCutOptions(h){
  await h.load('Ceara',184);
  await h.toolbar(selectMapAxes);
  await h.open('skater','Clusters');
  const result={passed:true};
  for(const task of ['size12','size14','size15','pop07']){
    const r=await h.study(inspectTreeCutOptions,task);
    r.keys=await h.selected(r.n);
    if(task==='size15'||task==='pop07')await h.capture(task==='size15'?'size':'pop');
    result[task]=r;
  }
  return result;
}
module.exports={visitTreeCutOptions};
