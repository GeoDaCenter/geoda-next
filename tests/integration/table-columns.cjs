// Execute in either Table renderer after the Volume 1 §2.5 November selection.
// This procedure must leave the selected source keys and revision intact.
async function exerciseTableColumns() {
  const table = document.querySelector('[aria-label="Attribute table"]').parentElement;
  const q = selector => table.querySelector(selector);
  const body = () => q('tbody[data-epoch]');
  const wait = async (ok, label) => {
    for (let i=0;i<500;i++) {
      if (ok()) return;
      await new Promise(resolve => setTimeout(resolve,20));
    }
    throw Error('Table · '+label);
  };
  const verify = (ok,label) => { if(!ok) throw Error('Table · '+label); };
  const ready = () => body()?.closest('table').ariaBusy === 'false';
  const keys = () => Array.from(body().rows, row=>row.dataset.key);
  const column = field => q('button[data-column="'+field+'"]');
  const order = () => Array.from(table.querySelectorAll('button[data-column]'), button=>button.dataset.column);
  const click = async selector => {
    const before=body().dataset.request;
    q(selector).click();
    await wait(()=>ready() && before!==body().dataset.request, selector);
  };
  q('#selection-close')?.click();
  await wait(()=>!q('#selection-tool') && ready(),'selection dialog did not close');
  const revision = body().dataset.rev;
  const first = keys()[0];
  verify(first==='12243012','source order');
  const cycle=[];
  for (const state of ['ascending','descending','none']) {
    await click('button[data-column="ID"]');
    cycle.push(keys()[0]);
    verify(column('ID').parentElement.ariaSort===state,'sort state '+state);
  }
  verify(cycle.join()==='11938343,12280384,12243012','ID sort cycle');
  const [left,right] = order();
  const drag = new DataTransfer();
  for (const [type,field] of [['dragstart',left],['dragover',right],['drop',right],['dragend',left]])
    column(field).dispatchEvent(new DragEvent(type,{bubbles:true,cancelable:true,dataTransfer:drag}));
  await wait(()=>order()[0]===right && order()[1]===left,'drag column');
  column(right).dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,cancelable:true,key:'ArrowRight',ctrlKey:true,shiftKey:true}));
  await wait(()=>order()[0]===left,'keyboard reorder');
  const resize = column(left).parentElement.querySelector('[role="separator"]');
  verify(resize?.getAttribute('aria-label')==='Resize '+left,'resize handle for '+left);
  const width = column(left).parentElement.getBoundingClientRect().width;
  resize.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,cancelable:true,key:'ArrowRight'}));
  await wait(()=>column(left).parentElement.getBoundingClientRect().width > width,'resize column');
  column(left).dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
  await wait(()=>q('#selection-menu-columns'),'column commands');
  q('#selection-menu-columns').click();
  await wait(()=>q('.grid-columns[open]'),'column menu');
  q('.grid-column-list input').click();
  await wait(()=>!column(left),'hide field');
  q('#grid-reset-columns').click();
  await wait(()=>order()[0]===left,'restore fields');
  q('#grid-done').click();
  await wait(()=>!q('.grid-columns'),'close columns');
  await click('button[data-column="ID"]');
  body().dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:20,clientY:40}));
  await wait(()=>q('#selection-menu-top'),'row menu');
  await click('#selection-menu-top');
  const pinned=[];
  const counts=[];
  for(let i=0;i<3;i++){
    if(i) await click('#next-page');
    const page=Array.from(body().rows).filter(r=>r.ariaSelected==='true').map(r=>r.dataset.key);
    verify(page.join()===keys().slice(0,page.length).join(),'selection order on page '+i);
    counts.push(page.length);
    pinned.push(...page);
  }
  verify(counts.join()==='100,100,7' && new Set(pinned).size===207,'November group');
  await click('#reset-sort');
  verify(body().dataset.rev===revision && keys()[0]===first,'restore source order and revision');
  return {cycle, pinned, counts, rearranged:[left,right]};
}
module.exports = {exerciseTableColumns};
