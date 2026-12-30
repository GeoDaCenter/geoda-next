async function categorySlider({call,toolbar,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(capture)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const {view}=await call('geoda_view_open',{epoch,kind:'cartogram',fields:['UND5','TOT_POP'],style:'geojenks',k:3,showSettings:true});
  const ui=await drive('study',async()=>{
    const root=document.querySelector('[data-study=cartogram]'),q=s=>root.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+root.innerText.slice(-320));
    };
    q('#cartogram-custom').click();
    await wait(()=>q('.cat-prompt input'));
    q('.cat-prompt .main-action').click();
    await wait(()=>q('#category-apply:enabled')&&q('#category-break-1'));
    const range=q('.cat-slider input'),row=i=>root.querySelectorAll('.cat-index input')[i];
    if(root.querySelectorAll('.cat-slider input').length!==1||range.min!=='2006'||range.max!=='101316'||
      q('#category-scheme').value!=='sequential'||range.value!=='29936')throw Error(range.outerHTML);
    row(1).click();
    await wait(()=>range.value==='63170');
    const slide=v=>{
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(range,String(v));
      range.dispatchEvent(new Event('input',{bubbles:true}));
    };
    const check=(a,b,i)=>wait(()=>q('#category-apply:enabled')&&row(i).checked&&
      +q('#category-break-0').title===a&&+q('#category-break-1').title===b);
    slide(51661);await check(29936,51661,1);
    slide(21868);await check(21868,29936,0);
    if(q('.cat-slider input')!==range||q('#category-source').value!=='manual')throw Error('Lost thumb');
    range.scrollIntoView({block:'center'});
    const box=range.getBoundingClientRect(),grid=q('.cat-cuts').getBoundingClientRect();
    if(!box.height||box.height>grid.height||box.bottom>grid.bottom+1||box.width>=box.height||getComputedStyle(range).direction!=='rtl')throw Error('Slider size');
    return {name:range.getAttribute('aria-label'),height:box.height,counts:q('.cat-bars').dataset.counts};
  },'categorySlider359');
  if(capture)await capture('slider','.cat-slider input');
  await drive('study',()=>document.querySelector('#category-apply').click(),'categorySlider359');
  for(let i=0;i<250;i++){
    const active=(await call('geoda_workspace_state',{})).windows.find(w=>w.ready&&w.id===view.id&&w.options.style.startsWith('custom:'));
    if(active){
      const {breaks,legend}=active.summary;
      if(breaks.join()!=='21868,29936'||JSON.stringify(legend.map(l=>l.count))!==ui.counts)throw Error(JSON.stringify(active));
      return {ui,breaks};
    }
    await new Promise(r=>setTimeout(r,24));
  }
  throw Error('Apply to cartogram');
}
module.exports={categorySlider};
