import {runMenuTest} from './web-menu-driver.ts';

runMenuTest(async({call,menu}: { call: (...args: any[]) => any; menu: (...args: any[]) => any })=>{
  const q=(s: string)=>document.querySelector<HTMLElement>(s)!;
  const wait=async (test: () => unknown)=>{
    for(let i=0;i<300;i++){
      if(test())return;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Timeout '+String(test));
  };
  await wait(()=>q('[data-tool=OPEN]:enabled'));
  const {epoch}=await call('geoda_open_sample',{name:'Carjackings'});
  await wait(()=>q('.map-close')&&q('.legend-grip'));
  const panel=q('.map-close').closest('.panel')!;
  if(panel.querySelector('.panel-title')||!panel.querySelector('.map-toolbar-row .map-close')||
    panel.querySelector('.map-tools')!.getBoundingClientRect()!.top-panel.getBoundingClientRect().top>8||
    !panel.querySelector('.plot.map')!.clientWidth||!panel.querySelector('.legend-grip')!.clientWidth)
    throw Error('Map must start with its toolbar and retain the close button, map and legend');
  const buttons=[...document.querySelectorAll('.map-tools > button')].map(el=>el.id);
  if(buttons.length!==10||buttons.at(-1)!=='layer-refresh'||q('.map-open,#layer-palette'))
    throw Error('Unexpected map tools '+buttons);
  q('#layer-settings').click();
  await wait(()=>q('#layer-styles'));
  q('#layer-styles').click();
  await wait(()=>q('#map-panel:popover-open'));
  q('.map-head button').click();
  q('.plot.map').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
  await wait(()=>q('#brush-menu'));
  const entry=(label: string)=>[...document.querySelectorAll<HTMLElement>('#brush-menu button')].find(b=>b.textContent===label);
  if(!entry('Legend Options…'))throw Error('Missing palette entry');
  entry('Layers & style…')!.click();
  await wait(()=>q('#map-panel:popover-open'));
  q('.map-head button').click();
  q('.legend-grip [title="Legend Options"]').click();
  await wait(()=>q('#legend-options[open] #legend-palette'));
  q('#legend-options').dispatchEvent(new Event('cancel'));
  await wait(()=>!q('#legend-options'));
  await call('geoda_map_legend',{width:268});
  await call('geoda_map_view',{camera:[.4,.5,2]});
  q('#layer-invert').click();
  const selected=()=>q('.map-selection strong')?.textContent==='1,412 / 1,412 selected';
  await wait(selected);
  q('[data-tool=TABLE]').click();
  await wait(()=>q('.table-host:not([hidden])'));
  q('.map-close').click();
  await wait(()=>q('.board[data-map-open=false]'));
  if(q('.table-host').offsetWidth<q('.board').clientWidth-1||q('.plot.map').clientWidth)
    throw Error('Table did not reclaim the map space');
  if((await call('geoda_map_window',{})).visible)throw Error('Closed map reported visible');
  await menu('Map','show-map');
  await wait(selected);
  const state=await call('geoda_map_state',{});
  if(state.epoch!==epoch||state.legend.width!==268||state.camera[2]!==2||q('.table-host').hidden)
    throw Error('Map or table state changed');
  q('.table-close').click();
  await call('geoda_map_window',{visible:false});
  await wait(()=>q('.show-map'));
  q('.show-map').click();
  await wait(selected);
  if(q('.table-host').offsetWidth||q('[role=alert]'))throw Error('Unexpected workspace after reopen');
  return {buttons,field:state.field,selection:1412,restored:true};
});
