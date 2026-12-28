import {runMenuTest} from './web-menu-driver.ts';
runMenuTest(async({call}: { call: (...args: any[]) => any })=>{
  const q=(s: string)=>document.querySelector<HTMLElement>(s);
  const wait=async (test: () => unknown)=>{
    for(let i=0;i<300;i++){
      if(test())return;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Timeout '+String(test));
  };
  await wait(()=>q('[data-tool=OPEN]:enabled'));
  await call('geoda_open_sample',{name:'Carjackings'});
  const status=()=>q('.board>.panel:first-of-type>.map-selection');
  await wait(()=>status());
  if(q('.bar .metrics,.bar #UNDO,.bar #CLEAR,.bar #INVERT,.bar b[title]')||
     !status()!.innerText.includes('Carjackings'))throw Error('Selection controls outside the map');
  const counts=[];
  for(const [id,n] of [['INVERT',1412],['CLEAR',0],['UNDO',1412]]){
    status()!.querySelector<HTMLElement>('#'+id)!.click();
    await wait(()=>status()!.querySelector('strong')!.textContent===n.toLocaleString()+' / 1,412 selected');
    counts.push(n);
  }
  const {camera}=await call('geoda_map_state',{});
  await call('geoda_map_view',{statusBar:false});
  await wait(()=>!status());
  const hidden=await call('geoda_map_state',{});
  if(hidden.statusBar||JSON.stringify(camera)!==JSON.stringify(hidden.camera))throw Error('Unexpected map change');
  await call('geoda_map_view',{statusBar:true});
  await wait(()=>status()!?.querySelector('strong')!.textContent==='1,412 / 1,412 selected');
  return {counts,restored:true};
});
