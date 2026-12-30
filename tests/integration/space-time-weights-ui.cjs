// Round-trip files via the actual load input in both browser and desktop.
// No platform file dialog is opened by this test.
async function exerciseWeightsFile(){
  const root=()=>document.querySelector('[data-study=weights22]');
  const q=s=>root()?.querySelector(s);
  const tick=()=>new Promise(r=>setTimeout(r,22));
  async function wait(fn,label){
    for(let t=0;t<640;t++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
      if(fn())return;
      await tick();
    }
    throw Error('Weights file '+label+' '+root()?.innerText.slice(-235));
  }
  async function click(s){
    await wait(()=>q(s)?.matches(':enabled'),s);
    q(s).click();await tick();
  }
  const select='#weights22-active';
  async function view(name){
    await wait(()=>q(select)?.matches(':enabled'),'active');
    const el=q(select);
    if(el.value!==name){
      el.value=name;el.dispatchEvent(new Event('change',{bubbles:true}));
    }
    await wait(()=>q('.wm22')?.dataset.weights===name&&q(select)?.value===name,'choose '+name);
    await click('#weights32-view');
    await wait(()=>q('#weights32-contents'),'contents');
    return q('#weights32-contents').value;
  }
  const report={};
  for(const [name,format,n] of [['id_m','gwt',1566],['id_km','gwt',1566],['epa','kwt',2088]]){
    const text=await view(name);
    const lines=text.trimEnd().split('\n');
    const header=lines.shift();
    if(!/^0 261 .+ idd$/.test(header)||lines.length!==n)throw Error('Unexpected '+name+' header or size');
    const value=Number(q('[data-weights32-target="95"] td:nth-child(2)').textContent);
    if(name==='epa'){
      if(+value.toFixed(3)!==.123||+q('[data-weights32-target="1"] td:nth-child(2)').textContent!==.75||
        +q('[data-weights32-target="249"] td:nth-child(2)').textContent!==0)throw Error('Kernel edges');
    }else if(Math.abs(value-(name==='id_m'?1:1000)/49615.6221209855)>1e-11)throw Error('Distance units');
    await click('#weights32-close');
    const input=q('input[type=file][accept*=".gwt"]');
    const dt=new DataTransfer(),copy='read_'+name;
    dt.items.add(new File([text],copy+'.'+format));
    input.files=dt.files;
    input.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('.wm22').dataset.weights===copy,'load '+copy);
    if(await view(copy)!==text)throw Error('Changed on readback '+name);
    report[name]={value,n,header};
    if(name==='epa'){
      await click('#weights32-neighbors');
      await wait(()=>+root().dataset.count===7,'KWT neighbors');
    }else await click('#weights32-close');
  }
  return report;
}
async function exerciseBlockWeights(){
  const q=s=>document.querySelector('[data-study=timeEditor] '+s);
  async function wait(test){
    for(let i=0;i<600;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
      if(test())return;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Space-time weights '+test);
  }
  await wait(()=>q('[data-space32] summary'));
  q('[data-space32] summary').click();
  q('#space32-read').click();
  const rows=[];
  for(let period=0;period<3;period++){
    const id=period*570+1,sel='[data-space32-id="'+id+'"]';
    if(period)q('[data-space32-block="'+period+'"]').click();
    await wait(()=>q(sel));
    const links=q(sel).dataset.space32Neighbors.split(',').map(Number);
    if(links.map(v=>v-period*570).join()!=='177,178,218,264,298,362')throw Error('Wrong block '+id);
    rows.push({id,links});
    if(period===1)q('#space32-neighbors').click();
  }
  return rows;
}
async function visitSpaceTimeWeights(h){
  await h.load('Weights32Italy',261,'gdan');
  await h.open('weights22','Tools');
  const result=await h.study(exerciseWeightsFile);
  const kernel=await h.selected(7);
  await h.capture('weightsFile32');
  await h.close();
  await h.load('Weights32Oaxaca',570,'gdan');
  await h.open('timeEditor','Time');
  const blocks=await h.study(exerciseBlockWeights);
  const keys=await h.selected(6);
  await h.capture('spaceTime32');
  await h.close();
  return {passed:true,result,kernel,blocks,keys};
}
module.exports={visitSpaceTimeWeights};
