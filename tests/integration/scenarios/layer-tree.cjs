// Shared Shape Centers workflow. Native sidebar clicks run in the window probe.
async function layerTree({call,toolbar,drive,menu,save,reopen,rightClickLayer}){
  await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  const wait=async test=>{
    for(let i=0;i<400;i++){const v=await test();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error('Timed out '+test);
  };
  const state=()=>call('geoda_map_state',{}).catch(e=>{
    if(!e.message.includes('Workspace is busy'))throw e;
    return null;
  });
  if(menu)menu('Map','map-centers-meanSave');
  else await toolbar(async()=>{
    for(const sel of ['[data-menu=Map]','[data-command=map-centers]','[data-command=map-centers-meanSave]']){
      document.querySelector(sel).click();
      await new Promise(requestAnimationFrame);
    }
  });
  await drive('study',async()=>{
    const q=s=>document.querySelector(s),frame=()=>new Promise(requestAnimationFrame);
    const wait=async f=>{for(let i=0;i<400;i++){if(f())return;await frame()}throw Error(String(f))};
    await wait(()=>q('#geometry-save:enabled')&&q('.shape-map circle'));
    const box=q('#geometry-search'),list=q('#geometry-crs');
    const search=async term=>{
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(box,term);
      box.dispatchEvent(new Event('input',{bubbles:true}));await frame();
    };
    if(list.options.length!==123||list.value!=='32616')throw Error('Missing projections');
    await search('unmatched zone');
    if(!list.disabled||!q('.projection-picker [role=status]').textContent.includes('32616'))throw Error('Empty results');
    box.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    await frame();
    if(list.options.length!==123||list.value!=='32616')throw Error('Escape changed projection');
    await search('south UTM 16s');
    if(!list.querySelector('[value="32716"]')||list.options.length!==2)throw Error('UTM filter');
    await search('illINOIS east');
    list.value='3435';list.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('.geometry-view footer')?.textContent.includes('ftUS'));
    await search('EPSG:32616');
    box.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
    await wait(()=>list.value==='32616'&&list.options.length===123&&q('#geometry-save:enabled')&&document.querySelectorAll('.shape-map circle').length===77);
    q('#geometry-save').click();
  },'centers525');
  const initial=await wait(async()=>{const s=await state();return s?.layers.length===2&&s});
  if(!initial.layers[1].active||initial.legend.outline!=='#ffffff'||String(initial.layers[1].appearance?.outline)!=='255,255,255')throw Error('Mean Centers default '+JSON.stringify(initial.layers));
  const custom='#ec1671';
  if(!menu){
    await toolbar(async()=>{
      const q=s=>document.querySelector(s),frame=()=>new Promise(requestAnimationFrame);
      const wait=async f=>{for(let i=0;i<400;i++){if(f())return;await frame()}throw Error(String(f))};
      await wait(()=>q('#map-layer-tree [data-layer="1"]'));
      const tree=q('#map-layer-tree'),dock=tree.parentElement;
      const size=dock.style.height;
      for(const h of [155,320,560]){
        dock.style.height=h+'px';await frame();
        const r=tree.getBoundingClientRect(),l=dock.querySelector('.gda-legend').getBoundingClientRect();
        if(!l.height||r.height<28||l.bottom>r.top+1||r.bottom>dock.getBoundingClientRect().bottom+1||tree.scrollWidth>tree.clientWidth+1)
          throw Error('Sidebar '+[h,r.height,l.height,tree.scrollWidth,tree.clientWidth]);
      }
      dock.style.height=size;
      const top=()=>tree.querySelector('[data-layer]').dataset.name;
      const move=i=>tree.querySelectorAll('.reorder button')[i].click();
      if(!top().includes('Mean Centers'))throw Error('Wrong front layer');
      move(1);await wait(()=>top()==='ChicagoCCA');
      move(2);await wait(()=>top().includes('Mean Centers'));
      for(const v of ['false','true']){
        tree.querySelector('[role=switch]').click();
        await wait(()=>tree.querySelector('[role=switch]').getAttribute('aria-checked')===v);
      }
      if(tree.querySelector('input[type=range],details')||tree.innerText.includes('%'))throw Error('Inline settings in layer tree');
      const context=el=>el.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
      const dialog=()=>q('#layer-settings-dialog[open]');
      context(tree.querySelector('[data-current=true]'));
      await wait(dialog);
      if(!q('#current-opacity')||q('#current-outline')?.value!=='#ffffff'||!q('#associate-field')||
        !q('#current-outline').closest('details').open||!q('#associate-field').closest('details').open)
        throw Error('Current layer appearance or association is missing');
      q('#layer-settings-close').click();
      await wait(()=>!dialog());
      tree.querySelector('[data-current=false]').click();
      await wait(()=>tree.querySelector('[data-current=true]').dataset.name==='ChicagoCCA');
      context(tree.querySelector('[data-current=false]'));
      await wait(dialog);
      const field=q('#overlay-outline');
      if(field?.value!=='#ffffff'||!field.closest('details').open||!q('#associate-field')||
        tree.querySelector('[data-current=true]').dataset.name!=='ChicagoCCA')throw Error('Wrong inactive layer');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(field,'#ec1671');
      field.dispatchEvent(new Event('input',{bubbles:true}));await frame();
      q('#overlay-apply').click();
      await wait(()=>!dialog());
      tree.querySelector('[data-current=false]').click();
      await wait(()=>tree.querySelector('[data-current=true]').dataset.name.includes('Mean Centers'));
    });
  }else if(rightClickLayer){
    rightClickLayer('OTHER');
    await drive('layerSettings',async()=>{
      const q=s=>document.querySelector(s);
      if(!q('#overlay-fill')||!q('#associate-field')||q('.layer-head small').textContent!=='ChicagoCCA')
        throw Error('Incorrect polygon target');
      q('#layer-settings-close').click();
    },'layerDialog244');
    await wait(()=>rightClickLayer('CLOSED'));
    rightClickLayer('CURRENT');
    await drive('layerSettings',async()=>{
      const q=s=>document.querySelector(s),field=q('#current-outline');
      if(!q('#current-opacity')||field?.value!=='#ffffff'||!q('#associate-field')||
        !field.closest('details').open||!q('#associate-field').closest('details').open)
        throw Error('Incorrect current layer target');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(field,'#ec1671');
      field.dispatchEvent(new Event('input',{bubbles:true}));
      await new Promise(requestAnimationFrame);
      q('#current-apply').click();
    },'layerDialog244');
    await wait(async()=>(await state())?.legend.outline===custom);
  }else await call('geoda_map_legend',{outline:custom});
  const check=async()=>{
    const s=await wait(state);
    if(s.legend.outline!==custom||!s.legend.outlines||String(s.layers[1].appearance?.outline)!=='236,22,113'||String(s.colors)!==String(initial.colors))throw Error('Outline/fill mismatch '+JSON.stringify(s.layers));
  };
  await check();
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  await check();
  return {defaultOutline:initial.legend.outline,restored:custom,projections:123};
}
module.exports={layerTree};
