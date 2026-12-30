const {selectMapAxes}=require('./thematic-maps.cjs');

async function inspectCoordinateFeatures(task){
  const root=()=>document.querySelector('[data-study=scmeans]');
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
  if(task==='attributes'){
    await change('mode','include');
    await click('[data-ceara-projection]');
    await click('[data-axes127]');
    await click('button[type=submit]');
    await wait(()=>all('[data-profile127]').length===4,'coordinate profiles');
    await click('[data-fragments127] summary');
  }
  const group={attributes:3,x:1,y:1,xy:8}[task];
  const row='[data-profile127="'+task+'"]';
  await click(row+' button');
  const fields=all(row+' td').slice(1).map(cell=>parseFloat(cell.textContent));
  await wait(()=>+q('[data-region-ratio]').textContent===fields[1],'updated map');
  const fragments=all('[data-fragments127] tbody tr').map(tr=>Array.from(tr.querySelectorAll('td')).slice(1).map(c=>+c.textContent));
  const n=fragments[group-1][1];
  await click('[data-group127="'+group+'"]');
  const linked=()=>all('[data-regions]').map(svg=>svg.querySelectorAll('[data-slot][data-selected="true"]').length);
  await wait(()=>+root().dataset.count===n&&linked().length===3&&linked().every(v=>v===n),'maps '+n);
  q('[data-profiles127]').scrollIntoView({block:'start'});
  return {n,group,fields,fragments,linked:linked()};
}
async function visitCoordinateFeatures(h){
  await h.load('Ceara',184);
  await h.toolbar(selectMapAxes);
  await h.open('scmeans','Clusters');
  const result={passed:true};
  for(const task of ['attributes','x','y','xy']){
    const r=await h.study(inspectCoordinateFeatures,task);
    r.keys=await h.selected(r.n);
    if(task==='attributes'||task==='xy')await h.capture(task==='attributes'?'base':'axes');
    result[task]=r;
  }
  return result;
}
module.exports={visitCoordinateFeatures};
