async function frequency({menu,call,toolbar,drive,capture}){
  const sample=name=>require('./classic-menus.cjs').sample(toolbar,call,name);
  const epoch=await sample('Oaxaca');
  if(capture)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await menu('Map','map-custom-new');
  const ui=await drive('study',async()=>{
    const q=s=>document.querySelector('.category-editor '+s);
    const wait=async f=>{
      for(let i=0;i<310;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('.cat-chart')?.innerText);
    };
    await wait(()=>q('#category-initial'));
    q('#category-initial').value='ppov_10';
    q('#category-initial').dispatchEvent(new Event('change',{bubbles:true}));
    q('.cat-prompt .main-action').click();
    await wait(()=>q('.cat-prompt[open] input'));
    q('.cat-prompt .main-action').click();
    await wait(()=>q('#category-apply:enabled')&&q('.cat-chart h3').textContent==='ppov_10');
    const ticks=Array.from(q('.cat-frequency').querySelectorAll('span'),s=>+s.textContent);
    const bars=Array.from(q('.cat-bars').children);
    const h=bars[0].getBoundingClientRect().height;
    const heights=bars.map(b=>b.querySelector('span').getBoundingClientRect().height/h);
    if(heights.some(y=>Math.abs(y-.95)>.002))throw Error('Height '+heights);
    if(bars.some(b=>b.querySelector('b')))throw Error('Tall bars overlap their labels');
    bars[1].click();
    await wait(()=>q('.cat-bars [data-category="2"] i'));
    return {ticks,heights,axis:q('.cat-frequency strong').textContent};
  },'frequency444');
  if(capture)await capture('frequency','.cat-frequency');
  if(capture&&process.env.CATEGORY_LAYOUT_ONLY)return ui;
  const preview=args=>call('geoda_custom_breaks',{action:'preview',title:'Intervals',...args});
  const x=await preview({epoch,field:'ppov_10',source:'geoquantile',k:5});
  const h=x.histogram;
  if(h.ticks.join()!==ui.ticks.join()||h.ticks.join()!=='0,20,40,60,80,100,120'||h.counts.join()!=='114,114,114,114,114'||
     h.edges.some((v,i)=>Math.abs(v-[20.2,71.25,83.45,90.05,94.65,99][i])>1e-6))throw Error(JSON.stringify(h));
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]')?.click()});
  const other=await sample('Ceara');
  const colors=['#ffffd4','#fed98e','#fe9929','#d95f0e','#993404'];
  const book=await preview({epoch:other,field:'sanitation',breaks:[.4,.6,.8,.9],colors});
  if(book.histogram.ticks.join()!=='0,19,38,57,76,95'||book.histogram.counts.join()!=='0,75,95,12,2')throw Error(JSON.stringify(book.histogram));
  const missing=await preview({epoch:other,field:'acu_mic_4q',breaks:[],colors:colors.slice(0,1)});
  if(missing.histogram.counts.join()!=='119'||missing.legend.at(-1).count!==65)throw Error('Missing class in frequency');
  return {ui,book:book.histogram.ticks,missing:missing.histogram.counts};
}
module.exports={frequency};
