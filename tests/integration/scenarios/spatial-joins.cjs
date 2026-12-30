async function driveSpatialJoin(step,arg){
  const q=s=>document.querySelector(s), tick=()=>new Promise(r=>setTimeout(r,22));
  const body=()=>q('tbody[data-epoch]');
  const ready=()=>q('#tools-ready')?.dataset.ready==='true';
  const report=()=>q('#join61-review');
  async function wait(test){
    for(let i=0;i<750;i++){
      if(test())return;
      if(q('.tool-error'))throw Error(step+' '+q('.tool-error').innerText);
      await tick();
    }
    throw Error(step+' '+test+' '+q('#tools-ready')?.innerText?.slice(0,320));
  }
  function check(ok,why){if(!ok)throw Error(step+' '+why);}
  async function click(s){
    await wait(()=>q(s)?.matches(':enabled'));
    q(s).scrollIntoView({block:'nearest'});q(s).click();await tick();
  }
  async function set(s,value){
    await wait(()=>q(s)?.matches(':enabled'));
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await tick();await wait(()=>q(s)?.value===value);
  }
  const field=name=>q('button[data-column="'+name+'"]')?.closest('th').dataset.fieldIndex;
  function columns(names){
    return Array.from(body().rows,r=>[r.dataset.key,...names.map(name=>{
      const value=r.querySelector('td[data-cell-index="'+field(name)+'"]')?.title;
      check(value!=null,'Missing '+name);
      return value==='Missing'?null:Number(value);
    })]);
  }
  async function option(s,name){
    await wait(()=>q(s)?.options.length);
    const opt=Array.from(q(s).options).find(o=>o.innerText.includes(name));
    check(opt,s+' missing '+name);
    await set(s,opt.value);
  }
  async function preview(){
    await click('#tools-preview');
    await wait(()=>ready()&&report()&&q('#tools-apply:enabled'));
    report().scrollIntoView({block:'center'});
  }
  function summary(){
    const result={};
    for(const [k,v] of Object.entries(report().dataset))result[k]=Number(v);
    return result;
  }
  if(step==='activate'){
    await option('#layer-active',arg);
    await wait(()=>q('#layer-active').title.includes(arg));
    if(!q('#layer-visible').checked){await click('#layer-visible');await wait(()=>q('#layer-visible').checked);}
    return;
  }
  if(step==='commit'){
    const before=q('tbody[data-preview]').dataset.epoch;
    await click('#tools-apply');
    await wait(()=>body()&&q('#sql-toggle')&&body().dataset.epoch!==before&&
      body().closest('table').ariaBusy==='false'&&field(arg.at(-1))!=null);
    return columns(arg);
  }
  if(step==='preview'){
    await preview();
    check(q('[data-join61-missing="DayTotal"]')?.textContent.includes('(1)'),'missing summary');
    await click('[data-join61-missing="DayTotal"]');
    return summary();
  }
  await wait(()=>q('#join-toggle')&&body()?.closest('table').ariaBusy==='false');
  await click('#join-toggle');await wait(ready);
  if(step==='order'||step==='assign'){
    await option('#join-source','ChicagoCCA');
    await wait(()=>q('#join-aggregate')?.value==='assign');
    if(step==='order'){
      await click('#join61-order');
      check(q('#join-column').disabled,'order mode requires no ID');
      await set('#join-field','RecordNo');
    }else{
      await set('#join-column','area_num_1');
      check(q('#join-field').value==='SA','default assign name');
    }
    await preview();
    check(q('#join-summary').innerText.includes('3 unmatched'),'assignment');
    if(step==='assign')await click('#join61-empty');
    return summary();
  }
  await option('#join-source','Carjackings');
  await wait(()=>q('#join61-count')?.checked);
  if(step==='mixed'){
    await click('#join61-mixed');
    check(q('#tools-preview').disabled,'empty plan');
    for(const [i,[column,op,field]] of [
        ['Month','sum','MonthTotal'],['Month','avg','MonthAvg'],['Day','median','MiddleDay'],
        ['Beat','stddev','BeatSD'],['NullableDay','sum','DayTotal']].entries()){
      await set('#join61-variable',column);await set('#join61-operation',op);
      await click('#join61-add');
      check(q('#join61-add').disabled,'duplicate operation');
      const id='#join61-field-'+i;
      check(q(id).value==='SJ_'+(i+1),'default result name');
      if(i===0){
        await set(id,'SC');
        check(q('#tools-preview').disabled&&q(id).ariaInvalid==='true','collision');
        await click('#join61-remove-0');
        check(!q(id)&&q('#tools-preview').disabled,'remove operation');
        await click('#join61-add');
      }
      await set(id,field);
    }
    return Array.from(document.querySelectorAll('.join61-item input'),i=>i.value);
  }
  check(q('#join-field').value==='SC','default count field');
  await preview();
  if(step==='count')await click('#join61-empty');
  if(step==='overlap'){
    check(q('#join61-warning')?.innerText.includes('counted more than once'),'no warning');
    const target=q('tbody[data-preview] tr[data-key="1026"]');
    check(target&&target.cells[1].innerText==='74','duplicated area');
    target.click();
  }
  return summary();
}

async function visitSpatialJoins(h){
  const result={passed:true};
  await h.load('Join61',1412,'gdan');
  const run=(...args)=>h.table(driveSpatialJoin,...args);
  result.record=await run('order');
  await run('commit',['RecordNo']);
  result.assignment=await run('assign');
  result.unmatched=await h.selected(3);
  result.order=await run('commit',['RecordNo','SA']);
  await h.capture('pointjoin');
  await h.toolbar(driveSpatialJoin,'activate','ChicagoCCA');
  result.count=await run('count');
  result.empty=await h.selected(2);
  await run('commit',['SC']);
  result.fields=await run('mixed');
  await h.capture('operations');
  result.summary=await run('preview');
  result.missing=await h.selected(1);
  await h.capture('groupjoin');
  result.values=await run('commit',['SC',...result.fields]);
  result.after=await h.selected(1);
  await h.toolbar(driveSpatialJoin,'activate','ChicagoOverlap');
  result.overlap=await run('overlap');
  result.duplicate=await h.selected(1);
  await h.capture('repeatjoin');
  return result;
}
module.exports={visitSpatialJoins};
