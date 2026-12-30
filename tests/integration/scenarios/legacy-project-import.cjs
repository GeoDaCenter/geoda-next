const {exerciseLegend}=require('../category-map.cjs');
const {selectMapAxes}=require('./thematic-maps.cjs');
const {xml}=require('../../reference/legacy-classifications.json');

async function driveProjectPairing(task,xml,data){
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
    if(!window.geo?.action)await wait(()=>!q('#connect-source')&&q('.gda-legend')?.dataset.method===(xml||'custom:IBEU & Services'),'classic project');
    return true;
  }
  await wait(()=>q('[data-source="File"]'),'File tab');
  q('[data-source="File"]').click();
  await wait(()=>q('#connect-file')&&q('.co-drop'),'general file input');
  if(q('#classic-files,#classic-browse')||q('.co-file').textContent.includes('Legacy XML'))throw Error('Separate project picker');
  const bytes=data?await new Response(new Blob([Uint8Array.from(atob(data),v=>v.charCodeAt(0))]).stream().pipeThrough(
    new DecompressionStream('gzip'))).arrayBuffer():await (await fetch('/Ceara.geojson')).arrayBuffer();
  async function upload(content,expected,layer=true){
    const transfer=new DataTransfer();
    if(content)transfer.items.add(new File([content],'Ceara102.gda'));
    if(layer)transfer.items.add(new File([bytes],'Ceara.geojson'));
    if(content||window.geo?.drop){
      q('.co-drop').dispatchEvent(new DragEvent('drop',{dataTransfer:transfer,bubbles:true,cancelable:true}));
    }else{
      const el=q('.bar input[type=file]');
      el.addEventListener('click',e=>e.preventDefault(),{once:true});
      q('#connect-file').click();
      if(!el.multiple||!['.gda','.geojson','.gal','.gwt'].every(ext=>el.accept.split(',').includes(ext)))throw Error('Missing project filter');
      el.files=transfer.files;el.dispatchEvent(new Event('change',{bubbles:true}));
    }
    await pause();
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
    await upload(bad,'#connect-source [role=alert]');
    if(q('#classic-open'))throw Error('Stale preview');
  }
  await upload(xml,'#project-missing',false);
  if(!q('#project-missing').textContent.includes('Ceara.geojson')||q('#classic-open'))throw Error('Missing layer');
  await upload(null,'#classic-open:enabled');
  return {rejected:invalid.length,name:q('#classic-name').textContent,choice:q('#classic-choice').selectedOptions[0].label};
}

async function inspectLegacyProject(){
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

async function visitLegacyProjectImport(h,data){
  const preview=await h.connect(driveProjectPairing,'preview',xml,data);
  await h.capture('companion','connect');
  await h.connect(driveProjectPairing,'load');
  if(h.imported)await h.imported(184);
  await h.toolbar(selectMapAxes);
  const first=await h.toolbar(exerciseLegend,'custom:IBEU & Services','sanitation',4);
  first.keys=await h.selected(2);
  await h.open('map-custom-edit','Map');
  const restored=await h.study(inspectLegacyProject);
  const last=await h.toolbar(exerciseLegend,'custom:IBEU & Services','infra',0);
  last.keys=await h.selected(16);
  await h.capture('reuse');
  await h.close();
  return {passed:true,preview,first,last,restored};
}
module.exports={visitLegacyProjectImport,driveProjectPairing};
