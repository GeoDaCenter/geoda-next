const {setTimeMap,webTimeGesture,normalized}=require('../spatial-regimes-ui.cjs');
const {panels}=require('../../reference/averages-chart.json');

// Reuse the two published Oaxaca windows from §7.5. Compare each live
// selection's categorical distribution to its whole-sample counterpart.
async function inspectHistogram(n){
  const root=()=>document.querySelector('[data-study=HISTOGRAM]');
  const q=s=>root()?.querySelector(s),bars=()=>Array.from(root()?.querySelectorAll('tr[data-bin]')||[]);
  async function wait(f){
    for(let i=0;i<640;i++){
      if(f())return;
      await new Promise(resolve=>setTimeout(resolve,20));
    }
    throw Error('Histogram '+n+' '+f+' '+root()?.innerText.slice(-260));
  }
  if(!n){
    await wait(()=>q('select[name=setting]'));
    q('select[name=setting]').value='CATMAX20';
    q('.d19-modal button[type=submit]').click();
    await wait(()=>q('[data-distribution="CATMAX20"]'));
    const category=q('select[aria-label="Histogram Classification"]');
    category.value='unique';
    category.dispatchEvent(new Event('change',{bubbles:true}));
    Array.from(q('.lisa-actions').querySelectorAll('label')).find(el=>el.textContent==='Statistics below bars').querySelector('input').click();
    await wait(()=>bars().length===9);
    q('[data-precision=display]').click();
    await wait(()=>q('.plot-settings input[name=digits]'));
    const digits=q('.plot-settings input[name=digits]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(digits,'2');
    digits.dispatchEvent(new Event('input',{bubbles:true}));
    const fixed=q('input[name=fixedPoint]');
    if(!fixed.checked)fixed.click();
    q('.plot-settings button[type=submit]').click();
    await wait(()=>!q('.plot-settings'));
    return bars().map(r=>+r.dataset.count);
  }
  await wait(()=>+q('canvas[data-layer=fallback]').dataset.selected===n&&
    bars().reduce((k,b)=>k+Number(b.dataset.active),0)===n);
  return bars().map(b=>[+b.dataset.active,b.querySelector('[data-share68]').textContent,
    b.querySelector('[data-expected68]').textContent]);
}

async function driveParallelCoordinates(action){
  const kind=action==='cube'?'3d':'pcp';
  const root=()=>document.querySelector('[data-study="'+kind+'"]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const chart=()=>q('canvas[data-layer=fallback]');
  const tick=()=>new Promise(resolve=>setTimeout(resolve,20));
  async function wait(test){
    for(let i=0;i<600;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
      if(test())return;
      await tick();
    }
    throw Error(action+' '+test+' '+root()?.innerText.slice(-310));
  }
  async function click(s){
    await wait(()=>q(s)?.matches(':enabled'));
    q(s).click();
    await tick();
  }
  async function select(s,v){
    const e=q(s);
    if(e.multiple){
      for(const item of e.options)item.selected=item.value===v;
    }else e.value=v;
    e.dispatchEvent(new Event('change',{bubbles:true}));
    await tick();
  }
  const axes=()=>JSON.parse(chart()?.dataset.axes||'[]');
  const fields=()=>all('select[data-field]').map(el=>el.value);
  const include=()=>all('[aria-label=Include] option').map(el=>el.value);
  const ready=()=>chart()?.dataset.renderer==='webgpu'&&+chart().dataset.visible===570&&q('.m20[aria-busy=false]');
  const menu=async()=>{
    chart().dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true}));
    await wait(()=>q('[data-pcp-stats]'));
  };
  const key=(s,v)=>q(s).dispatchEvent(new KeyboardEvent('keydown',{key:v,bubbles:true,cancelable:true}));
  if(action==='start'){
    await wait(()=>q('[data-variables40=pcp][open]'));
    const initial=['peduc_20','pserv_20','pepov_20','pss_20'];
    if(include().length)throw Error('Expected empty Include');
    if(!q('[data-variable-ok]').disabled)throw Error('Allowed zero axes');
    await select('[aria-label=Exclude]',initial[0]);
    await click('[aria-label="Include selected"]');
    if(!q('[data-variable-ok]').disabled)throw Error('Allowed one axis');
    await select('[aria-label=Exclude]',initial[1]);
    key('[aria-label=Exclude]','ArrowRight');
    await wait(()=>include().length===2);
    const third=all('[aria-label=Exclude] option').find(el=>el.value===initial[2]);
    third.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));
    await wait(()=>include().length===3);
    await select('[aria-label=Exclude]',initial[3]);
    await click('[aria-label="Include selected"]');
    const valid=+q('[data-usable]').dataset.usable;
    await click('[data-variable-ok]');
    await wait(()=>ready()&&axes().length===4);
    await menu();
    await click('[data-precision=pcp]');
    q('[name=digits]').value='2';
    if(!q('[name=fixedPoint]').checked)await click('[name=fixedPoint]');
    await click('dialog button[type=submit]');
    await wait(()=>axes()[0]?.labels[0].includes('5.40,'));
    const original=axes();
    await click('[data-plot-variables]');
    await click('[aria-label="Exclude all"]');
    q('[data-variables40]').dispatchEvent(new Event('cancel',{cancelable:true}));
    await wait(()=>!q('[data-variables40]')&&ready());
    return {initial,valid,original,retained:fields()};
  }
  if(action==='options'){
    await menu();
    await click('[data-pcp-stats]');
    await wait(()=>!axes().length);
    await click('[data-pcp-stats]');
    await click('[data-pcp-axes]');
    await wait(()=>!q('[data-handle]')&&!axes().length);
    await click('[data-pcp-axes]');
    await click('[data-precision=pcp]');
    q('[name=digits]').value='3';
    await click('dialog button[type=submit]');
    await menu();
    await click('[data-pcp-standard]');
    await click('[data-multi-options]');
    await select('select[aria-label="Classification Themes"]','geoquantile');
    const legend=()=>q('[data-multi-class]')?.closest('.m20-legend')?.getAttribute('aria-label');
    await wait(()=>ready()&&legend()==='peduc_20'&&q('[data-handle]'));
    key('[data-handle="0"]','ArrowDown');
    await wait(()=>ready()&&axes()[0]?.name==='pserv_20');
    const afterMove=legend();
    await click('[data-axis68=pepov_20]');
    await wait(()=>ready()&&legend()==='pepov_20');
    return {afterMove,afterClick:legend(),shown:axes(),counts:all('[data-multi-class]').map(b=>+b.dataset.count)};
  }
  if(action==='cube'){
    await wait(()=>q('[data-variable="2"]'));
    for(const [j,v] of ['peduc_20','pserv_20','pepov_20'].entries())await select('[data-variable="'+j+'"]',v);
    await click('[data-variables40][open] [data-variable-ok]');
    await wait(()=>ready()&&+chart().dataset.selected===1);
    return {fields:fields(),selected:+chart().dataset.selected};
  }
  if(action==='low'){
    key('[data-handle="1"]','ArrowUp');
    await wait(()=>ready()&&axes()[0]?.name==='peduc_20');
    await menu();
    await click('[data-pcp-standard]');
    await click('[data-multi-options]');
    await click('[data-plot-variables]');
    await select('[aria-label=Include]','pss_20');
    await click('[aria-label="Exclude selected"]');
    await click('[data-variable-ok]');
    await wait(()=>ready()&&axes().length===3&&axes()[0].values[0]===5.4);
  }
  const el=chart(),r=el.getBoundingClientRect(),x=127,w=el.clientWidth-x-50,y=el.clientHeight-33;
  const low=action==='low',n=low?3:1;
  const [a,b,c,d]=low?[x-3,28,x+w*(7.6-5.4)/(60.9-5.4),32]:[x+w-.16,y,x+w+4,y+3];
  const send=(type,l,t)=>el.dispatchEvent(new PointerEvent('pointer'+type,{pointerId:68,bubbles:true,
    button:0,buttons:type==='up'?0:1,clientX:r.left+l,clientY:r.top+t}));
  send('down',a,b);send('move',c,d);
  await wait(()=>+el.dataset.selected===n);
  send('up',c,d);
  await wait(()=>+el.dataset.selected===n&&el.dataset.brush);
  return {fields:fields(),held:!!el.dataset.brush,selected:n};
}

async function visitParallelCoordinates(h){
  await h.load('Oaxaca',570);
  await h.toolbar(require('./thematic-maps.cjs').selectMapAxes,'ppov_20','c_ptot12');
  const elevation=await h.toolbar(setTimeMap,'ALTID');
  await h.open('HISTOGRAM','Explore');
  const distribution={elevation,bins:await h.study(inspectHistogram,0),regions:[]};
  const pointer=h.mapPointer||webTimeGesture;
  let previous;
  for(const {rectangle,ids} of panels.slice(0,2)){
    const box=rectangle.map(normalized);
    const mid=box[0].map((x,i)=>(x+box[1][i])/2);
    const [start,end]=previous?[previous,mid]:box;
    await pointer('down',start);
    await pointer('move',end);
    const preview=await h.study(inspectHistogram,ids.length);
    await pointer('up',end);
    const keys=await h.selected(ids.length);
    const final=await h.study(inspectHistogram,ids.length);
    if(JSON.stringify(preview)!==JSON.stringify(final))throw Error('Histogram changed on release');
    distribution.regions.push({moving:!!previous,keys,final});
    previous=mid;
  }
  await h.capture('distribution');
  await h.close();
  await h.open('pcp','Explore');
  const ui=action=>h.study(driveParallelCoordinates,action);
  const pcp=await ui('start');
  pcp.options=await ui('options');
  await h.capture('axes');
  pcp.low=await ui('low');
  pcp.low.keys=await h.selected(3);
  await h.capture('lines');
  pcp.high=await ui('high');
  pcp.high.keys=await h.selected(1);
  await h.close();
  await h.open('3d','Explore');
  pcp.cube=await ui('cube');
  pcp.cube.keys=await h.selected(1);
  await h.close();
  return {passed:true,distribution,pcp};
}

module.exports={visitParallelCoordinates,inspectHistogram};
