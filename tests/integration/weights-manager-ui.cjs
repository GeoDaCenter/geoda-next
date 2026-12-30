const {selectMapAxes}=require('./scenarios/thematic-maps.cjs');
const {selectionAction}=require('./drive-selection.cjs');

// Self-contained so the same function executes in Electron and the browser.
async function exerciseWeightsManager(){
const q=s=>document.querySelector(s);
const all=s=>Array.from(document.querySelectorAll(s));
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
  const count=()=>Number(q('[data-study=weights22]')?.dataset.count);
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

  if(!q('#weights22-id'))await click('#weights22-new');
  await set('#weights22-id','code7');
  await click('#weights22-rook');
  await save('ceara_r','5.09');
  await click('#weights22-new');
  await click('#weights22-queen');
  await save('ceara_q','5.43');
  async function bin(n){
    const bar=q('[data-degree="'+n+'"] rect');
    pointer(bar,'down',2,2);pointer(bar,'up',2,2);
  }
  await bin(6);
  await linked(36);
  await set('#weights22-active','ceara_r');
  await verify('ceara_r','5.09');
  const distribution=[4,5,6].map(n=>+q('[data-degree="'+n+'"]').dataset.selected);
  check(distribution.join()==='2,12,22','Rook degree distribution '+distribution);
  await set('#weights22-active','ceara_q');
  await verify('ceara_q','5.43');
  await bin(13);
  await linked(2);
  await click('#weights22-map');
  const santa=all('.wm22 path[data-slot]').find(p=>p.textContent.startsWith('2312205 '));
  check(santa,'Santa Quitéria geometry');
  pointer(santa,'move',1,1,{buttons:0});
  await linked(1);
  await wait(()=>all('.wm22 path[data-related=true]').length===13,'hover neighbors');
  pointer(santa,'down',1,1);pointer(santa,'up',1,1);
  await linked(1);
  await click('#weights22-graph');
  await wait(()=>all('.wm22 circle[data-related=true]').length===13,'graph');
  await set('.wm22 [aria-label="Edge thickness"]','2');
  await click('.wm22 .wm-tools label:nth-of-type(5) input');
  check(all('.wm22 path[data-slot]').length===0&&all('.wm22 circle').length===184,'Hide Map');

  await click('#weights22-new');
  await set('#weights22-order','2');
  await save('ceara_q2','12.07');
  await click('#weights22-new');
  await click('#weights22-lower');
  await save('ceara_q2i','17.5');
  await set('#weights22-active','ceara_q');
  await verify('ceara_q','5.43');

  return {passed:true,summary,distribution,linked:count(),related:all('.wm22 circle[data-related=true]').length};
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
  const report=await h.study(exerciseWeightsManager);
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
