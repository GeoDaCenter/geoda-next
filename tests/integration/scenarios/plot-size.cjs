async function plotSize({toolbar,call,drive,menu,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const images=[];
  for(const [kind,fields,options] of [
    ['HISTOGRAM',['ppov_20'],{showStats:true,intervals:7}],
    ['box',['ppov_20'],{showStats:true}],
    ['SCATTER',['ppov_20','ppov_10'],{statistics:true}]
  ]){
    if(menu&&process.env.SCATTER_SAVE_ONLY&&kind!=='SCATTER')continue;
    const {view}=await call('geoda_view_open',{epoch,kind,fields,...options});
    const png=opts=>call('geoda_plot_image',{epoch,id:view.id,...opts});
    if(await png({height:600,width:300}).then(()=>true,()=>false))throw Error('Two dimensions accepted');
    const img=await png({width:960,dpi:150});
    const bytes=atob(img.base64);
    if(bytes.slice(37,41)!=='pHYs')throw Error('Missing pixel density');
    const ppm=[41,42,43,44].reduce((n,k)=>n*256+bytes.charCodeAt(k),0);
    if(img.width!==960||bytes.slice(1,4)!=='PNG'||bytes.length<4000||ppm!==5906)throw Error(JSON.stringify([kind,img.width,bytes.length,ppm]));
    const ui=await drive('study',async step=>{
      const q=s=>document.querySelector('.xp-root '+s);
      const wait=async f=>{
        for(let i=0;i<350;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
        throw Error(String(f)+' '+q('[role=alert]')?.textContent);
      };
      const set=(s,v)=>{
        const el=q(s);Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);
        el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
      };
      await wait(()=>q('canvas'));
      const canvas=q('canvas');
      canvas.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:250,clientY:120}));
      await wait(()=>q('[data-submenu="Save & Export"]'));
      q('[data-submenu="Save & Export"]').click();
      await wait(()=>q('[data-plot-export]')?.getBoundingClientRect().height);
      q('[data-plot-export]').click();
      await wait(()=>q('.image-dimensions[open]'));
      const width=q('[data-image-side=width]'),height=q('[data-image-side=height]');
      const w=Number(width.value),h=Number(height.value);
      if(w!==canvas.clientWidth*2||h<=canvas.clientHeight*2||q('[data-image-dpi]').value!=='300')throw Error('Footer '+[w,h,canvas.clientWidth,canvas.clientHeight]);
      set('[data-image-units]','inches');
      await wait(()=>Math.abs(+width.value-w/300)<.006);
      set('[data-image-side=width]','3');
      await wait(()=>width.value==='3');
      set('[data-image-units]','mm');
      await wait(()=>width.value==='76.2');
      if(!step.endsWith('SCATTER'))q('.image-dimensions button[type=button]').click();
      return {w,h,ratio:h/w};
    },'plotSize447:'+kind);
    if(Math.abs(ui.ratio-img.height/960)>.002)throw Error('Different aspect ratios');
    images.push({kind,width:img.width,height:img.height,ppm});
    if(kind!=='SCATTER')await call('geoda_view_close',{epoch,id:view.id});
  }
  if(capture)await capture('physical','.s19 .image-dimensions');
  const saved=await drive('study',async()=>{
    const q=s=>document.querySelector('.s19 .image-dimensions '+s);
    if(window.study){
      if(!q('form').checkValidity())throw Error('Invalid dimensions '+q('input:invalid')?.validationMessage);
      q('button[type=submit]').click();
      await new Promise(requestAnimationFrame);
      if(q('form'))throw Error('Dimensions still open');
      for(let i=0;i<25;i++){
        const error=document.querySelector('.s19 [role=alert]');
        if(error)throw Error(error.textContent);
        await new Promise(r=>setTimeout(r,20));
      }
    }
    else{
      const create=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;
      let result;
      try{
        URL.createObjectURL=b=>{if(b.type==='image/png')result=b;return create.call(URL,b)};
        HTMLAnchorElement.prototype.click=function(){};
        q('button[type=submit]').click();
        for(let i=0;i<300&&!result;i++)await new Promise(r=>setTimeout(r,20));
        const img=await createImageBitmap(result);
        const ctx=new OffscreenCanvas(img.width,img.height).getContext('2d');
        ctx.drawImage(img,0,0);
        const footer=ctx.getImageData(0,img.height-45,img.width,45).data;
        if(img.width!==900||new Set(footer.filter((_,i)=>!(i%4))).size<10)throw Error('Missing statistics in saved plot');
        const size=[img.width,img.height];img.close();return size;
      }finally{URL.createObjectURL=create;HTMLAnchorElement.prototype.click=click}
    }
  },'plotSize447');
  return {images,saved};
}
module.exports={plotSize};
