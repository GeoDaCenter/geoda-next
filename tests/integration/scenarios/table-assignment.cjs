async function driveTableAssignment(step){
  const q=s=>document.querySelector(s), pause=()=>new Promise(r=>setTimeout(r,24));
  const body=()=>q('tbody[data-epoch]');
  const ready=()=>body()?.closest('table').ariaBusy==='false' && body()?.rows[0];
  const field=name=>q('button[data-column="'+name+'"]')?.closest('th').dataset.fieldIndex;
  const cell=(name,i=0)=>body().rows[i]?.querySelector('td[data-cell-index="'+field(name)+'"]');
  const dialog=()=>q('#selection-tool')?.dataset.ready==='true';
  async function wait(test){
    for(let i=0;i<650;i++){if(test())return;await pause();}
    throw Error(step+' '+test+' '+q('[role=alert]')?.innerText+' '+q('#selection-tool')?.innerText?.slice(-250));
  }
  function check(ok,why){if(!ok)throw Error(step+' '+why);}
  async function click(s){
    await wait(()=>q(s)?.matches(':enabled'));
    q(s).scrollIntoView({block:'nearest'});q(s).click();await pause();
  }
  async function set(s,value){
    await wait(()=>q(s)?.matches(':enabled'));
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await pause();
    check(q(s).value===value,s+' '+value);
  }
  async function commit(s){
    const before=body().dataset.epoch;
    await click(s);
    await wait(()=>ready()&&body().dataset.epoch!==before);
  }
  function context(el){
    el.dispatchEvent(new MouseEvent('contextmenu',{button:2,cancelable:true,bubbles:true,clientX:50,clientY:60}));
  }
  if(step==='transfer'||step==='coverage'||step==='missing'){
    await click('#layer-settings');
    await wait(()=>q('#associate-summary')?.textContent.trim());
    if(step==='transfer'){
      const result=q('#associate-summary').textContent;
      await click('#associate-select');
      return result;
    }
    const el=q('#associate-coverage');
    check(el,'missing coverage');
    const result={unmatched:+el.dataset.total,selected:+el.dataset.selected,disabled:q('#associate-select').disabled};
    if(step==='coverage')await click('#associate-unmatched');
    return result;
  }
  await wait(ready);
  if(step==='date'||step==='recall'){
    context(cell('Date'));
    await click('#selection-menu-properties');
    await set('#variable-type','datetime');
    const pattern='%m/%e/%Y %I:%M:%S %p';
    const bad='%d-%m-%Y';
    if(step==='date'){
      await set('#variable-pattern',bad);
      await click('#variable-remember');
      await wait(()=>q('#variable-dialog [role=alert]')?.textContent.includes('does not match'));
      check(q('#variable-apply').disabled&&+q('.variable-preview').dataset.invalid>0,'invalid conversion enabled');
      check(cell('Date').title==='12/11/2020 11:45:00 PM','failed conversion changed cells');
      await set('#variable-pattern',pattern);
      if(q('#variable-remember')&&!q('#variable-remember').checked)await click('#variable-remember');
    }else{
      await wait(()=>q('#variable-saved'));
      check(!Array.from(q('#variable-saved').options).some(o=>o.value===bad),'retained failed format');
      await set('#variable-saved',pattern);
      check(q('#variable-pattern').value===pattern,'saved format not restored');
      await click('#variable-forget');
      check(!q('#variable-forget'),'format still present');
    }
    await wait(()=>q('.variable-preview[data-invalid="0"][data-rows="1412"]'));
    check(q('.conversion-list').textContent.includes('2020-12-11 23:45:00'),'date preview');
    await commit('#variable-apply');
    return cell('Date').title;
  }
  if(step==='select'){
    await click('#selection-toggle');await wait(dialog);
    await set('#selection-variable','Month');await wait(dialog);
    await set('#selection-min','11');await set('#selection-max','11');
    await click('#selection-range');
    await wait(()=>q('.selection-title [role=status]')?.innerText.includes('207 of 1,412'));
    await click('#selection-close');
    return;
  }
  if(step==='confirm'){
    const map=q('.map-window .plot.map');
    if(map){
      context(map);
      await wait(()=>q('#brush-menu'));
      const entry=Array.from(document.querySelectorAll('#brush-menu button')).find(b=>b.innerText==='Save Selection');
      check(entry,'Save Selection command');entry.click();
    }else{
      context(cell('Flag'));await click('#selection-menu-indicator');
    }
    await wait(dialog);
    for(const [target,message] of [['ID','identifiers'],['Commu_Area','Clear Highlight Association']]){
      await set('#selection-target',target);
      check(q('#selection-apply').disabled,'missing confirmation');
      await click('#selection-replace');await click('#selection-apply');
      await wait(()=>q('#selection-tool [role=alert]')?.textContent.includes(message));
    }
    await set('#selection-target','Flag');
    await click('#selection-write-no');
    check(q('#selection-no').disabled,'unselected must be preserved');
    await click('#selection-replace');
    await set('#selection-yes','2');
    check(!q('#selection-replace').checked&&q('#selection-apply').disabled,'changed operation not reconfirmed');
    await set('#selection-yes','1');await click('#selection-replace');
    return q('#selection-replace').closest('label').innerText;
  }
  if(step==='apply'||step==='restore'){
    if(step==='restore'){
      await click('#selection-toggle');await wait(dialog);
      await click('#selection-tab-indicator');
    }
    await commit('#selection-'+step);
    const page=Array.from(body().rows,(row,i)=>[row.dataset.key,row.ariaSelected==='true',cell('Flag',i).title]);
    check(page.length===100&&page[85][1]===true&&page[0][2]==='Missing','first page flags');
    return page;
  }
  if(step==='areas'){
    await wait(()=>field('area_num_1')!=null&&body().rows.length===77);
    await wait(()=>Array.from(body().rows).filter(r=>r.ariaSelected==='true').length===2);
    return Array.from(body().rows).filter(r=>r.ariaSelected==='true').map(r=>r.dataset.key).sort();
  }
  throw Error(step);
}

async function visitTableAssignment(h){
  const report={passed:true};
  for(const step of ['date','recall']){
    await h.load('Table57',1412,'gdan');
    report[step]=await h.table(driveTableAssignment,step);
  }
  await h.table(driveTableAssignment,'select');
  report.november=await h.selected(207);
  report.confirm=await h.table(driveTableAssignment,'confirm');
  await h.capture('assign');
  report.applied=await h.table(driveTableAssignment,'apply');
  report.updated=await h.selected(207);
  report.restored=await h.table(driveTableAssignment,'restore');
  report.afterUndo=await h.selected(207);
  report.summary=await h.toolbar(driveTableAssignment,'transfer');
  report.linked=await h.selected(55);
  report.before=await h.toolbar(driveTableAssignment,'coverage');
  report.unmatched=await h.selected(2);
  report.areas=await h.table(driveTableAssignment,'areas');
  await h.capture('areas');
  report.after=await h.toolbar(driveTableAssignment,'missing');
  await h.capture('coverage','toolbar');
  return report;
}
module.exports={visitTableAssignment};
