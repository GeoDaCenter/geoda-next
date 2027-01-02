const {selectMapAxes}=require('./scenarios/thematic-maps.cjs');
const {selectionAction}=require('./drive-selection.cjs');

// Self-contained so the same function executes in Electron and the browser.
async function exerciseWeightsManager(step){
const views={six:'histogram',distribution:'histogram',largest:'histogram',hover:'map',edges:'graph'};
const matrix=step==='distribution'?'ceara_r':'ceara_q';
const root=()=>document.querySelector(views[step]?'.wm22[data-standalone='+views[step]+'][data-weights='+matrix+']':'.wm22:not([data-standalone])')?.closest('[data-study=weights22]');
const q=s=>root()?.querySelector(s);
const all=s=>Array.from(root()?.querySelectorAll(s)??[]);
const check=(pass,name)=>{if(!pass)throw Error(name)};
const pause=()=>new Promise(r=>setTimeout(r,20));
const stage=[];
async function wait(test,name){
  for(let i=0;i<550;i++){
    const error=q('[role=alert]')?.textContent;
    if(error)throw Error(name+' · '+error);
    if(test())return;
    await pause();
  }
  throw Error('Timeout '+name+' '+JSON.stringify(stage)+' '+(q('.wm22')?.innerText||'').slice(0,260));
}
async function click(sel){
  await wait(()=>q(sel)&&!q(sel).disabled,sel);
  q(sel).scrollIntoView({block:'nearest'});
  await pause();q(sel).click();await pause();
}

async function set(sel,value){
  await wait(()=>q(sel),sel);
  const el=q(sel);
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
  el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
  await wait(()=>q(sel)?.value===value,sel+' = '+value);
  await pause();
}
function pointer(el,event,x,y,extra={}){
  const r=el.getBoundingClientRect();
  el.dispatchEvent(new PointerEvent('pointer'+event,{pointerId:72,bubbles:true,button:0,
    buttons:event==='up'?0:1,clientX:r.left+x,clientY:r.top+y,...extra}));
}


  const summary=[];
  const count=()=>Number(root()?.dataset.count);
  const linked=n=>wait(()=>count()===n,'shared selection '+n);
  async function verify(name,mean){
    await wait(()=>q('.wm22')?.dataset.weights===name&&q('[data-property="Mean neighbors"]')?.textContent===mean,'properties '+name);
    check(q('.wm22').dataset.active===name,'active matrix');
    summary.push([name,mean]);
  }
  async function save(name,mean){
    await set('#weights22-name',name);
    await click('#weights22-create');
    await verify(name,mean);
  }

  if(step==='create'){
    if(!q('#weights22-id'))await click('#weights22-new');
    await set('#weights22-id','code7');
    await click('#weights22-rook');
    await save('ceara_r','5.09');
    await click('#weights22-new');
    await click('#weights22-queen');
    await save('ceara_q','5.43');
    await click('#weights22-histogram');
  }else if(step==='six'||step==='largest'){
    const bar='[data-degree="'+(step==='six'?6:13)+'"] rect';
    await wait(()=>q(bar),bar);
    pointer(q(bar),'down',2,2);pointer(q(bar),'up',2,2);
    await linked(step==='six'?36:2);
    return count();
  }else if(step==='rook'){
    await set('#weights22-active','ceara_r');
    await verify('ceara_r','5.09');
    await click('#weights22-histogram');
  }else if(step==='distribution'){
    await wait(()=>q('[data-degree="6"]'),'Rook histogram');
    const distribution=[4,5,6].map(n=>+q('[data-degree="'+n+'"]').dataset.selected);
    check(distribution.join()==='2,12,22','Rook degree distribution '+distribution);
    return distribution;
  }else if(step==='queen'){
    await set('#weights22-active','ceara_q');
    await verify('ceara_q','5.43');
    await click('#weights22-map');
    await click('#weights22-graph');
  }else if(step==='hover'){
    await wait(()=>q('path[data-slot]'),'map');
    const santa=all('path[data-slot]').find(p=>p.textContent.startsWith('2312205 '));
    check(santa,'Santa Quitéria geometry');
    pointer(santa,'move',1,1,{buttons:0});
    await linked(1);
    await wait(()=>all('path[data-related=true]').length===13,'hover neighbors');
    pointer(santa,'down',1,1);pointer(santa,'up',1,1);
    await linked(1);
    return count();
  }else if(step==='edges'){
    await click('[data-lisa-trigger]');
    await click('[data-submenu=Connectivity]');
    await click('[data-connect=showNeighbors]');
    await wait(()=>all('circle[data-related=true]').length===13,'graph');
    await set('[data-connect=thickness]','strong');
    await click('[data-connect=hideMap]');
    check(!q('path[data-slot]')&&all('circle[data-slot]').length===184,'Hide Map');
    return all('circle[data-related=true]').length;
  }else if(step==='order'){
    await click('#weights22-new');
    await set('#weights22-order','2');
    await save('ceara_q2','12.07');
    await click('#weights22-new');
    await click('#weights22-lower');
    await save('ceara_q2i','17.5');
    await set('#weights22-active','ceara_q');
    await verify('ceara_q','5.43');
  }
  return summary;
}
async function expandWeightsManager(finalize){
  const button=document.querySelector('#selection-neighbors');
  if(!button || button.disabled || document.querySelector('#selection-weights')?.value!=='ceara_q')
    throw Error('Expected active Queen matrix in Selection Tool.');
  button.click();
  await new Promise(r=>setTimeout(r,100));
  for(let i=0;i<500;i++){
    const error=document.querySelector('#selection-tool [role=alert]');
    if(error)throw Error(error.innerText);
    if(document.querySelector('#selection-tool')?.dataset.ready==='true'){
      if(finalize)document.querySelector('#selection-close').click();
      return;
    }
    await new Promise(r=>setTimeout(r,20));
  }
  throw Error('Add Neighbors to Selection');
}
async function visitWeightsManager(h){
  await h.load('Ceara',184);
  await h.toolbar(selectMapAxes);
  await h.open('weights22','Tools');
  const manager=step=>h.study(exerciseWeightsManager,step);
  const plot=(view,step,name='ceara_q')=>h.connectivity(view,name,exerciseWeightsManager,step);
  const summary=await manager('create');
  await plot('histogram','six');
  summary.push(...await manager('rook'));
  const distribution=await plot('histogram','distribution','ceara_r');
  summary.push(...await manager('queen'));
  await plot('histogram','largest');
  const linked=await plot('map','hover');
  const related=await plot('graph','edges');
  summary.push(...await manager('order'));
  const report={passed:true,summary,distribution,linked,related};
  report.focus=await h.selected(1);
  if(String(report.focus[0])!=='2312205'||report.related!==13)throw Error('Santa Quitéria selection');
  await h.capture('connectivity');
  await h.table(selectionAction,'button');
  await h.table(expandWeightsManager,false);
  report.first=(await h.selected(14)).length;
  await h.table(expandWeightsManager,true);
  report.second=(await h.selected(40)).length;
  await h.close();
  return report;
}
module.exports={visitWeightsManager,exerciseWeightsManager};
