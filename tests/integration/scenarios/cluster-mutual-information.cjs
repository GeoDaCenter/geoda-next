const {selectMapAxes}=require('./thematic-maps.cjs');
async function inspectMutualInformation(task){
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
    throw Error(task+' · '+label+' '+root()?.innerText.slice(-220));
  }
  async function click(s){
    await wait(()=>q(s)&&!q(s).disabled,s);
    q(s).click();
    await tick();
  }
  const [group,cell,label]=task.split('/');
  const first=group==='kmeans',g=first?1:3,h=first?1:4;
  if(label==='row'){
    for(const [name,value] of [['origin',group],['target',cell]]){
      const s='[data-regional-setting="'+name+'"]';
      await wait(()=>q(s)&&!q(s).disabled,s);
      q(s).value=value;
      q(s).dispatchEvent(new Event('change',{bubbles:true}));await tick();
    }
    await click('button[type=submit]');
    await click('[data-table139] summary');
    await wait(()=>all('[data-intersect139]').length===144,'12 by 12');
    await click('[data-origin139="'+g+'"]');
  }
  if(label==='cell')await click('[data-intersect139="'+g+'-'+h+'"]');
  if(label==='low')await click('[data-min139]');
  const n=(first?{row:31,cell:21,low:4}:{row:21,cell:16,low:2})[label];
  const painted=()=>all('[data-regions]').map(el=>el.querySelectorAll('[data-slot][data-selected="true"]').length);
  await wait(()=>+root().dataset.count===n&&painted().length===2&&painted().every(v=>v===n),'linked '+n);
  const read=()=>({observed:+q('[data-observed139]').textContent,expected:+q('[data-expected139]').textContent,
    term:+q('[data-term139]').textContent,mi:+q('[data-info139]').textContent,nid:+q('[data-distance139]').textContent});
  const data={n,painted:painted()};
  if(label!=='row'){
    data.at=q('[data-intersect139][aria-pressed=true]').dataset.intersect139;
    data.nats=read();
    await click('[data-unit-choice139="1"]');
    await wait(()=>q('[data-unit139=bits]'),'bits');
    data.bits=read();
    await click('[data-unit-choice139="0"]');
    await wait(()=>q('[data-unit139=nats]'),'nats');
  }
  q('[data-table139]').scrollIntoView({block:'start'});
  return data;
}
async function visitClusterMutualInformation(h){
  await h.load('Ceara',184);
  await h.toolbar(selectMapAxes);
  await h.open('validity22','Clusters');
  const result={passed:true};
  for(const name of ['kmeans-skater','schc-redcap']){
    const entries=[];
    for(const label of ['row','cell','low']){
      const r=await h.study(inspectMutualInformation,name.replace('-','/')+'/'+label);
      r.keys=await h.selected(r.n);
      if(name==='kmeans-skater'&&label==='low')await h.capture('negative');
      if(name==='schc-redcap'&&label==='cell')await h.capture('match');
      entries.push(r);
    }
    result[name]=entries;
  }
  return result;
}
module.exports={visitClusterMutualInformation};
