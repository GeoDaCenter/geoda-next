const {exerciseLisa26}=require('./lisa26-ui.cjs');
const {axes19}=require('./visit19.cjs');
const {exerciseZoning22,exerciseMaxp22}=require('./zoning22-ui.cjs');

async function draw(shape,a,b){
  const root=document.querySelector('[data-study=lisa26]');
  const q=s=>root.querySelector(s);
  const svg=q('[data-lisa-map=cluster] svg');
  const pick=q('#lisa-brush');
  const tick=()=>new Promise(r=>setTimeout(r,24));
  if(shape==='circle'){
    svg.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:225,clientY:215}));
    await tick();
    q('.lisa-brush-menu button:nth-child(2)').click();
  }else{
    pick.value=shape;
    pick.dispatchEvent(new Event('change',{bubbles:true}));
  }
  await tick();
  if(pick.disabled||pick.value!==shape||q('[data-brush],.lisa-popup,.lisa-brush-menu'))throw Error('Brush change '+shape);
  const send=(type,[x,y])=>{
    const p=new DOMPoint(x,y).matrixTransform(svg.getScreenCTM());
    svg.dispatchEvent(new PointerEvent('pointer'+type,{pointerId:136,button:0,buttons:type==='up'?0:1,
      clientX:p.x,clientY:p.y,bubbles:true}));
  };
  send('down',a);send('move',b);await tick();send('up',b);
  for(let i=0;i<400;i++){
    await tick();
    const marks=type=>Array.from(q('[data-lisa-map='+type+']').querySelectorAll('[data-marked=true]'),el=>+el.dataset.slot);
    const ids=marks('cluster');
    if(svg.querySelector('[data-brush=held]')&&ids.length&&ids.length===+root.dataset.count&&
      ids.join()===marks('significance').join())return ids;
  }
  throw Error('Unlinked map brush '+shape);
}
function overview(){
  const map=document.querySelector('.region-overview [data-regions]');
  const r=map.getBoundingClientRect(),panel=map.closest('article').getBoundingClientRect();
  if(r.height<300||r.top<panel.top||r.bottom>panel.bottom+1||!map.querySelector('[fill="#ff6313"]'))
    throw Error('Region map is clipped '+JSON.stringify([r,panel]));
  return true;
}
async function visit136(h){
  const out={passed:true};
  await h.load('Oaxaca',570);
  await h.open('lisa26','Space');
  await h.study(exerciseLisa26,'base');
  for(const [shape,a,b] of [['rectangle',[280,200],[115,90]],['circle',[205,145],[290,145]],['line',[95,100],[425,230]]]){
    const slots=await h.study(draw,shape,a,b);
    out[shape]={slots,keys:await h.selected(slots.length)};
    await h.capture(shape);
  }
  await h.close();
  await h.load('Ceara',184);
  await h.toolbar(axes19);
  for(const [kind,test] of [['azp',exerciseZoning22],['maxp',exerciseMaxp22]]){
    await h.open(kind,'Clusters');
    const result=await h.study(test);
    out[kind]={keys:await h.selected(result.selected),visible:await h.study(overview)};
    await h.capture(kind);
    await h.close();
  }
  return out;
}
module.exports={visit136};
