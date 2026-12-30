async function moranLabels({call,toolbar,menu,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const {revision}=await call('geoda_workspace_state',{});
  await call('geoda_selection',{epoch,revision,keys:['1','2','3','14','15','16','19'],mode:'replace'});
  const {view}=await call('geoda_view_open',{epoch,kind:'moran',fields:['INCPERCAP'],regimes:true,seed:123456789,permutations:99});
  const info=await drive('study',async()=>{
    const q=s=>document.querySelector('.mor-root '+s);
    const wait=async f=>{for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    await wait(()=>q('[data-cross72]'));
    if(!Number.isFinite(Number(q('[data-moran-panel=selected] strong').dataset.moranI)))throw Error('Stale regime');
    q('#moran23-options').click();
    await wait(()=>q('#moran23-random'));
    q('#moran23-random').click();
    await wait(()=>q('#mor-keep:enabled'));
    q('#mor-keep').click();
    await wait(()=>q('[data-kept72]'));
    return {edge:q('[data-cross72]').innerText,kept:q('.interpret72').innerText,p:+q('[data-moran-p]').dataset.moranP};
  },'moranLabels285');
  if(!info.edge.includes(menu?'条有向连接':'directed links')||!info.kept.includes(menu?'置换检验':'permutation z-scores')||info.p!==view.summary.random.p)
    throw Error(JSON.stringify(info));
  if(capture)await capture('comparison','.mor-root');
  const web=await drive('study',async()=>{
    const q=s=>document.querySelector('.mor-root '+s);
    async function wait(f){for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))}
    q('#moran23-done').click();
    await wait(()=>q('#moran23-options:enabled'));q('#moran23-options').click();
    await wait(()=>q('[data-submenu="Save & Export"]'));q('[data-submenu="Save & Export"]').click();
    await wait(()=>q('[data-save-moran]'));
    if(window.study){q('[data-save-moran]').click();return null}
    const click=HTMLAnchorElement.prototype.click,create=URL.createObjectURL;
    let blob;
    try{
      URL.createObjectURL=b=>{blob=b;return create.call(URL,b)};
      HTMLAnchorElement.prototype.click=function(){};
      q('[data-save-moran]').click();
      await wait(()=>blob);
      const bitmap=await createImageBitmap(await blob);
      const surface=document.createElement('canvas');
      surface.width=bitmap.width;surface.height=bitmap.height;
      const ctx=surface.getContext('2d');
      ctx.drawImage(bitmap,0,0);bitmap.close();
      return [0,.375,.75].map(x=>{
        const data=ctx.getImageData(x*surface.width,0,surface.width/4,surface.height).data;
        let ink=0;
        for(let j=0;j<data.length;j+=4)if(Math.max(data[j],data[j+1],data[j+2])-Math.min(data[j],data[j+1],data[j+2])>28)ink++;
        return ink;
      });
    }finally{URL.createObjectURL=create;HTMLAnchorElement.prototype.click=click}
  },'moranLabels285');
  if(web?.some(v=>v<100))throw Error('Empty panel '+web);
  return {p:info.p,edge:info.edge,web};
}
module.exports={moranLabels};
