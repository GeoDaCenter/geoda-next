import {runProjectTest} from '../web-project-driver.ts';
import {cartPair} from './cart-pair.cjs';

runProjectTest(async driver=>{
  const result=await cartPair(driver);
  const source=document.querySelector('[data-study=cartogram]')!.closest<HTMLElement>('.floating')!;
  const linked=document.querySelector('[data-cart-outline]')!.closest<HTMLElement>('.floating')!;
  const position=(el:HTMLElement)=>[el.offsetLeft,el.offsetTop].join();
  const other=position(linked);
  const frame=()=>new Promise(requestAnimationFrame);
  function drag(win:HTMLElement,selector:string,expected=true,finish='pointerup'){
    const target=win.querySelector(selector)!;
    if(!target.getClientRects().length)throw Error('Hidden target '+selector);
    const x=win.offsetLeft,y=win.offsetTop;
    const send=(type:string,delta:number,id=9)=>target.dispatchEvent(new PointerEvent(type,{
      bubbles:true,cancelable:true,pointerId:id,button:0,clientX:200+delta,clientY:120+delta
    }));
    if(expected&&getComputedStyle(target).cursor!=='grab')throw Error('Missing grab cursor '+selector);
    const prevented=!send('pointerdown',0);
    if(prevented!==expected)throw Error('Incorrect native drag handling '+selector);
    if(expected&&getComputedStyle(target).cursor!=='grabbing')throw Error('Missing grabbing cursor '+selector);
    send('pointermove',50,10);
    if(position(win)!==[x,y].join())throw Error('Second pointer moved '+selector);
    send('pointermove',17);
    send(finish,17);
    send('pointermove',40);
    const delta=expected?17:0;
    if(position(win)!==[x+delta,y+delta].join()||win.dataset.dragging)throw Error('Incorrect drag '+selector);
  }
  drag(source,'.cart-actions');
  drag(source,'[data-result-bar] h3',true,'pointercancel');
  drag(source,'[data-cart-tool=zoomIn] img',false);
  drag(source,'.map-settings',false);
  if(position(linked)!==other)throw Error('Moved linked window with source');
  drag(linked,'.cart-tools',true,'lostpointercapture');
  drag(linked,'.cart-actions');
  source.querySelector<HTMLButtonElement>('[data-result-bar] .study-close')!.click();
  await frame();
  drag(source,'.handle strong');
  source.querySelector<HTMLButtonElement>('.handle button')!.click();
  await frame();
  drag(source,'[data-result-bar]');
  const title=source.querySelector('[data-result-bar] h3')!;
  for(const type of ['pointerdown','pointermove','pointerup']){
    const edge=type==='pointerdown'?0:1;
    title.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:12,button:0,
      clientX:edge*innerWidth,clientY:edge*innerHeight}));
  }
  const box=title.getBoundingClientRect();
  if(source.offsetTop<innerHeight/2||source.offsetLeft<innerWidth/2||
     box.left+40>innerWidth||box.bottom>innerHeight)throw Error('Window title unreachable at bottom right');
  return result;
});
