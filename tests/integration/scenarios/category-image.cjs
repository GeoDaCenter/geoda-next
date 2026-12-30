async function categoryImage({menu,call,toolbar,drive,capture,clipboardProbe}){
  const sample=name=>require('./classic-menus.cjs').sample(toolbar,call,name);
  const epoch=await sample('Oaxaca');
  if(capture)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await menu('Map','map-custom-new');
  await drive('study',async()=>{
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
  },'categoryImage446');
  const base={epoch,field:'ppov_10',title:'Preview',k:5,source:'geoquantile'};
  const {revision}=await call('geoda_workspace_state',{});
  const batch=await call('geoda_custom_breaks',{...base,action:'select',revision,categories:[1,3,5],mode:'replace'});
  const preview=await call('geoda_custom_breaks',{...base,action:'preview',image:'svg',background:'#324159'});
  if(preview.revision!==batch.revision||preview.selectedCounts.join()!=='114,0,114,0,114'||
     !preview.svg.includes('#324159')||!preview.svg.includes('ppov_10')||preview.svg.split('#fe681a').length!==4)
    throw Error('Preview '+JSON.stringify(preview.selectedCounts));
  const interact=step=>drive('study',async step=>{
    const q=s=>document.querySelector('.category-editor '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){
        if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
        if(f())return;
        await new Promise(r=>setTimeout(r,20));
      }
      throw Error(String(f));
    };
    await wait(()=>q('[data-category="5"] i'));
    q('#category-options').click();
    await wait(()=>q('.lisa-actions:not([hidden]) [data-cat-copy]'));
    if(step.endsWith(':save')){
      q('[data-cat-image]').click();
      await wait(()=>q('.image-dimensions[open]'));
      const el=q('[data-image-side=width]');
      if(el.value!=='600'||q('[data-image-dpi]').value!=='300')throw Error('Defaults');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'900');
      el.dispatchEvent(new Event('input',{bubbles:true}));
      await wait(()=>q('[data-image-side=height]').value==='750');
      return;
    }
    if(step.endsWith(':copy')){
    const images=[];
    if(!window.study)Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
      async write([item]){
        const image=await createImageBitmap(await item.getType('image/png'));
        images.push([image.width,image.height]);image.close();
      }
    }});
    try{
      q('[data-cat-copy]').click();
      if(!window.study)await wait(()=>images.length===1);
      return images;
    }finally{if(!window.study)delete navigator.clipboard}

    }
  },'categoryImage446:'+step);
  const copied=await (clipboardProbe?clipboardProbe(()=>interact('copy'),1):interact('copy'));
  if(String(copied)!=='1200,1000')throw Error('Copy '+copied);
  await interact('save');
  if(capture)await capture('dimensions','.image-dimensions[open]');
  const web=await drive('study',async()=>{
      const submit=()=>document.querySelector('.image-dimensions button[type=submit]').click();
      if(window.study){submit();return}
      const create=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;
      let result;
      try{
        URL.createObjectURL=b=>{if(b.type==='image/png')result=b;return create.call(URL,b)};
        HTMLAnchorElement.prototype.click=function(){};
        submit();
        for(let i=0;i<300&&!result;i++)await new Promise(r=>setTimeout(r,20));
        const bitmap=await createImageBitmap(result);
        const size=[bitmap.width,bitmap.height];bitmap.close();return size;
      }finally{URL.createObjectURL=create;HTMLAnchorElement.prototype.click=click}

  },'categoryImage446');
  if(!clipboardProbe&&String(web)!=='900,750')throw Error('Save '+web);
  return {copied,web,counts:preview.selectedCounts};
}
module.exports={categoryImage};
