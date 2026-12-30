// Enter every Bivariate operator through the same calculator as Fig. 2.21.
async function driveResultColumn(step){
  const q=s=>document.querySelector(s),tick=()=>new Promise(r=>setTimeout(r,22));
  const body=()=>q('tbody[data-epoch]');
  async function wait(ok){
    for(let i=0;i<700;i++){if(ok())return;await tick();}
    throw Error(step+' '+ok+' '+q('[role=alert]')?.innerText+' '+document.body.innerText.slice(-180));
  }
  async function click(s){
    await wait(()=>q(s)?.matches(':enabled'));
    const el=q(s);el.scrollIntoView({block:'nearest'});el.click();await tick();
  }
  async function set(s,value){
    await wait(()=>q(s)?.matches(':enabled'));
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));await tick();
    if(q(s)?.value!==value||q('#tools-apply:enabled'))throw Error('Stale '+s+' '+value);
  }
  async function prepare(field){
    await click('#calculator-toggle');
    await wait(()=>q('#tools-ready[data-ready=true][data-tool=calculate]'));
    await click('#calc-add');
    await set('#calc-field',field);
    await click('#calc-bivariate');
    await set('#calc-x','TOT_POP');
    await set('#calc-y','2010_POP');
  }
  async function calculate(op){
    await set('#calc-operation',op);
    await click('#tools-preview');
    await wait(()=>q('#tools-apply:enabled')&&q('[data-preview]')?.rows.length===77);
    return Array.from(q('[data-preview]').rows,r=>[r.dataset.key,Number(r.cells[1].textContent)]);
  }
  const field=name=>q('button[data-column="'+name+'"]')?.closest('th').dataset.fieldIndex;
  const cell=(name,i=0)=>body().rows[i]?.querySelector('td[data-cell-index="'+field(name)+'"]');
  const ready=()=>body()?.rows.length===77&&body().closest('table').ariaBusy==='false';
  if(step==='start'){
    await wait(ready);
    body().rows[0].click();
    await wait(()=>body().rows[0].ariaSelected==='true');
    await prepare('Change');
    const first=q('#calc-position').value;
    const options=Array.from(q('#calc-operation').options,o=>o.textContent);
    await set('#calc-type','integer');
    const add=await calculate('add');
    const multiply=await calculate('multiply');
    await set('#calc-y','');
    await set('#calc-b','2');
    const power=await calculate('power');
    await set('#calc-y','2010_POP');
    await set('#calc-operation','divide');
    await click('#tools-preview');
    await wait(()=>q('.tool-error')?.textContent.includes('fractional')&&q('#tools-apply:disabled'));
    const blocked=q('.tool-error').textContent;
    const subtract=await calculate('subtract');
    q('#calc-add').scrollIntoView({block:'center'});
    return {options,first,blocked,operations:{add,multiply,power,subtract}};
  }
  if(step==='assign'){
    await click('#tools-apply');
    await wait(()=>ready()&&cell('Change'));
    return {first:q('button[data-column]').dataset.column,selected:body().rows[0].ariaSelected};
  }
  if(step==='ratio'){
    await prepare('Ratio');
    await set('#calc-digits','3');
    await set('#calc-position','before:TOT_POP');
    const divide=await calculate('divide');
    q('#calc-position').scrollIntoView({block:'center'});
    return divide;
  }
  if(step==='last'){
    await click('#tools-apply');
    await wait(()=>ready()&&cell('Ratio'));
    cell('Ratio').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:40,clientY:55}));
    await click('#selection-menu-addVariable');
    await wait(()=>q('#variable-dialog[open]'));
    await set('#variable-name','Label');
    await set('#variable-type','text');
    await set('#variable-input','Census');
    await set('#variable-position','last');
    return q('#variable-position').selectedOptions[0].textContent;
  }
  if(step==='table'){
    await click('#variable-apply');
    await wait(()=>ready()&&cell('Label'));
    const columns=Array.from(document.querySelectorAll('button[data-column]'),el=>el.dataset.column);
    const rows=Array.from(body().rows,(r,i)=>[r.dataset.key,Number(cell('Change',i).title),
      Number(cell('Ratio',i).title),cell('Ratio',i).textContent,cell('Label',i).title]);
    return {columns,rows,selected:body().rows[0].ariaSelected};
  }
}
async function visitResultColumn(h){
  await h.load('ChicagoCCA',77);
  const result=await h.table(driveResultColumn,'start');
  await h.capture('integer');
  result.change=await h.table(driveResultColumn,'assign');
  const selected=await h.selected(1);
  result.operations.divide=await h.table(driveResultColumn,'ratio');
  await h.capture('precision');
  result.last=await h.table(driveResultColumn,'last');
  await h.capture('insert');
  result.table=await h.table(driveResultColumn,'table');
  const retained=await h.selected(1);
  return {passed:true,...result,selected,retained};
}
module.exports={visitResultColumn};
