import {legendLabel} from '../../apps/shared/Map33.tsx';
import {compactLegend} from '../../apps/shared/Theme.tsx';
import {runMenuTest} from './web-menu-driver.ts';
runMenuTest(async({call}: { call: (...args: any[]) => any })=>{
  const q=(s: string)=>document.querySelector<HTMLElement>(s)!,frame=()=>new Promise(requestAnimationFrame);
  async function wait(f: () => unknown,label: string){
    for(let i=0;i<360;i++){
      if(await f())return;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(label+' '+document.body.innerText.slice(-250));
  }
  function drag(el: HTMLElement,x: number,y: number){
    const r=el.getBoundingClientRect();
    for(const type of ['pointerdown','pointermove','pointerup']){
      const shift=type==='pointerdown'?0:1;
      el.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:1,clientX:r.left+10+x*shift,clientY:r.top+10+y*shift}));
    }
  }
  await wait(()=>q('[data-tool=OPEN]:enabled'),'startup');
  q('[data-tool=OPEN]').click();
  await wait(()=>q('[data-sample=Oaxaca]'),'connect');
  drag(q('.co-title'),-90,-40);
  if(!q('#connect-source').style.left)throw Error('Connect did not move');
  q('[data-sample=Oaxaca]').click();
  const dock='.map-window>.legend-dock',plot='.map-window>.plot.map';
  await wait(()=>q(dock+' .gda-class-content')&&q(plot)?.clientWidth,'legend');
  const raw='[-0.0001, 12345.67891)';
  if(legendLabel({method:'geoquantile'},raw,compactLegend())!=='[0, 12345.679)'||
    legendLabel({method:'unique'},'1.23456',compactLegend())!=='1.23456')
    throw Error('Automatic legend precision');
  const classes=()=>[...document.querySelectorAll<HTMLElement>(dock+' .gda-class-content')];
  const classification=()=>[q(dock+' .gda-legend').dataset.breaks,...classes().map(b=>b.dataset.count)].join('|');
  const original=classification();
  if(classes().some(b=>/\.\d{4}/.test(b.querySelector('.gda-class-label')!.textContent)!))
    throw Error('Expected at most three decimal places in legend');
  const width=q(plot).clientWidth;
  const left=q(plot).getBoundingClientRect().left,origin=q(dock).getBoundingClientRect().left;
  if(Math.abs(origin-left)>1||
    getComputedStyle(q(dock+' .gda-legend')).flexDirection!=='column')throw Error('Docking');
  drag(q(dock+' .legend-grip'),250,65);
  await wait(()=>q(dock).dataset.floating==='true'&&q(dock).getBoundingClientRect().left>origin+100,'undock');
  const full=q(plot).clientWidth;
  if(full!==width||left!==q(plot).getBoundingClientRect().left)throw Error('Moving the legend moved the map');
  q(dock+' [title="Dock legend on left"]').click();
  await wait(()=>q(dock).dataset.floating==='false'&&q(plot).clientWidth===width,'dock');
  const row=q(dock+' .gda-class:nth-of-type(3) button')||q(dock+' button[data-legend-item]')!;
  for(const [type,detail] of [['click',1],['click',2],['dblclick',2]] as const)
    row.dispatchEvent(new MouseEvent(type,{detail,bubbles:true}));
  await wait(()=>q('#legend-options[open]'),'double click');
  if((q('#legend-fill') as HTMLInputElement).value!==row.dataset.color!.toLowerCase())throw Error('Class');
  const precision=q('#legend-precision')!;
  (precision as HTMLInputElement).value='2';
  precision.dispatchEvent(new Event('change',{bubbles:true}));
  await frame();
  q('#legend-apply').click();
  await wait(()=>!q('#legend-options'),'apply');
  if(classification()!==original)throw Error('Precision changed class boundaries or counts');
  const {epoch}=await call('geoda_workspace_state',{});
  const {view}=await call('geoda_view_open',{epoch,kind:'mapView',fields:['DIS20'],style:'geojenks',k:3});
  await wait(()=>q('.stat-panel>.legend-dock .stat-legend'),'independent legend');
  const grip=q('.stat-panel .legend-grip')!;
  grip.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));
  await wait(()=>q('#legend-options[open]'),'independent options');
  await new Promise(r=>setTimeout(r,440));
  if(q(dock+' [data-highlight=true]'))throw Error('double click changed selection');
  return {width,full,legend:view.summary.maps[0].counts};
});
