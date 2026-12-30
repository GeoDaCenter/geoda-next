const {selectMapAxes}=require('./thematic-maps.cjs');
async function inspectClusterConnectivity(task){
  const root=()=>document.querySelector('[data-study="validity22"],[data-study="match22"]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,22));
  async function wait(test,label){
    for(let i=0;i<4000;i++){
      const error=q('[role=alert]')?.textContent;
      if(error)throw Error(task+' · '+error);
      if(test())return;
      await tick();
    }
    throw Error(task+' · '+label+' '+JSON.stringify([root()?.dataset.count,all('[data-regions]').map(e=>e.querySelectorAll('[data-selected=true]').length),all('[data-stop]').length,all('[data-compare]').slice(0,8).map(e=>e.title),q('[data-connect-group]')?.innerText])+' '+root()?.innerText.slice(-220));
  }
  async function click(s){
    await wait(()=>q(s)&&!q(s).disabled,s);
    q(s).click();
    await tick();
  }
  const brush=n=>wait(()=>+root().dataset.count===n&&all('[data-regions]').length===3&&
    all('[data-regions]').every(e=>e.querySelectorAll('[data-selected="true"]').length===n),'maps '+n);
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
    const more=['skater','schc','redcap','field:SAazp','field:SAinit','field:SAmaxp'];
    for(const opt of input.options)opt.selected=more.includes(opt.value);
    input.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>input.selectedOptions.length===6,'three zoning columns');

    await click('[data-inspect-paths]');
    await click('button[type=submit]');
    await wait(()=>q('[data-connectivity]')&&all('[data-slot]').length===552&&q('[data-ari]'),'three linked maps');
    // Table indicators appear before computed solutions in the picker.
    // Key the matrix by the textbook order used in the independent reference.
    const index=[0,1,...Array.from(input.selectedOptions,o=>2+more.indexOf(o.value))];
    const rank=()=>all('[data-rank-row]').map(e=>[index[e.dataset.rankRow],+e.dataset.score]);
    const ranks={ratio:rank()};
    for(const name of ['entropy','simpson','fit']){
      await click('[data-rank="'+name+'"]');
      ranks[name]=rank();
    }
    const read=()=>Object.fromEntries(all('[data-compare]').map(b=>[
      b.dataset.compare.split('-').map(i=>index[i]).sort((a,b)=>a-b).join('-'),+b.dataset.agreement]));
    const ari=read();
    await click('[data-index=nid]');
    const nid=read();
    await click('[data-inspect="1"]');
    await wait(()=>all('[data-fragment]').length===9,'Ward subclusters');
    const sizes=all('[data-fragment]').map(e=>+e.dataset.size),largest=sizes.indexOf(Math.max(...sizes)),n=sizes[largest];
    await click('[data-fragment="'+largest+'"]');
    await brush(n);
    q('[data-connectivity]').scrollIntoView({block:'start'});
    return {ranks,ari,nid,sizes,largest,n};
  }
  if(task==='route'){
    await click('[data-inspect="3"]');
    await wait(()=>all('[data-stop]').length===24,'AZP-init diameter');
    const route=q('[data-route]').dataset.route.split(',').map(Number);
    await click('[data-trace]');
    await brush(route.length);
    q('[data-connect-map]').scrollIntoView({block:'start'});
    return {route,n:route.length,steps:+q('[data-route]').dataset.steps};
  }
  await click('[data-step="23"]');
  await brush(1);
  const slot=+q('[data-connect-map] [data-selected="true"]').dataset.slot;
  const select=q('[data-connect-group]');
  const single=Array.from(select.options).find(o=>o.text.includes('(1)'));
  select.value=single.value;
  select.dispatchEvent(new Event('change',{bubbles:true}));
  await wait(()=>all('[data-stop]').length===1&&+q('[data-route]').dataset.steps===0,'singleton');
  return {slot,n:1,single:+single.value,singleSlot:+q('[data-route]').dataset.route};
}
async function visitClusterConnectivity(h){
  await h.load('Valid95',184,'gdan');
  await h.toolbar(selectMapAxes);
  await h.open('validity22','Clusters');
  const result={passed:true};
  for(const task of ['matrix','route','end']){
    const item=await h.study(inspectClusterConnectivity,task);
    item.keys=await h.selected(item.n);
    if(task!=='end')await h.capture(task);
    result[task]=item;
  }
  await h.close();
  return result;
}
module.exports={visitClusterConnectivity};
