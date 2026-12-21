// A language chosen in Connect must also reach newly opened study windows.
async function mapLocale({toolbar,source=toolbar,drive,menu}){
  async function wait(test){
    for(let i=0;i<300;i++){
      if(await test())return;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error(String(test));
  }
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await toolbar(()=>document.querySelector('[data-tool=OPEN]').click());
  await wait(()=>source(()=>!!document.querySelector('[data-source=Textbook]')));
  await source(()=>document.querySelector('[data-source=Textbook]').click());
  await wait(()=>source(()=>!!document.querySelector('.lessons74 select')));
  await source(()=>{
    const el=document.querySelector('[aria-label="Language / 语言"]');
    el.value='zh';
    el.dispatchEvent(new Event('change',{bubbles:true}));
  });
  await wait(()=>source(()=>!!document.querySelector('.lessons74[lang=zh]')));
  await source(()=>document.querySelector('[data-source=File]').click());
  await wait(()=>source(()=>!!document.querySelector('[data-sample=Ceara]')));
  await source(()=>document.querySelector('[data-sample=Ceara]').click());
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=cartogram]:enabled')));
  await toolbar(()=>document.querySelector('[data-tool=cartogram]').click());
  const size=await drive('study',async()=>{
    for(let i=0;i<250;i++){
      const fields=document.querySelectorAll('.cart-fields select');
      if(fields.length===2){
        const names=Array.from(fields,f=>f.ariaLabel);
        if(names.join()!=='圆的大小,圆的颜色')throw Error(names.join());
        return names;
      }
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Cartogram missing');
  },'map');
  await menu('Map','map-custom-new');
  const bins=await drive('study',async()=>{
    const q=s=>document.querySelector('.category-editor '+s);
    async function wait(fn){
      for(let i=0;i<250;i++){
        if(fn())return;
        await new Promise(r=>setTimeout(r,20));
      }
      throw Error(String(fn));
    }
    await wait(()=>q('.cat-prompt[open] select'));
    if(q('.cat-prompt h3').textContent!=='变量设置')throw Error('Variable Settings not localized');
    const select=q('.cat-prompt select');
    select.value='acu_mic_4q';
    select.dispatchEvent(new Event('change',{bubbles:true}));
    q('.cat-prompt .main-action').click();
    await wait(()=>q('.cat-prompt[open] input'));
    q('.cat-prompt .main-action').click();
    await wait(()=>q('#category-apply:enabled'));
    if(q('#category-apply').textContent!=='应用到地图')throw Error('Apply not localized');
    const counts=JSON.parse(q('.cat-bars').dataset.counts);
    if(counts.at(-1)!==65||q('.cat-bars').children.length!==counts.length-1||
        q('.cat-legend').children.length!==counts.length)throw Error('Missing observations in numeric range');
    return counts;
  },'category');
  return {size,bins};
}
module.exports={mapLocale};
