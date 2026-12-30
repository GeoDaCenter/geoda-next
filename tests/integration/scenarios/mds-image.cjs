async function mdsImage({call,toolbar,menu,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const {view:{id}}=await call('geoda_view_open',{epoch,kind:'mds',fields:['TOT_POP','WHITE','UNEMP']});
  const png=opts=>call('geoda_plot_image',{id,epoch,...opts});
  const image=await png({width:600,dpi:150});
  if(image.width!==600||image.height!==614)throw Error('Dimensions '+image.width+' '+image.height);
  const bytes=Uint8Array.from(atob(image.base64),c=>c.charCodeAt(0)),v=new DataView(bytes.buffer);
  if(v.getUint32(37)!==0x70485973||v.getUint32(41)!==5906||v.getUint32(45)!==5906)throw Error('pHYs');
  if((await png({height:522})).width!==510)throw Error('Set height');
  for(const invalid of [{width:600,height:400},{dpi:0},{width:6000}]){
    let rejected=false;
    try{await png(invalid)}catch{rejected=true}
    if(!rejected)throw Error(JSON.stringify(invalid));
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector(s);
    const wait=async f=>{for(let i=0;i<350;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    const set=async(s,value)=>{
      const el=q(s);
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
      el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
      await wait(()=>q(s)?.value===value);
    };
    q('[data-embedding-plot]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true}));
    await wait(()=>q('[data-submenu="Save & Export"]'));q('[data-submenu="Save & Export"]').click();
    await wait(()=>q('[data-save-plot]'));q('[data-save-plot]').click();
    const w='[data-image-side=width]',h='[data-image-side=height]',u='[data-image-units]',dpi='[data-image-dpi]';
    await wait(()=>q(w));
    if(q(w).value!=='1000'||q(h).value!=='1023'||q(dpi).value!=='300'||q(u).value!=='pixels')throw Error('Defaults');
    await set(w,'800');await wait(()=>q(h).value==='818');
    await set(u,'inches');await wait(()=>q(w).value==='2.67');
    await set(u,'pixels');await wait(()=>q(w).value==='800');
    await set(h,'522');await wait(()=>q(w).value==='510');
    await set(dpi,'15');await wait(()=>q('.image-dimensions button[type=submit]').disabled);
    await set(dpi,'150');await set(u,'mm');await set(w,'101.6');
    await wait(()=>q('.image-dimensions output').innerText.includes('600 × 614'));
  },'mdsImage261');
  if(capture)await capture('mds-dimensions');
  const web=await drive('study',async()=>{
    const submit=()=>document.querySelector('.image-dimensions button[type=submit]').click();
    if(window.study){submit();return null}
    const create=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;
    let blob;
    try{
      URL.createObjectURL=b=>{blob=b;return create.call(URL,b)};
      HTMLAnchorElement.prototype.click=function(){};
      submit();
      for(let i=0;i<350&&!blob;i++)await new Promise(r=>setTimeout(r,20));
      const bytes=new DataView(await blob.arrayBuffer());
      return [bytes.getUint32(16),bytes.getUint32(20),bytes.getUint32(41)];
    }finally{URL.createObjectURL=create;HTMLAnchorElement.prototype.click=click}
  },'mdsImage261');
  if(!menu&&String(web)!=='600,614,5906')throw Error('Download '+web);
  return {expectedWidth:600,expectedHeight:614,pixelsPerMeter:v.getUint32(41),web};
}
module.exports={mdsImage};
