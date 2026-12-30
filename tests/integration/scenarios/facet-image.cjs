async function facetImage({call,toolbar,drive,menu,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const fields=['peduc_20','pheal_20','ppov_20'],results=[];
  for(const facet of ['histogram','scatter','box','map']){
    const map=facet==='map';
    const {view}=await call('geoda_view_open',{epoch,kind:'conditional',facet,
      fields:facet==='scatter'?[...fields,'pepov_20']:fields,hm:'geoquantile',vm:'geoquantile',hk:2,vk:2,
      ...(map?{theme:'box15'}:{})});
    const image=args=>call('geoda_plot_image',{epoch,id:view.id,...args});
    const layout=map?{width:820,layout:{transparent:false,x:1,y:1,scale:.55}}:{};
    if(!map&&await image({layout:{}}).then(()=>true,()=>false))throw Error('Unexpected layout');
    const bmp=await image({...layout,format:'bmp'});
    const bytes=atob(bmp.base64);
    if(bmp.mimeType!=='image/bmp'||bytes.slice(0,2)!=='BM'||bytes.length!==54+((bmp.width*3+3)&~3)*bmp.height)throw Error('BMP');
    if(map){
      if(view.summary.counts.join()!=='151,136,130,153'||view.summary.legend.map(c=>c.count).join()!=='17,124,144,143,142,0')throw Error(JSON.stringify(view.summary.legend));
      const plain=await image({width:820,layout:{show:false},format:'bmp'});
      if(plain.base64===bmp.base64||bmp.width!==820||bmp.height!==Math.floor(820*562/758))throw Error('Map legend');
    }
    await drive('study',async step=>{
      const q=s=>document.querySelector('.m20[data-explore=conditional] '+s);
      const wait=async f=>{
        for(let i=0;i<400;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
        throw Error(String(f)+' '+q('[role=alert]')?.textContent);
      };
      const map=step.endsWith(':map');
      const target=map?'[data-micromap]':'canvas';
      await wait(()=>q(target));
      q(target).dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:250,clientY:180}));
      await wait(()=>q('[data-submenu="Save & Export"]'));
      q('[data-submenu="Save & Export"]').click();
      await wait(()=>q('[data-save-plot]')?.getBoundingClientRect().height);
      const f=q('[data-conditional-format]');
      if(map){
        if(f)throw Error('Duplicate format');
        q('[data-save-plot]').click();
        await wait(()=>q('.layout-frame img')?.naturalWidth===1592);
        const title=q('.lisa-layout').getAttribute('aria-label');
        if(title!==(window.study?'图表布局预览':'Canvas Layout Preview')||!q('[data-layout-legend]'))throw Error(title);
        const xml=decodeURIComponent(q('[data-layout-legend] img').src);
        if(!xml.includes('ppov_20')||!xml.includes('(124)'))throw Error('Wrong category labels');
        return;
      }
      if(f.options.length!==2)throw Error('Direct formats');
      f.value='bmp';f.dispatchEvent(new Event('change',{bubbles:true}));
      await wait(()=>f.value==='bmp');
      if(!window.study){
        const original=HTMLAnchorElement.prototype.click,create=URL.createObjectURL;
        const files=new Map();
        let file;
        try{
          URL.createObjectURL=b=>{const url=create.call(URL,b);files.set(url,b);return url};
          HTMLAnchorElement.prototype.click=function(){if(this.download.endsWith('.bmp'))file=files.get(this.href)};
          q('[data-save-plot]').click();await wait(()=>file);
          const bitmap=await createImageBitmap(file);
          if(bitmap.width!==q('canvas').width||bitmap.height!==q('canvas').height)throw Error('Wrong BMP dimensions');
          bitmap.close();
        }finally{URL.createObjectURL=create;HTMLAnchorElement.prototype.click=original}
      }
    },'facetImage450:'+facet);
    results.push({facet,width:bmp.width,height:bmp.height});
    if(!map)await call('geoda_view_close',{epoch,id:view.id});
  }
  if(capture)await capture('layout','.m20 .layout-frame');
  await drive('study',async()=>{
    const q=s=>document.querySelector('.m20 '+s);
    q('[data-layout-save]').click();
    for(let i=0;i<250&&!q('[data-image-dpi]');i++)await new Promise(r=>setTimeout(r,20));
    if(q('[data-image-dpi]').value!=='300')throw Error('Map dpi');
    if(window.study)q('.image-dimensions button[type=submit]').click();
  },'facetImage450');
  return results;
}
module.exports={facetImage};
