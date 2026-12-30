const {openClassificationTable}=require('./classification-cross-tab.cjs');
const {selectMapAxes}=require('./thematic-maps.cjs');
const {editLegacyClassifications}=require('./legacy-classifications.cjs');
const {exerciseLegend}=require('../category-map.cjs');
const {xml}=require('../../reference/legacy-classifications.json');
const {driveProjectPairing}=require('./legacy-project-import.cjs');

async function saveLegacyProject(){
  const q=s=>document.querySelector('[data-project118] '+s);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,25));
  async function wait(fn){
    for(let n=0;n<600;n++){if(fn())return;await tick()}
    throw Error(fn+' '+document.body.innerText.slice(-144));
  }
  const name=q('#project118-name');
  async function set(s,v){
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await tick();
  }
  await set('[data-field118="1"]','');
  const blocked=q('[data-save118]').disabled;
  await set('[data-field118="0"]','sanitation');
  await set('[data-field118="1"]','infra');
  await set('#project118-name','../Ceara');
  q('[data-save118]').click();
  await wait(()=>q('[role=alert]'));
  const rejected=q('[role=alert]').innerText;
  await set('#project118-name','Ceara');
  let blob;
  const create=URL.createObjectURL,link=HTMLAnchorElement.prototype.click;
  try{
    if(!window.study?.saveClassification){
      URL.createObjectURL=b=>{blob=b;return create.call(URL,b)};
      HTMLAnchorElement.prototype.click=function(){if(this.download!=='Ceara.gda')throw Error('Unexpected download')};
    }
    q('[data-save118]').click();
    await wait(()=>q('[role=status]')?.innerText.includes('Ceara.gda'));
    return {blocked,rejected,xml:blob?await blob.text():null};
  }finally{URL.createObjectURL=create;HTMLAnchorElement.prototype.click=link}
}

async function chooseProjectFields(){
  const el=document.querySelector('#classic-choice');
  const items=Array.from(el.options,o=>o.textContent);
  el.value='1';el.dispatchEvent(new Event('change',{bubbles:true}));
  return items;
}

async function visitLegacyProjectExport(h,data){
  await h.connect(openClassificationTable);
  if(h.imported)await h.imported(184);
  await h.toolbar(selectMapAxes);
  await h.open('map-custom-edit','Map');
  const copy=await h.study(editLegacyClassifications,'copy',xml.replace('>sanitation<','>infra<'));
  const first=await h.selected(1);
  await h.close();
  await h.open('map-project118','File');
  const save=()=>h.study(saveLegacyProject);
  const saved=await (h.exportLegacyProject?h.exportLegacyProject(save):save());
  await h.capture('profiles');
  await h.close();
  await h.load('Guerry',85);
  await h.connect(driveProjectPairing,'preview',saved.xml,data);
  const items=await h.connect(chooseProjectFields);
  await h.capture('restore','connect');
  await h.connect(driveProjectPairing,'load','custom:IBEU & Services 2');
  if(h.imported)await h.imported(184);
  await h.toolbar(selectMapAxes);
  const last=await h.toolbar(exerciseLegend,'custom:IBEU & Services 2','infra',0);
  last.keys=await h.selected(16);
  return {passed:true,copy,first,saved,items,last};
}
module.exports={visitLegacyProjectExport};
