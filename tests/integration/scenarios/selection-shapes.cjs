const {exerciseLocalMoran}=require('../local-moran-ui.cjs');
const {selectMapAxes}=require('./thematic-maps.cjs');
const {exerciseZoning,exerciseMaxp}=require('../zoning-ui.cjs');

async function draw(shape,a,b){
  const root=document.querySelector('[data-study=lisa26]');
  const q=s=>root.querySelector(s);
  const svg=q('[data-lisa-map=cluster] svg');
  const tick=()=>new Promise(r=>setTimeout(r,24));
  svg.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:225,clientY:215}));
  await tick();
  q('#lisa-shape-menu').click();
  await tick();
  const pick=q('[data-lisa-shape="'+shape+'"]');
  if(!pick.getClientRects().length)throw Error('Shape menu hidden');
  pick.click();
  await tick();
  if(pick.getAttribute('aria-pressed')!=='true'||q('[data-brush],.lisa-popup,.lisa-actions:not([hidden])'))throw Error('Brush change '+shape);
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
    if(svg.querySelector('[data-brush=held]')&&ids.length&&ids.length===+root.dataset.count)return ids;
  }
  throw Error('Unlinked map brush '+shape);
}
function overview(){
  const map=document.querySelector('.cluster-map-grid [data-regions]');
  const r=map.getBoundingClientRect(),panel=map.closest('.cluster-map-grid').getBoundingClientRect();
  if(r.height<300||r.top<panel.top||r.bottom>panel.bottom+1||!map.querySelector('[data-selected="true"]'))
    throw Error('Region map is clipped '+JSON.stringify([r,panel]));
  return true;
}
async function visitSelectionShapes(h){
  const out={passed:true};
  await h.load('Oaxaca',570);
  await h.open('lisa26','Space');
  await h.study(exerciseLocalMoran,'base');
  for(const [shape,a,b] of [['rectangle',[280,200],[115,90]],['circle',[205,145],[290,145]],['line',[95,100],[425,230]]]){
    const slots=await h.study(draw,shape,a,b);
    out[shape]={slots,keys:await h.selected(slots.length)};
    if(h.attached)await h.attached('mapOutput');
    await h.study(async expected=>{
      for(let i=0;i<120;i++){
        const picked=Array.from(document.querySelectorAll('[data-study=mapOutput] [data-lisa-map=significance] [data-marked=true]'),el=>+el.dataset.slot);
        if(picked.join()===expected.join())return true;
        await new Promise(r=>setTimeout(r,25));
      }
      throw Error('Significance map did not follow the cluster brush');
    },slots);
    if(h.attached)await h.attached('lisa26');
    await h.capture(shape);
  }
  await h.close();
  await h.load('Ceara',184);
  await h.toolbar(selectMapAxes);
  for(const [kind,test] of [['azp',exerciseZoning],['maxp',exerciseMaxp]]){
    await h.open(kind,'Clusters');
    const result=await h.study(test);
    out[kind]={keys:await h.selected(result.selected),visible:await h.study(overview)};
    await h.capture(kind);
    await h.close();
  }
  return out;
}
module.exports={visitSelectionShapes};
