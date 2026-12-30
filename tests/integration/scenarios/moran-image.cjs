async function moranImage({call,toolbar,menu,drive,capture,clipboardProbe}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const weights=args=>call('geoda_weights',{epoch,...args});
  await weights({action:'create',kind:'knn',k:4,idField:'area_num_1',name:'K4'});
  await weights({action:'create',kind:'inclusive',matrices:['K4'],name:'Classic230symmetric'});
  const {view}=await call('geoda_view_open',{epoch,kind:'moran',fields:['TOT_POP'],weights:'Classic230symmetric',regimes:true});
  const id=view.id;
  const {rows}=await call('geoda_moran_results',{epoch,id});
  // Fixed cohort from the classic brush. Border point 30 lies within 2 px
  // of the screenshot edge; avoid relying on rounded screen coordinates.
  const keys=['1','2','3','14','15','16','19','22','23','28','30','66','77'];
  if(!keys.every(k=>rows.some(r=>r.key===k)))throw Error('Missing Chicago community');
  if(keys.length!==13||+view.summary.i.toFixed(3)!==.374)throw Error(JSON.stringify({keys,i:view.summary.i}));
  const {revision}=await call('geoda_workspace_state',{});
  await call('geoda_selection',{epoch,revision,keys,mode:'replace'});
  const panel=await drive('study',async()=>{
    const read=()=>Array.from(document.querySelectorAll('.mor-panels .mor-panel'),p=>({
      i:Number(Number(p.querySelector('strong').dataset.moranI).toFixed(3)),
      bound:+p.dataset.moranBound,width:p.offsetWidth,visible:p.querySelector('canvas[role=img]')?.dataset.visible}));
    for(let j=0;j<400;j++){
      const p=read();
      if(p.length===3&&p.every(v=>v.visible&&Number.isFinite(v.i)))return p;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(JSON.stringify(read()));
  },'moranImage284');
  if(panel.map(v=>v.i).join()!=='-0.039,0.374,0.291'||panel.some(p=>p.bound!==3.5)||panel[1].width<panel[0].width*1.3)
    throw Error(JSON.stringify(panel));
  if(capture)await capture('regimes','.mor-root');
  const image=await call('geoda_plot_image',{epoch,id});
  if(image.width<panel.reduce((n,p)=>n+p.width,0)||image.base64.length<5000)throw Error('Cropped image '+image.width);
  const copy=()=>drive('study',async()=>{
    const q=s=>document.querySelector('.mor-root '+s);
    const wait=async f=>{for(let j=0;j<300;j++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    const images=[];
    if(!window.study)Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
      async write([item]){
        const bitmap=await createImageBitmap(await item.getType('image/png'));
        images.push([bitmap.width,bitmap.height]);bitmap.close();
      }
    }});
    try{
      q('[data-moran-panel=full] canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true}));
      await wait(()=>q('[data-submenu="Save & Export"]'));
      q('[data-submenu="Save & Export"]').click();
      await wait(()=>q('[data-copy-moran]'));
      q('[data-copy-moran]').click();
      if(!window.study)await wait(()=>images.length);
      return images;
    }finally{if(!window.study)delete navigator.clipboard}
  },'moranImage284');
  const copied=await (clipboardProbe?clipboardProbe(copy,1):copy());
  if(String(copied)!==String([image.width,image.height]))throw Error('Copy '+copied);
  return {panel,copied,selected:keys.length};
}
module.exports={moranImage};
