async function pairImage({menu,toolbar,call,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ItalyBanks');
  if(menu)await toolbar(()=>{
    localStorage.setItem('geoda-next.language','zh');
    localStorage.setItem('geoda-next.appearance.v1','dark');
  });
  const open=async(kind,options)=>(await call('geoda_view_open',{epoch,kind,fields:['LLP_16'],coordinates:['COORD_X','COORD_Y'],cutoff:150000,...options})).view;
  const report=await open('spatialCorrelogram',{intervals:15});
  const csv=await drive('study',async()=>{
    const q=s=>document.querySelector('.pairs23 '+s);
    for(let i=0;i<200&&!q('[data-lowess76]');i++)await new Promise(r=>setTimeout(r,20));
    const colors=Array.from(document.querySelectorAll('.pairs23 [data-bin] rect:first-of-type'),e=>e.getAttribute('fill'));
    const ticks=Array.from(document.querySelectorAll('[data-distance-tick]'),e=>e.getBoundingClientRect());
    if(colors.length!==15||colors[8]!=='#cab2d6'||colors[9]!=='#6a3d9a'||colors[0]!==colors[10]||
      !q('[data-lowess76]').getAttribute('d').includes('Q')||ticks.length<5||ticks.some((t,i)=>i&&ticks[i-1].right>t.left))throw Error(String(colors)+' '+ticks.length);
    return {paper:q('.pair-chart path').getAttribute('fill'),status:q('.pair-readout').innerText};
  },'pairImage287');
  if(!csv.status.includes(menu?'字段单位':'field units')||menu&&csv.paper!=='#141d27')throw Error(JSON.stringify(csv));
  if(capture)await capture('palette','.pairs23');
  const read=async(view,h)=>{
    const {width,height,base64}=await call('geoda_plot_image',{epoch,id:view.id,width:720,dpi:150});
    if(width!==720||height!==h||base64.length<8000)throw Error('PNG '+width+' '+height+' '+base64.length);
    return base64.length;
  };
  const corr=await read(report,390);
  await call('geoda_view_close',{epoch,id:report.id});
  const scatter=await open('distanceScatter',{valueRange:[0,1.5]});
  const dist=await read(scatter,393);
  await drive('study',async()=>{
    const q=s=>document.querySelector('.pairs23 '+s);
    const wait=async f=>{for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    if(!q('[data-fit]').getAttribute('d').includes('Q'))throw Error('LOESS curve');
    q('.pair-chart').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2}));
    await wait(()=>q('[data-submenu="Save & Export"]'));q('[data-submenu="Save & Export"]').click();
    await wait(()=>q('[data-save-plot]'));q('[data-save-plot]').click();
    await wait(()=>q('[data-image-side=height]'));
    if(q('[data-image-side=height]').value!=='545')throw Error('Wrong aspect ratio');
  },'pairImage287');
  if(capture)await capture('dimensions','.pairs23');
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
  },'pairImage287');
  if(!menu&&String(web)!=='1000,545')throw Error('Download '+web);
  return {corr,dist,web,chart:csv};
}
module.exports={pairImage};
