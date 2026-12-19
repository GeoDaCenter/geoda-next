// Execute inside a Category Editor opened from Map > Custom Breaks > Create
// New Custom on the original Ceara sample. Same DOM driver on both hosts.
async function exerciseCategories19(){
  const q=s=>document.querySelector('.category-editor '+s);
  async function wait(condition,stage){
    for(let i=0;i<400;i++){
      if(condition())return;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error('Category Editor '+stage+' '+(q('[role=alert]')?.textContent||'timed out'));
  }
  async function change(id,value){
    const el=q('#category-'+id);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await new Promise(r=>setTimeout(r,8));
  }
  const ready=()=>q('#category-apply:enabled');
  const counts=()=>q('.cat-bars')?.dataset.counts;
  await wait(()=>ready() && q('#category-k'),'open');
  await change('title','Custom1');
  await change('variable','sanitation');
  await change('scheme','sequential');
  await change('k','5');
  await wait(()=>ready() && q('#category-break-3'),'four cuts');
  for(const [i,value] of [.4,.6,.8,.9].entries())await change('break-'+i,String(value));
  await wait(()=>ready() && counts()==='[0,75,95,12,2]','sanitation');
  const sanitation=counts();
  ready().click();
  await wait(()=>ready() && q('#category-profile')?.value==='Custom1','apply');
  q('[data-category="5"]').click();
  await wait(()=>q('header span')?.textContent.endsWith('2 selected'),'two above 0.9');
  await change('variable','infra');
  await wait(()=>ready() && counts()==='[16,139,28,1,0]','infra');
  const infra=counts();
  ready().click();
  await wait(()=>ready() && q('[role=status]')?.textContent.startsWith('Applied'),'reuse');
  q('[data-category="1"]').click();
  await wait(()=>q('header span')?.textContent.endsWith('16 selected'),'sixteen below 0.4');
  return {sanitation:JSON.parse(sanitation),infra:JSON.parse(infra)};
}


// Run on the main toolbar (Desktop) or workspace (Web). Every case checks
// the returned Rust legend before selecting a real, nonempty class.
async function exerciseThemes19(){
  const q=id=>document.getElementById('theme-'+id);
  const root=()=>document.querySelector('.gda-legend[data-map-field="housing"]');
  const items=()=>Array.from(root()?.querySelectorAll('button[data-legend-item]')||[]);
  async function wait(check,name){
    for(let i=0;i<500;i++){
      if(check())return;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error('Ceara map '+name+' '+root()?.outerHTML.slice(0,300));
  }
  async function select(id,value,check){
    const el=q(id);
    if(!el || !Array.from(el.options).some(o=>o.value===value))
      throw Error('Missing theme selection '+id+' '+value);
    if(el.value!==value){
      el.value=value;
      el.dispatchEvent(new Event('change',{bubbles:true}));
    }
    await wait(check,id+' '+value);
  }
  await wait(()=>q('field'),'map variable');
  await select('field','housing',()=>root());
  const result={};
  for(const [method,index,expected] of [
    ['geoquantile',1,[37,36,38,37,36]],['geoequal',2,[8,21,75,73,7]],['geojenks',4,[9,36,66,67,6]],
    ['percentile',5,[2,16,74,74,16,2]],['stddev',0,[8,18,61,78,15,4]],
    ['box30',1,[0,46,46,48,44,0]],['box15',0,[6,40,46,48,43,1]]
  ]){
    if(method.startsWith('box')){
      if(q('method').value!=='box')await select('method','box',()=>q('hinge')&&root()?.dataset.method==='box15');
      await select('hinge',method==='box30'?'3':'1.5',()=>root()?.dataset.method===method);
    }else{
      await select('method',method,()=>root()?.dataset.method===method);
      if(method.startsWith('geo'))await select('k','5',()=>root()?.dataset.k==='5');
    }
    await wait(()=>items().length===expected.length,method+' classes');
    const counts=items().map(el=>Number(el.dataset.count));
    if(counts.join()!==expected.join())throw Error(method+' counts '+counts);
    items()[index].click();
    await wait(()=>items().every((item,i)=>Number(item.dataset.selected)===(i===index?counts[i]:0)),
      method+' linked selection');
    result[method]={counts,selected:counts[index],breaks:JSON.parse(root().dataset.breaks)};
  }
  return result;
}

async function exerciseLegend19(method,field,index){
  const legend=()=>Array.from(document.querySelectorAll('.gda-legend')).find(el=>
    el.dataset.method===method&&el.dataset.mapField===field);
  const items=()=>Array.from(legend()?.querySelectorAll('button[data-legend-item]')||[]);
  let clicked=false;
  for(let i=0;i<400;i++){
    const current=items();
    if(current[index] && !current[index].disabled){
      if(!clicked){ current[index].click();clicked=true; }
      else if(current.every((el,j)=>Number(el.dataset.selected)===(j===index?Number(el.dataset.count):0)))
        return {field,method,index,counts:current.map(el=>Number(el.dataset.count)),
          selected:Number(current[index].dataset.selected),breaks:JSON.parse(legend().dataset.breaks)};
    }
    await new Promise(r=>setTimeout(r,25));
  }
  throw Error('Map legend '+method+' '+field+' index '+index);
}

async function saveCategories19(){
  for(let i=0;i<400;i++){
    const button=document.querySelector('#categories-save:enabled');
    if(button){
      const name=document.querySelector('#categories-name').value;
      if(name!=='CATEGORIES')throw Error('Unexpected category field '+name);
      button.click();
      return name;
    }
    await new Promise(r=>setTimeout(r,25));
  }
  throw Error('Save Categories not ready');
}

module.exports={exerciseThemes19,exerciseCategories19,exerciseLegend19,saveCategories19};
