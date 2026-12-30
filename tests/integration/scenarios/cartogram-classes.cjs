const {selectMapAxes}=require('./thematic-maps.cjs');
async function driveCartogram(action,arg){
  const root=()=>document.querySelector('[data-study=cartogram]');
  const q=s=>root()?.querySelector(s);
  const all=s=>[...root().querySelectorAll(s)];
  const circles=()=>all('[data-panel] circle[data-slot]');
  const points=()=>circles().map(e=>['cx','cy','r'].map(k=>+e.getAttribute(k)));
  const classes=rows=>rows.map(el=>+el.dataset.class);
  const selected=rows=>rows.filter(el=>el.dataset.selected==='true').map(el=>+el.dataset.slot);
  const idle=()=>q('#cartogram-style:enabled')&&circles().length===184;
  const count=()=>+q('[data-iterations]').dataset.iterations;
  async function wait(test){
    for(let i=0;i<660;i++){
      const message=q('[role=alert]')?.textContent;
      if(message)throw Error(message);
      if(test())return;
      await new Promise(r=>setTimeout(r,15));
    }
    throw Error('Cartogram '+action+' '+arg+' '+root()?.innerText.slice(0,240));
  }
  async function menu(){
    q('[data-panel]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('.lisa-actions:not([hidden])'));
  }
  async function joined(ids){
    const same=rows=>selected(rows).join()===ids.join();
    await wait(()=>same(circles())&&+root().dataset.count===ids.length);
  }
  function shape(el){
    const {x,y,width,height}=el.getBoundingClientRect();
    for(const type of ['pointerdown','pointerup'])
      el.dispatchEvent(new PointerEvent(type,{bubbles:true,button:0,pointerId:60,
        clientX:x+width/2,clientY:y+height/2,buttons:type==='pointerdown'?1:0}));
  }
  await wait(idle);
  if(action==='pair'){
    await menu();
    const fixed=all('.lisa-actions [data-extra]').map(el=>+el.dataset.extra);
    const timed=all('.lisa-actions [data-seconds]').map(el=>+el.dataset.seconds);
    if(!all('.lisa-actions .improve60 small').every(el=>el.textContent.startsWith('≈ ')))throw Error('No time estimates');
    q('[data-compare-cart]').click();
    await wait(idle);
    shape(circles()[20]);
    await joined([20]);
    return {fixed,timed,iterations:count(),points:points(),slot:+selected(circles())[0],
      fields:all('[data-stat-field]').map(e=>e.value),bin:+circles()[20].dataset.class};
  }
  if(action==='improve'){
    const history=[];
    const el=q('[data-iterations]');
    const observer=new MutationObserver(()=>history.push(count()));
    observer.observe(el,{attributes:true,attributeFilter:['data-iterations']});
    try{
      await menu();
      q('[data-submenu="Improve Cartogram"]').click();
      q('.lisa-actions [data-extra="100"]').click();
      await wait(()=>idle()&&count()===200);
      await joined([20]);
      return {iterations:count(),partial:history.some(n=>n>100&&n<200),points:points()};
    }finally{observer.disconnect();}
  }
  if(action==='stop'){
    q('[data-seconds="5"]').click();
    await wait(()=>q('#cartogram-stop'));
    q('#cartogram-stop').click();
    await wait(idle);
    const stopped=count()>200&&count()<5200;
    q('#cartogram-reset').click();
    await wait(()=>idle()&&count()===100);
    await joined([20]);
    return {stopped,reset:points()};
  }
  if(action==='class'){
    const [value,index]=arg;
    const before=JSON.stringify(points());
    const style=q('#cartogram-style');
    if(style.value!==value){
      style.value=value;
      style.dispatchEvent(new Event('change',{bubbles:true}));
      if(value==='unique'){
        await wait(()=>q('.cart-fields select[aria-label="Circle Color"]'));
        const color=q('.cart-fields select[aria-label="Circle Color"]');
        color.value='zika_d';
        color.dispatchEvent(new Event('change',{bubbles:true}));
        await wait(()=>q('[data-cart-create]:enabled'));
        q('[data-cart-create]').click();
      }
      await wait(()=>idle()&&q('#cartogram-style').value===value);
    }
    const bins=()=>[...q('.stat-panel').querySelectorAll('button[data-bin]')];
    const colors=classes(circles());
    if(before!==JSON.stringify(points()))throw Error('Size or linked map changed '+value);
    const ids=colors.flatMap((v,i)=>v===index?[i]:[]);
    bins()[index].click();
    await joined(ids);
    return {counts:bins().map(b=>+b.dataset.count),classes:colors,
      field:q('[data-stat-field="1"]').value,iterations:count()};
  }
  if(action==='reverse'){
    await joined([20]);
    return true;
  }
  if(action==='save'){
    await menu();
    q('[data-save-cart]').click();
    await wait(()=>q('#cartogram-output'));
    const el=q('#cartogram-output');
    const name=el.value;
    q('#cartogram-apply').click();
    return name;
  }
  throw Error(action);
}

async function readCartogramFields(field){
  const q=s=>document.querySelector(s);
  for(let i=0;i<600;i++){
    const col=q('button[data-column="'+field+'"]')?.closest('th').dataset.fieldIndex;
    const tbody=q('tbody[data-epoch]');
    if(col!=null&&tbody?.closest('table').ariaBusy==='false'){
      return Array.from(tbody.rows,row=>[row.dataset.key,+row.querySelector('td[data-cell-index="'+col+'"]').title]);
    }
    await new Promise(r=>setTimeout(r,20));
  }
  throw Error('Missing saved circles '+field);
}

async function visitCartogramClasses(h){
  await h.load('Ceara',184);
  await h.toolbar(selectMapAxes);
  await h.open('cartogram','Map');
  await h.study(require('../cartogram-map.cjs').chooseCartogram,'housing');
  async function outline(reverse,expected,colors){
    const panel=()=>document.querySelector('[data-cart-outline]');
    const rows=()=>Array.from(panel()?.querySelectorAll('path[data-slot]')||[]);
    let click=reverse;
    for(let i=0;i<600;i++){
      const shapes=rows().sort((a,b)=>+a.dataset.slot-b.dataset.slot);
      if(shapes.length===184){
        if(click){
          const el=shapes[20];
          const {x,y,width,height}=el.getBoundingClientRect();
          for(const type of ['pointerdown','pointerup'])
            el.dispatchEvent(new PointerEvent(type,{bubbles:true,button:0,pointerId:60,
              clientX:x+width/2,clientY:y+height/2,buttons:type==='pointerdown'?1:0}));
          click=false;
        }
        const ids=shapes.filter(el=>el.dataset.selected==='true').map(el=>+el.dataset.slot);
        if(ids.join()===expected.join()&&(!colors||shapes.map(el=>+el.dataset.class).join()===colors.join()))
          return +shapes[20].dataset.class;
      }
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Cartogram and outline disagree');
  }
  const ui=async(action,arg=null)=>{
    if(action==='reverse')await h.linked('outline',outline,true,[20],null);
    const result=await h.study(driveCartogram,action,arg);
    if(['pair','improve','stop','class'].includes(action)){
      const colors=result.classes;
      const slots=colors?colors.flatMap((v,i)=>v===arg[1]?[i]:[]):[20];
      const bin=await h.linked('outline',outline,false,slots,colors||null);
      if(action==='pair'&&bin!==result.bin)throw Error('Cartogram class mismatch');
    }
    return result;
  };
  const pair=await ui('pair');
  pair.keys=await h.selected(1);
  await h.capture('cart-link');
  const improved=await ui('improve');
  improved.keys=await h.selected(1);
  const stopped=await ui('stop');
  const classifications={};
  for(const [style,bin,n] of [['box15',0,6],['box30',1,46],['percentile',5,2],['stddev',5,4],['unique',1,32]]){
    const v=await ui('class',[style,bin]);
    v.keys=await h.selected(n);
    classifications[style]=v;
    if(style==='percentile'||style==='unique')await h.capture('cart-'+style);
  }
  await ui('reverse');
  const reverse=await h.selected(1);
  const field=await ui('save');
  const saved=await h.table(readCartogramFields,field);
  return {passed:true,pair,improved,stopped,classifications,reverse,field,saved};
}
module.exports={visitCartogramClasses};
