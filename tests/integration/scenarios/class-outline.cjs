async function classOutline({call,toolbar,drive,menu,capture,clipboardProbe,save,reopen}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const wait=async(f,label)=>{
    for(let i=0;i<500;i++){
      const value=await f();if(value)return value;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(label||String(f));
  };
  const open=options=>call('geoda_view_open',{epoch,kind:'mapView',fields:['TOT_POP'],style:'geojenks',k:3,...options});
  const image=id=>call('geoda_plot_image',{id,epoch,part:'legend'});
  const {view}=await open({});
  const initial=await image(view.id);
  const interact=step=>drive('study',async step=>{
    const root=document.querySelector('[data-study=mapView]'),q=s=>root.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<260;i++){if(f())return;await new Promise(r=>setTimeout(r,28))}
      throw Error(String(f)+' '+q('#legend-options')?.innerText);
    };
    const category=q('[data-bin="1"]');
    if(step.endsWith(':edit')){
      category.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
      await wait(()=>q('#legend-category-outline'));
      const el=q('#legend-category-outline');
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,'#164fc5');
      el.dispatchEvent(new Event('input',{bubbles:true}));
      await wait(()=>!q('#legend-inherit').disabled);
      const select=q('#legend-precision');
      if(select.clientWidth>select.parentElement.clientWidth*.65)throw Error('Precision label squeezed');
      return q('#legend-title').textContent+' '+q('#legend-palette').textContent;
    }
    if(step.endsWith(':apply')){
      q('#legend-apply').click();
      const rows=()=>Array.from(root.querySelectorAll('[data-panel] [data-slot]'));
      await wait(()=>rows().some(e=>e.getAttribute('stroke')==='#164fc5'));
      const hits=rows().filter(e=>e.getAttribute('stroke')==='#164fc5');
      const swatch=category.parentElement.querySelector('input');
      if(hits.length!==+category.dataset.count||hits.some(el=>el.dataset.class!=='1')||swatch.style.borderColor!=='rgb(22, 79, 197)')
        throw Error(JSON.stringify([hits.length,category.dataset.count,swatch.style.borderColor]));
      return hits.length;
    }
    const images=[];
    if(!window.study)Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
      async write([item]){
        const img=await createImageBitmap(await item.getType('image/png'));
        const ctx=new OffscreenCanvas(img.width,img.height).getContext('2d');
        ctx.drawImage(img,0,0);
        const pixel=ctx.getImageData(26,140,1,1).data;
        if(String(pixel)!=='22,79,197,255')throw Error('Legend outline '+pixel);
        images.push([img.width,img.height]);img.close();
      }
    }});
    try{
      q('#legend-copy').click();
      await wait(()=>q('[role=status]')?.textContent||images.length);
      return images;
    }finally{if(!window.study)delete navigator.clipboard}
  },'classOutline349:'+step);
  const title=await interact('edit');
  if(!title.includes(menu?'图例选项':'Legend Options'))throw Error(title);
  if(capture)await capture('legend','#legend-category-outline');
  const copy=()=>interact('copy');
  const copied=await (clipboardProbe?clipboardProbe(copy,1):copy());
  const highlighted=await interact('apply');
  if(capture)await capture('map','[data-panel] [stroke="#164fc5"]');
  const active=await wait(async()=>(await state()).windows.find(w=>w.id===view.id&&w.options?.appearance?.categoryOutlines?.[1]==='#164fc5'));
  const final=await image(active.id);
  if(String(copied)!==[final.width,final.height].join()||initial.base64===final.base64)throw Error('Legend changed '+copied);
  const {view:other}=await open({categoryOutlines:['#ab2359','','']});
  if(other.options.appearance.categoryOutlines[0]!=='#ab2359')throw Error('Tool outline');
  let rejected=false;try{await call('geoda_view_update',{epoch,id:other.id,categoryOutlines:['blue']})}catch{rejected=true}
  if(!rejected)throw Error('Bad color');
  const cart=await open({kind:'cartogram',fields:['TOT_POP','2010_POP'],categoryOutlines:['','#a71696']});
  const key=await image(cart.view.id);
  if(key.width<400||key.height!==252)throw Error('Cartogram legend '+key.height);
  await save(wait);
  await toolbar(()=>{
    document.querySelector('[data-tool=CLOSE]').click();
    document.querySelector('.close-workspace [value=close]').click();
  });
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const restored=await wait(async()=>{
    const s=await state();
    const list=s.windows.filter(w=>w.kind==='mapView'||w.kind==='cartogram');
    return s.epoch!==epoch&&list.length===3&&list.every(w=>w.ready)&&list;
  });
  const colors=restored.map(w=>w.options.appearance?.categoryOutlines?.join());
  for(const v of [',#164fc5,','#ab2359,,',',#a71696'])if(!colors.includes(v))throw Error(JSON.stringify(colors));
  return {counts:view.summary.maps[0].counts,highlighted,copied,colors};
}
module.exports={classOutline};
