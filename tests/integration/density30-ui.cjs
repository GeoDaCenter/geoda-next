// Standalone callbacks for an ItalyBanks study frame. No window lifecycle code.
async function exerciseHeat30(){
  const root=()=>document.querySelector('[data-study="heat30"]');
  const q=s=>root()?.querySelector(s);
  async function wait(check,label){
    for(let i=0;i<700;i++){
      const error=q('[role=alert]');if(error)throw Error(label+' '+error.textContent);
      if(check())return;
      await new Promise(done=>setTimeout(done,20));
    }
    throw Error('Heat Map '+label+' '+root()?.textContent.slice(0,200));
  }
  await wait(()=>q('[data-density-preset=heat]'),'bank coordinates');
  q('[data-density-preset=heat]').click();
  await wait(()=>+q('[data-radius]').value===73000,'bandwidth');
  q('button[type=submit]').click();
  await wait(()=>q('[data-peak]')&&root().querySelectorAll('[data-plane] [data-slot]').length===261,'heat');
  const peak=+q('[data-peak]').dataset.peak,bandwidth=+q('[data-bandwidth]').dataset.bandwidth;
  if(peak!==60||Math.abs(bandwidth-124659.981205)>.00001)throw Error('uniform kernel '+peak+' '+bandwidth);
  q('[data-peak-select]').click();
  await wait(()=>root().dataset.count==='1'&&root().querySelectorAll('[data-plane] [data-selected="true"]').length===1,'select peak');
  return {passed:true,selected:1,peak,bandwidth:+bandwidth.toFixed(5)};
}

async function exerciseDbscan30(){
  const root=()=>document.querySelector('[data-study="dbscan30"]');
  const q=s=>root()?.querySelector(s);
  async function wait(check,label){
    for(let i=0;i<700;i++){
      const error=q('[role=alert]');if(error)throw Error(label+' '+error.textContent);
      if(check())return;
      await new Promise(done=>setTimeout(done,20));
    }
    throw Error('DBSCAN '+label+' '+root()?.textContent.slice(0,230));
  }
  const read=()=>JSON.parse(q('[data-density-summary]')?.dataset.densitySummary||'null');
  async function solve(preset,noise,sizes){
    const sel='[data-density-preset="'+preset+'"]';
    await wait(()=>q(sel+':enabled'),'preset '+preset);
    q(sel).click();await wait(()=>!read(),'reset solution');
    q('button[type=submit]').click();
    await wait(()=>read()&&root().querySelectorAll('[data-plane] [data-slot]').length===261,preset+' clusters');
    const m=read();
    if(m.noise!==noise||m.sizes.join()!==sizes)throw Error(preset+' sizes '+m.sizes);
    return {noise,sizes:m.sizes,fit:+m.fit.toFixed(6)};
  }
  const mainland=await solve('dbscan124.66-4',0,'242,19');
  const compact=await solve('dbscan50-10',70,'110,19,16,14,11,11,10');
  const border=await solve('dbscan50-8',38,'110,22,16,15,14,11,11,10,8,6');
  const star=await solve('star50-10',149,'100,12');
  const slider=q('[data-cut]');
  if(!slider||+slider.dataset.cut!==50)throw Error('DBSCAN* cut');
  slider.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}));
  await wait(()=>+q('[data-cut]')?.dataset.cut>50,'move cut');
  const recut=await solve('star73-10',53,'151,33,13,11');
  q('[data-density-group="1"]').click();
  await wait(()=>root().dataset.count==='151'&&root().querySelectorAll('[data-regions] [data-selected="true"]').length===151,'cluster 1');
  return {passed:true,mainland,compact,border,star,recut,selected:151};
}

async function exerciseHdbscan30(){
  const root=()=>document.querySelector('[data-study="hdbscan30"]');
  const q=s=>root()?.querySelector(s);
  async function wait(check,label){
    for(let i=0;i<850;i++){
      const error=q('[role=alert]');if(error)throw Error(label+' '+error.textContent);
      if(check())return;
      await new Promise(done=>setTimeout(done,20));
    }
    throw Error('HDBSCAN '+label+' '+root()?.textContent.slice(0,230));
  }
  const read=()=>JSON.parse(q('[data-density-summary]')?.dataset.densitySummary||'null');
  async function solve(preset,noise,sizes){
    const sel='[data-density-preset="'+preset+'"]';
    await wait(()=>q(sel+':enabled'),'preset '+preset);
    q(sel).click();await wait(()=>!read(),'reset');
    q('button[type=submit]').click();
    await wait(()=>read()&&q('[data-condensed]')&&root().querySelectorAll('[data-plane] [data-slot]').length===261,preset+' clusters');
    const m=read();
    if(m.noise!==noise||m.sizes.join()!==sizes||root().querySelectorAll('[data-retained=true]').length!==m.sizes.length)
      throw Error(preset+' hierarchy '+m.sizes);
    return {noise,sizes:m.sizes,fit:+m.fit.toFixed(6)};
  }
  const geographic=await solve('banks',78,'68,41,21,21,20,12');
  const branch=q('[data-retained=true]');
  const branchSize=+branch.querySelector('title').textContent.split(' ')[0];
  branch.dispatchEvent(new MouseEvent('click',{bubbles:true}));
  await wait(()=>+root().dataset.count===branchSize,'brush branch');
  const mds=await solve('mds',186,'54,13,8');
  if(root().querySelectorAll('[data-density-pcp] [data-slot]').length!==261)throw Error('parallel coordinates');
  q('[data-density-group="1"]').click();
  await wait(()=>root().dataset.count==='54'&&root().querySelectorAll('[data-regions] [data-selected="true"]').length===54&&
      root().querySelectorAll('[data-plane] [data-selected="true"]').length===54&&root().querySelectorAll('[data-density-pcp] [stroke="#ff6313"]').length===54,'map, scores and profiles');
  return {passed:true,geographic,branchSize,mds,selected:54};
}
module.exports={exerciseHeat30,exerciseDbscan30,exerciseHdbscan30};
