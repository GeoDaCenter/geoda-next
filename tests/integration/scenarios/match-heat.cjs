async function matchHeat({call,toolbar,menu,drive,capture,save,reopen},independent=false){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,menu?'Carjackings':'ItalyBanks');
  if(menu)await toolbar(()=>{localStorage.setItem('geoda-next.language','zh');window.dispatchEvent(new Event('geoda-next.language'))});
  const state=()=>call('geoda_workspace_state',{});
  const wait=async(f,label)=>{
    for(let i=0;i<500;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error(label||String(f));
  };
  const kind=independent?'mapView':'neighborMatch',visit=independent?'mapHeat505':'matchHeat323';
  const {view}=await call('geoda_view_open',{epoch,kind,...(independent?
    {fields:[menu?'Beat':'XKM'],style:'geoquantile',k:5,basemap:menu?'earth':'none'}:
    {connections:false,fields:menu?['Beat']:['XKM','YKM'],epsg:4326})});
  const id=view.id;
  const got=await drive('study',async visit=>{
    const map=visit==='mapHeat505';
    const root=document.querySelector(map?'[data-study=mapView]':'[data-study=neighborMatch]'),q=s=>root.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<450;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    const setup=async()=>{
      q(map?'svg[data-panel]':'.nm-side svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
      await wait(()=>q('[data-submenu="Heat Map"]')?.offsetWidth);
      q('[data-submenu="Heat Map"]').click();
      await wait(()=>q('[data-heat-option=heatMap]')?.offsetWidth);
    };
    const change=async(el,v)=>{
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);
      el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
      await new Promise(requestAnimationFrame);
    };
    await setup();
    q('[data-heat-option=heatMap]').click();
    await wait(()=>q('[data-heat-dialog=radius][open]'));
    const input=q('dialog input[type=number]'),initial=+input.value;
    const chicago=!!window.study;
    if(chicago&&Math.abs(initial-.07882045645)>1e-9)throw Error('Chicago bandwidth '+initial);
    if(!chicago)await change(q('[data-heat-unit]'),'km');
    await change(input,chicago?'0.0104043':'73');
    q('dialog button[type=submit]').click();
    await wait(()=>q('[data-kernel-map]'));
    const circles=Array.from(root.querySelectorAll('[data-kernel]'));
    if(circles.some(e=>+e.dataset.radius!==(chicago?0.0104043:73)))throw Error('Radius');
    if(map){
      const point=q('[data-slot="0"]');
      if(!(circles[0].compareDocumentPosition(point)&4)||circles.some(e=>{
        const mark=q('[data-slot="'+e.dataset.kernel+'"]');
        return !mark||mark.getAttribute('fill')!==e.getAttribute('fill')||mark.cx.baseVal.value!==e.cx.baseVal.value||
          mark.cy.baseVal.value!==e.cy.baseVal.value||!(e.r.baseVal.value>0);
      }))throw Error('Position, palette or stacking');
    }
    await setup();
    q('[data-heat-option=heatTop]').click();q('[data-heat-option=heatOutline]').click();
    q('[data-heat-setting=alpha]').click();await wait(()=>q('[data-heat-dialog=alpha][open]'));
    await change(q('dialog input'),'81');
    q('dialog button[type=submit]').click();
    await wait(()=>Math.abs(+q('[data-kernel]').getAttribute('fill-opacity')-.19)<1e-9);
    if(q('[data-kernel]').getAttribute('stroke')==='none'||!(q(map?'[data-slot]':'[data-marked]').compareDocumentPosition(q('[data-kernel]'))&4))throw Error('Layer ordering');
    return {initial,count:circles.length};
  },visit);
  const peek=async()=>(await state()).windows.find(w=>w.ready&&w.kind===kind&&(!independent||w.summary?.shapesReady));
  await wait(async()=>(await peek())?.options.heatTop);
  if(got.count!==(menu?1412:261))throw Error(JSON.stringify(got));
  if(capture)await capture('heat',independent?'[data-study=mapView]':'[data-study=neighborMatch] .nm-canvas');
  const patch=p=>call('geoda_view_update',{epoch,id,...p});
  let refused=false;
  try{await patch({coreField:menu?'Longitude':'distnn',heatRadius:3})}catch{refused=true}
  if(!refused)throw Error('Mixed radii');
  if(menu){
    refused=false;try{await patch({coreField:'Longitude'})}catch{refused=true}
    if(!refused)throw Error('Negative distances accepted');
    await patch({heatAuto:true,heatOutline:false,heatTop:false});
    await wait(async()=>Math.abs((await peek())?.summary.heatBandwidth-got.initial)<1e-10);
  }else{
    await patch({coreField:'distnn',heatUnit:'km',heatSingle:true,heatColor:'#1769bf'});
    const values=await drive('study',async visit=>{
      const q=s=>document.querySelector((visit.startsWith('mapHeat')?'[data-study=mapView] ':'[data-study=neighborMatch] ')+s);
      for(let i=0;i<300;i++){
        if(q('[data-kernel="0"]')?.getAttribute('fill')==='#1769bf')return Array.from(document.querySelectorAll('[data-kernel]')).sort((a,b)=>+a.dataset.kernel- +b.dataset.kernel).map(e=>+e.dataset.radius);
        await new Promise(r=>setTimeout(r,20));
      }
      throw Error('No core layer');
    },visit+':core');
    const raw=[];
    for(let offset=0;offset<261;offset+=100)raw.push(...(await call('geoda_table_read',{epoch,fields:['distnn'],limit:100,offset})).rows.map(r=>r.values[0]));
    if(raw.length!==values.length||raw.some((v,i)=>v!==values[i]))throw Error('Vertex radii '+JSON.stringify([raw.length,values.length,raw.findIndex((v,i)=>v!==values[i])]));
  }
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  await wait(async()=>!!(await peek())?.options.heatMap,'Heat restored');
  const restored=await peek();
  if(!restored.options.heatMap||restored.options.heatAuto!==!!menu||restored.options.coreField!==(menu?'':'distnn'))throw Error('Settings after reopen');
  if(independent){
    const image=atob((await call('geoda_plot_image',{epoch:(await state()).epoch,id:restored.id,format:'svg'})).base64);
    if(image.split('data-kernel=').length!==got.count+1)throw Error('Heat map not restored to SVG');
  }
  return {...got,auto:restored.options.heatAuto,core:restored.options.coreField};
}
module.exports={matchHeat};
