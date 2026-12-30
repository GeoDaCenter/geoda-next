async function plotOpacity({call,toolbar,menu,menuItems,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menuItems)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<450;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  await menu('File','preferences');
  const label=await drive('study',async()=>{
    const q=s=>document.querySelector(s),tick=()=>new Promise(requestAnimationFrame);
    const input=q('#pref-plot-alpha');
    if(input.value!=='50'||input.getAttribute('aria-valuetext')!=='0.80')throw Error('Plot default');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'0');
    input.dispatchEvent(new Event('input',{bubbles:true}));await tick();
    const text=q('.plot-profile legend').innerText;
    q('.pref128 button[type=submit]').click();
    return text;
  },'plotOpacity508');
  if(label!==(menuItems?'图表选区透明度':'Plot selection transparency'))throw Error(label);
  await wait(()=>toolbar(()=>localStorage.getItem('geoda-next.plot-alpha.v1')==='0'));
  const fields=['ppov_20','pfood_20'];
  const {rows}=await call('geoda_table_read',{epoch,fields,limit:15});
  await call('geoda_selection',{epoch,revision:(await state()).revision,keys:rows.map(r=>r.key),mode:'replace'});
  const {view}=await call('geoda_view_open',{epoch,kind:'SCATTER',fields,point:'#088c31',background:'#ffffff',linear:false});
  const id=view.id,patch=options=>call('geoda_view_update',{epoch,id,...options});
  const active=async alpha=>wait(async()=>(await state()).windows.find(w=>w.ready&&w.id===id&&w.summary?.unselectedAlpha===alpha));
  const first=await active(0);
  if(first.summary.marked!==15||first.summary.n!==570||first.options.unselectedAlpha!=null)throw Error('Inherited opacity');
  const pixels=async()=>{
    const {base64}=await call('geoda_plot_image',{epoch,id,width:1050,dpi:150});
    return drive('study',async step=>{
      const im=new Image();
      im.src='data:image/png;base64,'+step.split(':')[1];await im.decode();
      const ctx=Object.assign(document.createElement('canvas'),{width:im.width,height:im.height}).getContext('2d');
      ctx.drawImage(im,0,0);
      const d=ctx.getImageData(0,0,im.width,im.height).data;
      let green=0,orange=0;
      for(let i=0;i<d.length;i+=4){
        if(d[i+1]>d[i]+48&&d[i+1]>d[i+2]+35)green++;
        if(d[i]>245&&d[i+1]<120&&d[i+2]<32)orange++;
      }
      const el=document.querySelector('.s19 canvas');
      const renderer=el.dataset.renderer;
      if(el.dataset.gpuError?.includes('validation'))throw Error(el.dataset.gpuError);
      return {green,orange,renderer};
    },'plotOpacity508:'+base64);
  };
  const selected=await pixels();
  if(selected.green<50||selected.orange)throw Error(JSON.stringify(selected));
  if(capture)await capture('rings','.s19');
  if(await patch({unselectedAlpha:256}).then(()=>true,()=>false))throw Error('Invalid alpha');
  await patch({unselectedAlpha:255});
  const all=await active(255);
  const full=await pixels();
  if(full.orange||full.green<selected.green*5||all.summary.full.slope.value!==first.summary.full.slope.value)throw Error(JSON.stringify([selected,full]));
  await patch({useProfileAlpha:true});
  const back=await active(0);
  if(back.options.unselectedAlpha!=null)throw Error('Override retained');
  return {label,selected,full};
}
module.exports={plotOpacity};
