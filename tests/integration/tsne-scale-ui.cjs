async function exerciseTsneScale(){
  const root=()=>document.querySelector('[data-study="tsne"]');
  const q=s=>root()?.querySelector(s);
  async function wait(check,label){
    for(let i=0;i<3000;i++){
      const error=q('[role=alert]');if(error)throw Error(label+' '+error.textContent);
      if(check())return;
      await new Promise(done=>setTimeout(done,20));
    }
    throw Error('t-SNE '+label+' '+root()?.textContent.slice(0,220));
  }
  await wait(()=>q('[data-study-example]'),'bank fields');
  q('[data-study-example]').click();
  q('[data-seed-change]').click();
  await wait(()=>q('[data-seed-dialog][open]'),'seed dialog');
  const seed=q('[data-setting=seed]');
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(seed,'12345');
  seed.dispatchEvent(new Event('input',{bubbles:true}));
  await wait(()=>seed.value==='12345','seed');
  q('[data-seed-ok]').click();
  await wait(()=>q('[data-legacy-vp]')&&root().querySelectorAll('[data-variable]').length===10,'banks');
  if(q('[data-legacy-vp]').checked)throw Error('compatibility must be opt-in');
  q('[data-legacy-vp]').click();
  await wait(()=>q('[data-legacy-vp]').checked,'enable replay');
  q('button[type=submit]').click();
  await wait(()=>q('[data-self-slots]')&&q('[data-iteration="5000"]'),'5000 iterations');
  const kl=+q('[data-metric=kl]').title;
  if(kl!==.6921335224274503||q('[data-self-slots]').dataset.selfSlots!=='25,89')throw Error('C++ replay '+kl);
  q('[data-self-select]').click();
  await wait(()=>root().dataset.count==='2'&&root().querySelectorAll('[data-embedding-plot] circle[fill="none"][opacity="1"]').length===2,'linked ties');
  return {passed:true,kl,selected:2,ids:Array.from(root().querySelectorAll('[data-embedding-plot] circle[fill="none"][opacity="1"]'),p=>+p.dataset.slot)};
}
module.exports={exerciseTsneScale};
