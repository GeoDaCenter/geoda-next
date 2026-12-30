// Vol I Chapter 11. The same event sequence runs inside each host.
async function exerciseDistanceWeights(part){
  const q=s=>document.querySelector('.wm22 '+s);
  const root=()=>document.querySelector('.wm22');
  const tick=()=>new Promise(r=>setTimeout(r,20));
  async function wait(check,key){
    for(let i=0;i<550;i++){
      if(q('[role=alert]'))throw Error(key+' '+q('[role=alert]').textContent);
      if(check())return;
      await tick();
    }
    throw Error(key+' '+root()?.innerText.slice(0,380));
  }
  async function set(sel,value){
    await wait(()=>q(sel)?.matches(':enabled'),sel);
    const e=q(sel);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e),'value').set.call(e,String(value));
    e.dispatchEvent(new Event(e.tagName==='INPUT'?'input':'change',{bubbles:true}));
    await tick();
    if(q(sel)?.value!==String(value))throw Error('Could not set '+sel+' to '+value);
  }
  async function click(id){
    await wait(()=>q(id)?.matches(':enabled'),id);
    q(id).click();
    await tick();
  }
  const prop=name=>q('[data-property="'+name+'"]')?.textContent;
  async function save(name,links){
    await set('#weights22-name',name);
    await click('#weights22-create');
    if(name==='italy_d73')await click('#threshold120-yes');
    await wait(()=>root().dataset.active===name&&root().dataset.weights===name&&prop('Links'),name);
    if(+prop('Links')!==links||prop('ID variable')!=='idd')throw Error(name+' '+root().innerText);
    return {links,isolates:+prop('Isolates'),density:prop('Non-zero'),symmetric:prop('Symmetric')};
  }
  async function coordinates(method){
    if(!q('#weights22-id'))await click('#weights22-new');
    await set('#weights22-id','idd');
    await click('#weights22-distance');
    await set('#distance22-method',method);
    await set('#distance22-source','xy');
    await wait(()=>+q('[data-threshold]')?.dataset.threshold>124659,'max-min');
    return +q('[data-threshold]').dataset.threshold;
  }
  if(part==='band'){
    const threshold=await coordinates('band');
    await set('#distance22-threshold',73000);
    await wait(()=>q('.d22-info .d22-notice'),'isolate warning');
    await click('#weights22-preview');
    await wait(()=>root().dataset.preview==='true'&&q('[data-degree="0"]')?.dataset.n==='2','preview');
    const band=await save('italy_d73',5358);
    const bar=q('[data-degree="0"] rect');
    const r=bar.getBoundingClientRect();
    for(const ev of ['down','up'])
      bar.dispatchEvent(new PointerEvent('pointer'+ev,{pointerId:21,bubbles:true,button:0,
        buttons:ev==='up'?0:1,clientX:r.left+r.width/2,clientY:r.top+r.height/2}));
    await wait(()=>q('[data-degree="0"]')?.dataset.selected==='2','select isolates');
    return {threshold,band};
  }
  await click('#weights22-new');
  await coordinates('knn');
  await set('[aria-label="Number of neighbors"]',6);
  const knn=await save('italy_k6',1566);
  const combined={};
  for(const [method,n] of [['intersection',1509],['union',5415],['inclusive',1954],['mutual',1178]]){
    await click('#weights22-new');
    await click('#weights22-distance');
    await set('#distance22-method',method);
    await set('[aria-label="First weights"]','italy_k6');
    if(q('[aria-label="Second weights"]'))await set('[aria-label="Second weights"]','italy_d73');
    combined[method]=await save('italy_'+method,n);
  }
  return {knn,combined};
}

async function visitDistanceWeights(h){
  await h.load('ItalyBanks',261);
  await h.open('weights22','Tools');
  const r=await h.study(exerciseDistanceWeights,'band');
  r.selected=await h.selected(2);
  if(r.selected.join()!=='269,287')throw Error('Wrong isolates '+r.selected);
  await h.capture('distance');
  Object.assign(r,await h.study(exerciseDistanceWeights,'combine'));
  await h.capture('mutual');
  await h.close();
  return r;
}
module.exports={visitDistanceWeights};
