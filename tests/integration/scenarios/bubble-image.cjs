// Capture the final native image or browser ClipboardItem in memory, leaving
// the user's real clipboard untouched. Compare with the remote PNG path.
async function bubbleImage({call,toolbar,drive,clipboardProbe}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const fields=['peduc_20','pserv_20','pepov_20'];
  if(clipboardProbe)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const {view}=await call('geoda_view_open',{epoch,kind:'bubble',fields,colorField:'Region',theme:'unique'});
  const id=view.id;
  const png=async(target,part)=>{
    const image=await call('geoda_plot_image',{epoch,id:target,part});
    if(image.id!==target||image.part!==part||image.mimeType!=='image/png'||!image.base64.startsWith('iVBORw0KGgo')||image.base64.length<1500)
      throw Error('Invalid '+part);
    return [image.width,image.height];
  };
  const expected=[await png(id,'legend'),await png(id,'plot')];
  if(expected[0][1]!==512||expected[1][0]<=expected[0][0])throw Error('Unexpected dimensions '+JSON.stringify(expected));
  const copy=()=>drive('study',async()=>{
    const root=document.querySelector('.m20'),q=s=>root.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<350;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+root.innerText.slice(-240));
    };
    const images=[];
    if(!window.study)Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
      async write([item]){
        const blob=await item.getType('image/png');
        const bitmap=await createImageBitmap(blob);
        images.push([bitmap.width,bitmap.height]);bitmap.close();
      }
    }});
    try{
      const context=el=>el.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true}));
      context(q('aside'));
      await wait(()=>q('[data-copy-legend]'));
      q('[data-copy-legend]').click();
      if(!window.study)await wait(()=>images.length===1);
      q('dialog button[type=submit]').click();
      await wait(()=>!q('dialog'));
      context(q('canvas'));
      await wait(()=>q('[data-submenu="Save & Export"]'));
      q('[data-submenu="Save & Export"]').click();
      await wait(()=>q('[data-back]'));
      q('[data-copy-plot]').click();
      if(!window.study)await wait(()=>images.length===2);
      return images;
    }finally{if(!window.study)delete navigator.clipboard}
  },'bubbleImage249');
  const copied=await (clipboardProbe?clipboardProbe(copy):copy());
  if(JSON.stringify(copied)!==JSON.stringify(expected))throw Error(JSON.stringify({copied,expected}));
  const matrix=await call('geoda_view_open',{epoch,kind:'matrix',fields});
  const matrixSize=await png(matrix.view.id,'plot');
  await call('geoda_view_close',{epoch,id});
  for(const target of [id,matrix.view.id]){
    let rejected=false;
    try{await call('geoda_plot_image',{epoch,id:target,part:'legend'})}catch{rejected=true}
    if(!rejected)throw Error('Stale window or missing legend was accepted');
  }
  return {copied,expected,matrixSize};
}
module.exports={bubbleImage};
