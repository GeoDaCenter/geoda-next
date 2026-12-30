async function readTextbookSections(task){
  const q=s=>document.querySelector(s);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,24));
  async function wait(fn){
    for(let i=0;i<780;i++){
      if(fn())return;
      await tick();
    }
    throw Error(task+' '+fn+' '+document.body.innerText.slice(-175));
  }
  async function click(sel){
    await wait(()=>q(sel)?.matches(':enabled'));
    q(sel).click();await tick();
  }
  async function find(value){
    const el=q('.lessons74 input');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,value);
    el.dispatchEvent(new Event('input',{bubbles:true}));await tick();
  }
  const snap=()=>({chapter:q('[data-lesson74]').dataset.lesson74,
    title:q('[data-lesson74] strong').textContent,
    numbers:q('[data-sections126]').textContent.split('§').slice(1).map(x=>x.split(' ')[0])});
  if(task==='pick'||task==='resume'){
    await click('[data-source=Textbook]');
    if(task==='pick'){
      await find('7.4.1.20');
      if(q('[data-lesson74]'))throw Error('Section prefix matched a different number.');
      await find('§7.4.1.2 Oaxaca');
      await wait(()=>q('[data-sections126]')?.textContent.includes('§7.4.1.2'));
      return snap();
    }
    await click('[data-resume126]');
    const again=snap();
    await click('[data-next126]');
    const next=snap();
    await click('[data-prev126]');
    const prev=snap();
    q('#connect-source [aria-label=Close]').click();
    return {again,next,prev};
  }
  if(task==='load'){
    q('[data-sample74=Oaxaca]').click();
    if(!window.geo?.action)await wait(()=>!q('#connect-source')&&q('#layer-active')?.title.includes('570 observations'));
    return true;
  }
  if(task==='row'){
    await wait(()=>q('tbody[data-epoch]')?.rows[0]?.dataset.key&&q('tbody[data-epoch]').closest('table').ariaBusy==='false');
    const row=q('tbody[data-epoch]').rows[0];row.click();return row.dataset.key;
  }
}
async function visitTextbookSections(h){
  await h.load('Guerry',85);
  const pick=await h.connect(readTextbookSections,'pick');
  await h.capture('sections','connect');
  await h.connect(readTextbookSections,'load');
  if(h.imported)await h.imported(570);
  const key=await h.table(readTextbookSections,'row');
  const ids=await h.selected(1);
  const track=await h.connect(readTextbookSections,'resume');
  const after=await h.selected(1);
  return {passed:true,pick,key,ids,track,after};
}
module.exports={visitTextbookSections};