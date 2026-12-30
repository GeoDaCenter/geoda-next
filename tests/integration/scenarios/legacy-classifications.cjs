// Actual Category Editor on both platforms. The starting XML is written by
// the original C++ CustomClassifPtree in tests/reference/legacy_classifications.py.
const {selectMapAxes}=require('./thematic-maps.cjs');
const {xml}=require('../../reference/legacy-classifications.json');
async function editLegacyClassifications(step,content){
  const q=s=>document.querySelector('.category-editor '+s);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,18));
  const ready=()=>q('#category-apply:enabled');
  const counts=()=>q('.cat-bars')?.dataset.counts;
  async function wait(test,label){
    for(let i=0;i<600;i++){
      if(test())return;
      await tick();
    }
    throw Error(step+' '+label+' '+q('[role=alert]')?.innerText+' '+counts());
  }
  async function click(selector){
    await wait(()=>q(selector)&&!q(selector).disabled,selector);
    q(selector).click();await tick();
  }
  async function upload(xml,error=false){
    const dt=new DataTransfer();
    dt.items.add(new File([xml],'Ceara.gda'));
    const el=q('#category-xml');el.files=dt.files;
    el.dispatchEvent(new Event('change',{bubbles:true}));await tick();
    await wait(()=>q(error?'#category-xml-error':'#category-import:enabled'),'read');
    if(error&&q('#category-import'))throw Error('Stale import');
  }
  function snapshot(){
    const values=attr=>Array.from({length:5},(_,i)=>q('input[aria-label="'+attr+' '+(i+1)+'"]').value);
    return {title:q('#category-title').value,field:q('#category-variable').value,
      labels:values('Category label'),colors:values('Fill color'),counts:JSON.parse(counts())};
  }
  if(step==='read'){
    await click('[data-classic] summary');
    await wait(ready,'initial preview');
    const invalid=[
      '<!DOCTYPE project>'+content,
      content.replace('<type>custom','<type>quantile'),
      content.replace('</num_cats>','</num_cats><num_cats>5</num_cats>'),
      content.replace('<break>0.4','<break>0.99'),
      content.replace('<break>0.4','<break>NaN'),
      content.replace('>5</num_cats>', '>11</num_cats>'),
      content.replace('<name>Low</name>',''),
      content.replace('sequential','invalid'),
      '<project>'
    ];
    const initial=counts();
    for(const source of invalid){
      await upload(source,true);
      if(counts()!==initial)throw Error('Failed read replaced the active categories');
    }
    await upload(content);
    await click('#category-import');
    await wait(()=>ready()&&counts()==='[0,75,95,12,2]','sanitation');
    await click('#category-apply');
    await wait(()=>ready()&&q('#category-profile').value==='IBEU & Services','apply');
    await click('[data-category="5"]');
    return {...snapshot(),rejected:invalid.length};
  }
  if(step==='export'){
    const el=q('#category-variable');
    el.value='infra';
    el.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>ready()&&counts()==='[16,139,28,1,0]','infra');
    await click('#category-apply');
    await wait(()=>ready()&&q('#category-variable').value==='infra','applied');
    await click('[data-category="1"]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(q('#category-layer'),'Ceara');
    q('#category-layer').dispatchEvent(new Event('input',{bubbles:true}));await tick();
    let blob;
    const create=URL.createObjectURL,link=HTMLAnchorElement.prototype.click;
    try{
      if(!window.study?.saveClassification){
        URL.createObjectURL=b=>{blob=b;return create.call(URL,b)};
        HTMLAnchorElement.prototype.click=function(){if(this.download!=='Ceara.gda')throw Error('Wrong file name')};
      }
      await click('#category-export');
      await wait(()=>/Ceara.gda/.test(q('#category-xml-result')?.textContent),'save');
      return {...snapshot(),xml:blob?await blob.text():null};
    }finally{URL.createObjectURL=create;HTMLAnchorElement.prototype.click=link}
  }
  await click('#category-new');
  await click('.cat-prompt[open] .main-action');
  await upload(content);
  await click('#category-import');
  await wait(()=>ready()&&counts()==='[16,139,28,1,0]'&&q('#category-title').value.endsWith(' 2'),'new title');
  await click('#category-apply');
  await wait(()=>ready()&&q('#category-profile').value.endsWith(' 2'),'both definitions');
  await click('[data-category="4"]');
  return {...snapshot(),profiles:Array.from(q('#category-profile').options).map(x=>x.value)};
}
async function visitLegacyClassifications(h){
  await h.load('Ceara',184);
  await h.toolbar(selectMapAxes);
  await h.open('map-custom-new','Map');
  await h.study(require('../category-prompt.cjs'));
  const read=await h.study(editLegacyClassifications,'read',xml);
  read.keys=await h.selected(2);await h.capture('original');
  const save=()=>h.study(editLegacyClassifications,'export');
  const saved=await (h.exportLegacyProject?h.exportLegacyProject(save):save());
  saved.keys=await h.selected(16);await h.capture('exported');
  const copy=await h.study(editLegacyClassifications,'copy',saved.xml);
  copy.keys=await h.selected(1);
  await h.close();
  return {passed:true,read,saved,copy};
}
module.exports={visitLegacyClassifications,editLegacyClassifications};
