async function cartLayout({call,toolbar,drive,menu,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Ceara');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const {view}=await call('geoda_view_open',{epoch,kind:'cartogram',fields:['housing','sanitation']});
  const image=args=>call('geoda_plot_image',{epoch,id:view.id,...args});
  const png=await image({}),key=await image({part:'legend'});
  if(png.mimeType!=='image/png'||png.width!==1592||png.height!==1106||key.height===png.height)throw Error('Cartogram extent');
  const bitmap=async show=>{
    const img=await image({height:553,dpi:150,layout:{x:1,y:0,scale:.32,show,transparent:false},format:'bmp'});
    const bytes=atob(img.base64);
    if(img.width!==796||img.height!==553||img.mimeType!=='image/bmp'||bytes.slice(0,2)!=='BM')throw Error('Bitmap');
    return bytes.slice(54);
  };
  const on=await bitmap(true),off=await bitmap(false);
  let changed=0,marks=0;
  for(let i=0;i<on.length;i+=3){
    if(on.slice(i,i+3)!==off.slice(i,i+3)){
      changed++;
      if(i%2388<1194)throw Error('Legend moved circles');
    }
    if(off.slice(i,i+3)!==off.slice(0,3))marks++;
  }
  if(changed<100||marks<5000)throw Error('Blank image');
  const label=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=cartogram] '+s);
    const wait=async f=>{for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    q('[data-panel]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:150,clientY:120}));
    await wait(()=>q('[data-cart-image]'));
    if(!q('[data-cart-copy]')||!q('[data-compare-cart]'))throw Error('Missing command');
    q('[data-cart-image]').click();
    await wait(()=>q('.layout-frame img')?.naturalWidth);
    const key=()=>q('[data-layout-legend]'),show=q('[data-layout-show]'),bg=q('[data-layout-transparent]');
    if(!show.checked||!bg.checked||!key())throw Error('Legend defaults');
    show.click();await wait(()=>!key()&&bg.disabled);
    show.click();await wait(()=>key()&&!bg.disabled);
    bg.click();
    const x=parseFloat(key().style.left);
    key().dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',shiftKey:true,bubbles:true}));
    await wait(()=>parseFloat(key().style.left)>x);
    q('[data-layout-save]').click();
    await wait(()=>q('[data-image-dpi]'));
    if(q('[data-image-dpi]').value!=='300'||q('[data-image-side=height]').value!=='1106')throw Error('Image dimensions');
    q('.image-dimensions button[type=button]').click();
    await wait(()=>!q('.image-dimensions'));
    return q('.lisa-layout').getAttribute('aria-label');
  },'cartLayout498');
  if(label!==(menu?'图表布局预览':'Canvas Layout Preview'))throw Error(label);
  if(capture)await capture('cart-layout','.lisa-layout');
  return {label,marks,changed,width:png.width,height:png.height};
}
module.exports={cartLayout};
