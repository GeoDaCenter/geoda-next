async function plotLayout({call,toolbar,drive,menu,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const fields=['peduc_20','pserv_20','pepov_20'],results=[];
  for(const kind of ['pcp','bubble']){
    const {view}=await call('geoda_view_open',{epoch,kind,fields,...(kind==='pcp'?{standard:true}:{})});
    const image=args=>call('geoda_plot_image',{epoch,id:view.id,width:800,dpi:150,...args});
    for(const args of [{layout:{scale:3}},{layout:{},part:'legend'},{height:600}]){
      if(await image(args).then(()=>true,()=>false))throw Error('Invalid layout');
    }
    const layout={scale:.52,x:1,y:0,transparent:false};
    const bmp=async show=>{
      const img=await image({format:'bmp',layout:{...layout,show}});
      const bytes=atob(img.base64);
      if(img.width!==800||img.mimeType!=='image/bmp'||bytes.slice(0,2)!=='BM')throw Error('Bitmap');
      return bytes.slice(54);
    };
    const on=await bmp(true),off=await bmp(false);
    let changed=0,left=0;
    for(let i=0;i<on.length;i+=3){
      if(on[i]!==off[i]||on[i+1]!==off[i+1]||on[i+2]!==off[i+2]){
        changed++;if(i%2400<1200)throw Error('Legend moved chart');
      }
      if(i%2400<1200&&off.slice(i,i+3)!==off.slice(0,3))left++;
    }
    if(changed<100||left<400)throw Error('Missing legend or plot '+[changed,left]);
    const png=await image({layout});
    if(png.mimeType!=='image/png'||png.width!==800||png.height*2400!==off.length)throw Error('PNG');
    const title=await drive('study',async step=>{
      const root=document.querySelector('.m20[data-explore='+step.split(':')[1]+']'),q=s=>root.querySelector(s);
      const wait=async f=>{
        for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
        throw Error(String(f)+' '+root.innerText.slice(-160));
      };
      q('canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:250,clientY:180}));
      await wait(()=>q('[data-submenu="Save & Export"]'));
      q('[data-submenu="Save & Export"]').click();
      await wait(()=>q('[data-save-plot]')?.getBoundingClientRect().height);
      q('[data-save-plot]').click();
      await wait(()=>q('.layout-frame img')?.naturalWidth);
      const legend=()=>q('[data-layout-legend]'),show=q('[data-layout-show]'),transparent=q('[data-layout-transparent]');
      if(!show.checked||!transparent.checked||!legend())throw Error('Layout defaults');
      show.click();await wait(()=>!legend()&&transparent.disabled);
      show.click();await wait(()=>legend()&&!transparent.disabled);
      transparent.click();
      const x=parseFloat(legend().style.left);
      legend().dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',shiftKey:true,bubbles:true}));
      await wait(()=>parseFloat(legend().style.left)>x);
      if([...q('[data-layout-format]').options].map(o=>o.value).join()!=='bmp,png')throw Error('Image formats');
      return q('.lisa-layout').getAttribute('aria-label');
    },'plotLayout449:'+kind);
    if(title!==(menu?'图表布局预览':'Canvas Layout Preview'))throw Error(title);
    if(capture)await capture(kind,'.m20[data-explore='+kind+'] .layout-frame');
    const saved=await drive('study',async step=>{
      const q=s=>document.querySelector('.m20[data-explore='+step.split(':')[1]+'] '+s);
      const wait=async f=>{for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
      q('[data-layout-save]').click();await wait(()=>q('[data-image-units]'));
      if(q('[data-image-side=width]').value!=='1592'||q('[data-image-dpi]').value!=='300')throw Error('Classic size');
      if(step.endsWith('pcp')){
        q('.image-dimensions button[type=button]').click();
        await wait(()=>!q('[data-image-units]'));
        q('[data-layout-close]').click();
        await wait(()=>!q('.lisa-layout')&&q('canvas'));
        return 'closed';
      }
      const submit=()=>q('.image-dimensions button[type=submit]').click();
      if(window.study){submit();return}
      const create=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;
      let result;
      try{
        URL.createObjectURL=b=>{if(b.type==='image/png')result=b;return create.call(URL,b)};
        HTMLAnchorElement.prototype.click=function(){};
        submit();await wait(()=>result);
        const bitmap=await createImageBitmap(result);
        const dims=[bitmap.width,bitmap.height];bitmap.close();return dims;
      }finally{URL.createObjectURL=create;HTMLAnchorElement.prototype.click=click}
    },'plotLayout449:'+kind);
    if(kind==='bubble'&&!menu&&saved?.[0]!==1592)throw Error('Download '+saved);
    results.push({kind,title,changed,left,height:png.height,saved});
  }
  return results;
}
module.exports={plotLayout};
