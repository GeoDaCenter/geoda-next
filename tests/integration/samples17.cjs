// The same modal driver runs in the desktop toolbar and the browser workspace.
async function chooseSample17(name, open = true) {
  const q = selector => document.querySelector(selector);
  const wait = async fn => {
    for (let i=0;i<350;i++) {
      if(fn()) return;
      await new Promise(resolve=>setTimeout(resolve,15));
    }
    throw Error('Sample Data: ' + name + ' · ' + q('#connect-source')?.innerText);
  };
  if(!q('#connect-source')) q('#OPEN').click();
  await wait(()=>q('#connect-source[open]') && q('[data-sample="'+name+'"]'));
  const list=()=>Array.from(document.querySelectorAll('#connect-source [data-sample]'),b=>b.dataset.sample);
  const samples=list();
  if(parseFloat(getComputedStyle(q('#connect-source [data-sample] span')).fontSize)>16)
    throw Error('The toolbar icon style leaked into the sample list');
  if(samples.length!==7) throw Error('Incomplete Vol 1 list');
  const filter=q('#connect-source select');
  filter.value='2';
  filter.dispatchEvent(new Event('change',{bubbles:true}));
  await wait(()=>list().length===5);
  const second=list();
  filter.value='0';
  filter.dispatchEvent(new Event('change',{bubbles:true}));
  await wait(()=>list().length===7);
  const search=q('#connect-source input');
  async function type(value) {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(search,value);
    search.dispatchEvent(new Event('input',{bubbles:true}));
    await new Promise(resolve=>setTimeout(resolve,25));
  }
  await type('ceara');
  await wait(()=>list().length===1 && list()[0]==='Ceara');
  await type('CAPRAT13');
  await wait(()=>list().length===1 && list()[0]==='ItalyBanks');
  await type('');
  await wait(()=>list().length===7);
  q('[data-sample="'+name+'"]').click();
  await wait(()=>q('[data-current="'+name+'"]'));
  const button=q('#connect-open');
  if(open) {
    const r = button.getBoundingClientRect();
    if(!button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))
      throw Error('Open button is obscured');
    button.click();
  }
  return {samples,second};
}
module.exports={chooseSample17};
