async function output(){
  const q=s=>document.querySelector('[data-study=cartogram] '+s);
  async function wait(test){
    for(let i=0;i<250;i++){
      if(test())return;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error(String(test)+' '+document.body.innerText.slice(-240));
  }
  const menu=()=>q('[data-panel]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:100,clientY:80}));
  await wait(()=>q('.cart-status'));
  q('circle[data-slot]').dispatchEvent(new PointerEvent('pointerover',{bubbles:true}));
  await wait(()=>q('.cart-status').textContent.includes('#1 ('));
  const status=q('.cart-status').textContent;
  menu();await wait(()=>q('[data-cart-status]'));
  q('[data-cart-status]').click();await wait(()=>!q('.cart-status'));
  if(!q('[data-cart-image]'))menu();
  await wait(()=>q('[data-cart-image]'));
  if(q('[data-cart-selection]').disabled)throw Error('Save Selection must support assigning all unselected rows');
  async function save(){
    q('[data-cart-image]').click();
    await wait(()=>q('[data-layout-save]'));
    q('[data-layout-save]').click();
    await wait(()=>q('.image-dimensions button[type=submit]'));
    q('.image-dimensions button[type=submit]').click();
  }
  if(window.study){
    await save();
    return {status};
  }
  const click=HTMLAnchorElement.prototype.click;
  const create=URL.createObjectURL;
  let blob;
  URL.createObjectURL=function(value){
    if(value.type==='image/png')blob=value;
    return create.call(URL,value);
  };
  try{
    HTMLAnchorElement.prototype.click=function(){
      if(!this.download.endsWith('.png')||!blob)throw Error('Expected a PNG download');
    };
    await save();
    await wait(()=>blob);
    const png=await createImageBitmap(await blob);
    const width=png.width;
    png.close();
    if(width<=1240)throw Error('Missing legend');
    return {status,width};
  }finally{URL.createObjectURL=create;HTMLAnchorElement.prototype.click=click}
}
async function cartOutput({toolbar,call,drive}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Ceara');
  await call('geoda_view_open',{epoch,kind:'cartogram',fields:['housing','sanitation'],status:true,shape:'circle'});
  return drive('study',output,'map');
}
module.exports={cartOutput};
