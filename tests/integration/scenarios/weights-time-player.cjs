// Deliberately shuffle matrix records relative to the four GeoJSON features.
async function project(){
  const q=s=>document.querySelector(s);
  async function wait(fn){
    for(let i=0;i<400;i++){
      if(fn())return;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(fn+' '+document.body.innerText.slice(-300));
  }
  await wait(()=>q('[data-source=File]'));
  q('[data-source=File]').click();
  await wait(()=>q('.co-drop'));
  const data={type:'FeatureCollection',features:[3,1,4,2].map(id=>({type:'Feature',id,
    properties:{id,a:id+1,b:10-id},geometry:{type:'Point',coordinates:[id,id%2]}}))};
  const meta=(name,ext,primary)=>'<weights><title>'+name+'</title>'+(primary?'<default/>':'')+
    '<meta_info><weights_type>custom</weights_type><path>'+name+'.'+ext+'</path><id_variable>id</id_variable></meta_info></weights>';
  const xml='<project><layers><layer><layername>Panel</layername><datasource><type>GeoJSON</type><path>Panel.geojson</path></datasource>'+
    '<variable_order><time_ids><id>2000</id><id>2020</id></time_ids><var>id</var><group><name>Rate</name><var>a</var><var>b</var></group></variable_order>'+
    '<weights_entries>'+meta('Chain','gal',true)+meta('Flow','gwt',false)+'</weights_entries></layer></layers></project>';
  const gal='0 4 Panel id\n1 1\n2\n2 2\n1 3\n3 2\n2 4\n4 1\n3\n';
  const gwt='0 4 Panel id\n1 2 1.5\n2 3 2.5\n3 4 3.5\n4 1 4.5\n';
  async function upload(content,extra,ok=false){
    const transfer=new DataTransfer();
    for(const [name,body] of [['Panel.gda',content],['Panel.geojson',JSON.stringify(data)],['Chain.gal',gal],...extra])
      transfer.items.add(new File([body],name));
    q('.co-drop').dispatchEvent(new DragEvent('drop',{dataTransfer:transfer,bubbles:true,cancelable:true}));
    await new Promise(r=>setTimeout(r,40));
    await wait(()=>q(ok?'#classic-open:enabled':extra.length?'#connect-source [role=alert]':'#project-missing'));
    if(!extra.length&&!q('#project-missing').textContent.includes('Flow.gwt'))throw Error('Missing weights');
    if(!ok&&q('#classic-open'))throw Error('Invalid preview still enabled');
  }
  const files=[['Flow.gwt',gwt]];
  await upload(xml,[]);
  await upload(xml.replace('<var>a</var><var>b</var>','<placeholder/><placeholder/>'),files);
  await upload(xml.replace('<id_variable>id','<id_variable>other'),files);
  await upload(xml,files,true);
  const periods=q('#classic-periods').textContent;
  q('#classic-open').click();
  if(!window.geo?.action)await wait(()=>!q('#connect-source')&&q('#theme-field option[value=a]')?.textContent.includes('Rate'));
  return {periods,rejected:3};
}
async function inspect(kind){
  const q=s=>document.querySelector(s);
  async function wait(fn){
    for(let i=0;i<350;i++){
      if(fn())return;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(fn+' '+document.body.innerText.slice(-250));
  }
  if(kind==='timePlayer'){
    const selector='[aria-label="Current time"]';
    await wait(()=>q(selector)?.value==='0');
    q('[aria-label="Next period"]').click();
    await wait(()=>q(selector).value==='1');
    return q(selector).selectedOptions[0].textContent;
  }
  await wait(()=>q('.wm22')?.dataset.weights==='Chain');
  const picker=q('#weights22-active');
  const names=Array.from(picker.options,o=>o.value);
  picker.value='Flow';picker.dispatchEvent(new Event('change',{bubbles:true}));
  await wait(()=>q('.wm22')?.dataset.weights==='Flow');
  return names;
}
async function saveTime(){
  const q=s=>document.querySelector('[data-project118] '+s);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,25));
  async function wait(fn){
    for(let n=0;n<600;n++){if(fn())return;await tick()}
    throw Error(fn+' '+document.body.innerText.slice(-144));
  }
  async function set(s,v){
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await tick();
  }
  await set('#project118-name','Panel');
  let blob;
  const create=URL.createObjectURL,link=HTMLAnchorElement.prototype.click;
  try{
    if(!window.study?.saveClassification){
      URL.createObjectURL=b=>{blob=b;return create.call(URL,b)};
      HTMLAnchorElement.prototype.click=function(){if(this.download!=='Panel.gda')throw Error('Unexpected download')};
    }
    q('[data-save118]').click();
    await wait(()=>q('[role=status]')?.innerText.includes('Panel.gda'));
    return {xml:blob?await blob.text():null};
  }finally{URL.createObjectURL=create;HTMLAnchorElement.prototype.click=link}
}

async function visitWeightsTimePlayer(h){
  const report={passed:true,project:await h.connect(project)};
  if(h.imported)await h.imported(4);
  for(const kind of ['timePlayer','weights22']){
    await h.open(kind,kind==='timePlayer'?'Time':'Tools');
    report[kind]=await h.study(inspect,kind);
    await h.capture(kind);
    await h.close();
  }
  await h.open('map-project118','File');
  const save=()=>h.study(saveTime);
  report.exported=(await (h.exportLegacyProject?h.exportLegacyProject(save):save())).xml;
  await h.close();
  return report;
}
module.exports={visitWeightsTimePlayer};
