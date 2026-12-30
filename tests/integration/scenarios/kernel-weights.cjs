// GeoDa I figs. 12.3–12.5. Preserve the zero-weight seventh neighbor in KWT.
async function kernelWeights({call,toolbar,menu,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ItalyBanks');
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Tools','weights22');
  }else{
    await toolbar(()=>document.querySelector('[data-menu=Tools]').click());
    await toolbar(()=>document.querySelector('[data-command=weights22]').click());
  }
  const ui=await drive('study',async()=>{
    const q=s=>document.querySelector('.wm22 '+s);
    const wait=async f=>{
      for(let i=0;i<550;i++){
        if(q('[role=alert]'))throw Error(q('[role=alert]').innerText);
        if(f())return;
        await new Promise(r=>setTimeout(r,25));
      }
      throw Error(String(f)+' '+document.querySelector('.wm22')?.innerText.slice(0,530));
    };
    const click=async s=>{await wait(()=>q(s)?.matches(':enabled'));q(s).click();await new Promise(requestAnimationFrame)};
    const set=async(s,v)=>{
      const el=q(s);
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);
      el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
      await new Promise(requestAnimationFrame);
      if(q(s)?.value!==v)throw Error('Invalid '+s+' '+v);
    };
    await click('#weights22-new');
    if(!q('#weights22-distance:disabled'))throw Error('Missing ID');
    await set('#weights22-id','idd');
    await click('#weights22-distance');
    await click('#distance22-knn');
    const k='[aria-label="Number of neighbors"]';
    if(q(k).value!=='4')throw Error('KNN');
    await set('#distance22-source','variables');
    await set('[aria-label="Distance transformation"]','mad');
    await set('#distance22-source','xy');
    await set('[aria-label="Distance X"]','XKM');
    await set('[aria-label="Distance Y"]','YKM');
    await click('#distance22-kernel');
    if(q('#kernel229-function').length!==5||q('#kernel229-function').value!=='uniform'||q(k).value!=='7'||
       !q('#kernel229-maximum:checked')||!q('#kernel229-diagonal-0:checked'))throw Error('Kernel defaults');
    await click('#kernel229-manual');
    await wait(()=>q('#distance22-threshold')&&q('[data-threshold]'));
    const distance=Number(q('[data-threshold]').dataset.threshold);
    if(Math.abs(distance-124.659981)>.0001)throw Error('Threshold '+distance);
    await set('#kernel229-function','epanechnikov');
    await click('#kernel229-diagonal-1');
    await click('#kernel229-adaptive');
    if(q(k).value!=='7'||q('#distance22-threshold'))throw Error('Adaptive');
    await set('#weights22-name','Kernel229');
    await click('#weights22-create');
    await wait(()=>q('#weights22-active')?.value==='Kernel229'&&q('[data-property=Bandwidth]'));
    if(q('[data-property=Links]').innerText.replaceAll(',','')!=='2088')throw Error('Link count');
    return {bandwidth:q('[data-property=Bandwidth]').innerText,distance};
  },'kernelWeights229');
  if(ui.bandwidth!==(menu?'自适应带宽':'Adaptive bandwidth'))throw Error(JSON.stringify(ui));
  if(capture)await capture('kernel','.wm22');
  const inspect=opts=>call('geoda_weights',{epoch,key:'1',action:'inspect',...opts});
  const spec={action:'preview',kind:'kernel',idField:'idd',fields:['XKM','YKM']};
  const result=await inspect({});
  const expected={1:.75,249:0,95:.122683784,64:.365092447,96:.123583329,309:.456471525,272:.646339813,267:.168603365};
  const values=Object.fromEntries(result.neighbors.map((id,i)=>[id,result.values[i]]));
  if(result.count!==8||Object.entries(expected).some(([id,v])=>!(Math.abs(values[id]-v)<1e-6)))throw Error(JSON.stringify(values));
  const defaults=await inspect(spec);
  if(defaults.count!==8||defaults.values.some((v,i)=>v!==(defaults.neighbors[i]==='1'?1:.5)))throw Error('Uniform');
  const fixed=await inspect({...spec,kernel:'gaussian',bandwidth:'manual',threshold:25,diagonal:true});
  if(fixed.count!==2||!fixed.neighbors.includes('272')||!fixed.values.some(v=>Math.abs(v-.39894228)<1e-7))throw Error('Manual');
  const band=await inspect({...spec,kind:'band',threshold:25});
  if(band.neighbors.join()!=='272')throw Error('Band');
  for(const bad of [{threshold:25},{bandwidth:'manual',k:2},{kind:'band',k:2},{kind:'queen',fields:['XKM']}]) {
    let rejected=false;try{await inspect({...spec,...bad})}catch{rejected=true}
    if(!rejected)throw Error('Accepted '+JSON.stringify(bad));
  }
  return {ui,values,links:result.entry.summary.links,manual:fixed.values};
}
module.exports={kernelWeights};
