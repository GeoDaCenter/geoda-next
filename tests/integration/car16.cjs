// Volume 1 section 2.5, Figure 2.25. Derive the month through the Calculator UI.
async function date16(part) {
  const q=s=>document.querySelector(s);
  const pause=()=>new Promise(r=>setTimeout(r,25));
  async function wait(test){
    for(let i=0;i<900;i++){
      const error=q('.tool-error,.alert');
      if(error) throw Error(error.innerText);
      if(test()) return;
      await pause();
    }
    throw Error('Date & Time: '+q('#tools-ready')?.innerText);
  }
  await wait(()=>q('#tools-ready')?.dataset.ready==='true');
  q('#calc-date').click();
  await wait(()=>q('#calc-date-column'));
  for (const [selector,v] of [['#calc-date-column','Date'],['#calc-date-part',part]]){
    const el=q(selector);
    el.value=v;
    el.dispatchEvent(new Event('change',{bubbles:true}));
    await pause();
  }
  if(q('#calc-field').value!==part) throw Error('Wrong date part');
  q('#tools-preview').click();
  await wait(()=>q('#tools-apply:enabled'));
  const first=+q('tbody[data-preview]').rows[0].cells[1].textContent;
  if(q('tbody[data-preview]').rows[0].dataset.key!=='11938343'||first!==1)
    throw Error('Expected January for ID 11938343, first in the sorted preview.');
  const prior=q('tbody[data-preview]').dataset.epoch;
  q('#tools-apply').click();
  await wait(()=>q('#selection-toggle') && q('tbody[data-epoch]') && q('tbody').dataset.epoch!==prior &&
    q('table').ariaBusy==='false');
}
module.exports={date16};
