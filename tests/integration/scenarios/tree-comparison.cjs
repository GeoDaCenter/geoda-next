const {selectMapAxes}=require('./thematic-maps.cjs');

async function inspectTreeComparison(task){
  const root=()=>document.querySelector('[data-study=redcap]');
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
  await change('linkage',task);
  await click('button[type=submit]');
  await click('[data-compare123]');
  await wait(()=>q('[data-common123]'),'two cut rules');
  await click(task==='first'?'[data-match123]':'[data-differ123]');
  const n={ward:13,single:23,average:15,complete:11,first:20}[task];
  const highlights=()=>all('[data-regions]').map(svg=>svg.querySelectorAll('[data-slot][data-selected="true"]').length);
  await wait(()=>+root().dataset.count===n&&highlights().length===3&&highlights().every(v=>v===n),'linked '+n);
  q('[data-common123]').scrollIntoView({block:'center'});
  const charts=all('[data-tree123]').map(el=>({name:el.dataset.tree123,ratio:+el.dataset.fit,
    edges:el.querySelectorAll('[data-spanning-tree] line').length,
    shared:el.querySelectorAll('[data-cut123=shared]').length,only:el.querySelectorAll('[data-cut123=other]').length}));
  return {n,highlights:highlights(),charts,disabled:q('[data-differ123]').disabled};
}
async function visitTreeComparison(h){
  await h.load('Ceara',184);
  await h.toolbar(selectMapAxes);
  await h.open('redcap','Clusters');
  const result={passed:true};
  for(const task of ['ward','single','average','complete','first']){
    const r=await h.study(inspectTreeComparison,task);
    r.keys=await h.selected(r.n);
    if(task==='ward'||task==='first')await h.capture(task==='ward'?'ward':'same');
    result[task]=r;
  }
  return result;
}
module.exports={visitTreeComparison};
