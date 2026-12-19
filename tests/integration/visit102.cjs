const {exerciseLegend19}=require('./category19.cjs');
const {axes19}=require('./visit19.cjs');
const {xml}=require('../reference/classic98.json');

async function paired102(task,xml,data){
  const q=s=>document.querySelector(s);
  const pause=()=>new Promise(done=>setTimeout(done,25));
  async function wait(check,label){
    for(let i=0;i<800;i++){
      if(check())return;
      await pause();
    }
    throw Error(task+' '+label+' '+q('[role=alert]')?.innerText);
  }
  if(task==='load'){
    q('#classic-open').click();
    await wait(()=>!q('#classic-files')&&q('.gda-legend')?.dataset.method===(xml||'custom:IBEU & Services'),'classic project');
    return true;
  }
  await wait(()=>q('#OPEN:enabled'),'toolbar');
  q('#OPEN').click();
  await wait(()=>q('[data-source="File"]'),'File tab');
  q('[data-source="File"]').click();
  await wait(()=>q('#classic-files'),'classic input');
  const bytes=data?await new Response(new Blob([Uint8Array.from(atob(data),v=>v.charCodeAt(0))]).stream().pipeThrough(
    new DecompressionStream('gzip'))).arrayBuffer():await (await fetch('/Ceara.geojson')).arrayBuffer();
  async function upload(content,expected){
    const transfer=new DataTransfer();
    transfer.items.add(new File([content],'Ceara102.gda'));
    transfer.items.add(new File([bytes],'Ceara.geojson'));
    const el=q('#classic-files');
    el.files=transfer.files;el.dispatchEvent(new Event('change',{bubbles:true}));await pause();
    await wait(()=>q(expected),expected);
  }
  const invalid=[
    xml.replace('Ceara.geojson','Other.geojson'),
    xml.replace('Ceara.geojson','https://example.invalid/Ceara.geojson'),
    xml.replace('GeoJSON','CSV'),
    xml.replace('</layers>','<layer/></layers>'),
    '<!DOCTYPE project>'+xml
  ];
  for(const bad of invalid){
    await upload(bad,'#classic-error');
    if(q('#classic-open'))throw Error('Stale preview');
  }
  await upload(xml,'#classic-open:enabled');
  return {rejected:invalid.length,name:q('#classic-name').textContent,choice:q('#classic-choice').selectedOptions[0].label};
}

async function inspect102(){
  const q=s=>document.querySelector('.category-editor '+s);
  for(let i=0;i<400;i++){
    if(q('#category-apply:enabled')&&q('#category-profile')?.value==='IBEU & Services'){
      const el=q('#category-variable');
      el.value='infra';
      el.dispatchEvent(new Event('change',{bubbles:true}));break;
    }
    await new Promise(r=>setTimeout(r,20));
  }
  for(let i=0;i<400;i++){
    if(q('#category-apply:enabled')&&q('.cat-bars')?.dataset.counts==='[16,139,28,1,0]'){
      q('#category-apply').click();
      return {colors:Array.from(document.querySelectorAll('.category-editor input[type=color]'),el=>el.value)};
    }
    await new Promise(r=>setTimeout(r,20));
  }
  throw Error('No restored category');
}

async function visit102(h,data){
  const preview=await h.toolbar(paired102,'preview',xml,data);
  await h.capture('companion','toolbar');
  await h.toolbar(paired102,'load');
  await h.toolbar(axes19);
  const first=await h.toolbar(exerciseLegend19,'custom:IBEU & Services','sanitation',4);
  first.keys=await h.selected(2);
  await h.open('map-custom-edit','Map');
  const restored=await h.study(inspect102);
  const last=await h.toolbar(exerciseLegend19,'custom:IBEU & Services','infra',0);
  last.keys=await h.selected(16);
  await h.capture('reuse');
  await h.close();
  return {passed:true,preview,first,last,restored};
}
module.exports={visit102,paired102};
