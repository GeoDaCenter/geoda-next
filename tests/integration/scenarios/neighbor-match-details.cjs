async function inspectNeighborMatch(step,argument){
  const root=()=>document.querySelector(step==='linked'?'[data-study=mapOutput]':'[data-study=neighborMatch]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const tick=()=>new Promise(r=>setTimeout(r,25));
  async function wait(f){
    for(let i=0;i<1300;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
      if(f())return;
      await tick();
    }
    throw Error(step+' waiting for '+f+' '+root()?.textContent.slice(-240));
  }
  async function click(s){
    await wait(()=>q(s)?.matches(':enabled'));
    q(s).click();await tick();
  }
  const graph=()=>all('[data-match-graph]').map(el=>({
    type:el.dataset.matchGraph,slots:Array.from(el.querySelectorAll('path[data-marked=true]'),p=>+p.dataset.slot)}));
  async function select(key,n){
    await click('[data-group84="'+key+'"]');
    await wait(()=>graph().length===1&&graph().every(m=>m.slots.length===n));
    return graph();
  }
  if(step==='linked'){
    const cores=()=>all('[data-match-graph=geary] [data-group]').filter(el=>+el.dataset.group>0).map(el=>+el.dataset.slot);
    await wait(()=>graph().length===1&&graph()[0].slots.length===argument.selected&&cores().length===argument.cores);
    return {map:graph()[0],cores:cores()};
  }
  if(step==='adjust')return click('#bound84');
  if(step==='open'){
    await wait(()=>q('#lisa28-fields'));
    if(q('#lisa28-fields [data-clear-variables]:enabled'))await click('#lisa28-fields [data-clear-variables]');
    for(const name of ['ChldPvt14','EP_CROWD','EP_UNINSUR'])await click('#lisa28-fields input[value="'+name+'"]');
    const epsg=q('#lisa28-epsg');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(epsg,'3435');
    epsg.dispatchEvent(new Event('input',{bubbles:true}));await tick();
    await click('#neighbor28-run');await click('#neighbor28-preview');
    await click('#neighbor28-select');
    await wait(()=>+root().dataset.count===10);
    const compare=q('#compare84');
    compare.value='gearyMulti';
    compare.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('#perms84'));
    const e=q('#perms84');
    e.value='99999';e.dispatchEvent(new Event('change',{bubbles:true}));
    await tick();
    if(!q('#bound84').checked)await click('#bound84');
    await click('#geary84');
    await wait(()=>q('[data-cut84]')&&graph().length===1);
    const bound=+q('[data-cut84]').dataset.cut84;
    const sizes=Object.fromEntries(all('[data-group84]').map(b=>[b.dataset.group84,+b.dataset.size]));
    return {bound,sizes,views:graph()};
  }
  if(step==='details'){
    await click('[data-inspect84="'+argument+'"]');
    await wait(()=>q('.nm-details84')&&+root().dataset.count===1);
    const rows=all('.nm-details84 tbody tr').map(t=>({
      i:+t.dataset.slot84,geo:+t.dataset.dist84,sq:+t.dataset.squared84,
      ranks:[1,2].map(k=>t.cells[k].dataset.member==='true'?+t.cells[k].textContent:null),id:t.cells[0].textContent}));
    return {slot:argument,rows,geary:+q('[data-geary84]').dataset.geary84,
      lines:all('line[data-link84]').map(e=>e.dataset.link84),
      means:all('.nm-values84 b').map(e=>+e.textContent)};
  }
  if(step==='pair'){
    const rows=all('tr[data-slot84]').filter(r=>r.cells[1].dataset.member==='false');
    rows.sort((a,b)=>+b.dataset.dist84- +a.dataset.dist84);
    const target=rows[0];
    target.querySelector('button').click();
    await wait(()=>+root().dataset.count===2 && graph()[0].slots.length===2);
    return {slot:+target.dataset.slot84,views:graph()};
  }
  if(step==='reset'){
    await click('.nm-details84 header button');
    await wait(()=>graph().length===1&&!q('.nm-details84'));
    return true;
  }
  return select(step,argument);
}
async function visitNeighborMatchDetails(h){
  await h.load('ChicagoSDOH',791);
  await h.open('neighborMatch','Space');
  const ui=(step,arg=null)=>h.study(inspectNeighborMatch,step,arg);
  const compare=await ui('open');
  async function linked(selected,cores=23){
    if(h.attached)await h.attached('mapOutput');
    try{return await ui('linked',{selected,cores})}
    finally{if(h.attached)await h.attached('neighborMatch')}
  }
  compare.keys=await h.selected(10);
  const initial=await linked(10);
  compare.views.push(initial.map);
  compare.cores=initial.cores;
  await ui('adjust');
  compare.unadjusted=(await linked(10,344)).cores.length;
  await ui('adjust');
  await linked(10);
  await h.capture('intersection');
  for(const [k,n] of [['both',6],['geary',17],['only',4]]){
    compare[k]={views:[...await ui(k,n),(await linked(n)).map],keys:await h.selected(n)};
  }
  await h.capture('exceptions');
  const details=[];
  for(const slot of compare.only.views[0].slots){
    const row=await ui('details',slot);
    row.keys=await h.selected(1);
    const pair=await ui('pair');
    pair.keys=await h.selected(2);
    details.push({...row,pair});
    if(slot===285)await h.capture('neighbors');
    await ui('reset');
    await ui('only',4);
    await h.selected(4);
  }
  await h.close();
  return {passed:true,compare,details};
}
module.exports={visitNeighborMatchDetails};
