const {exerciseThemes19,exerciseCategories19,exerciseLegend19,saveCategories19}=require('./category19.cjs');

async function setupAxes19(h){
  if(h.overview)await h.overview(axes19,['sanitation','infra']);
  else await h.toolbar(axes19);
}

async function axes19(){
  for(const [id,value] of [['theme-x','sanitation'],['theme-y','infra']]){
    const input=document.getElementById(id);
    if(!input)throw Error('Missing '+id);
    input.value=value;
    input.dispatchEvent(new Event('change',{bubbles:true}));
    for(let i=0;i<300;i++){
      await new Promise(r=>setTimeout(r,25));
      if(document.getElementById(id).value===value)break;
    }
    if(document.getElementById(id).value!==value)throw Error('Plot axes '+id);
  }
  document.querySelector('dialog[aria-label="Overview variables"][open] p button')?.click();
}

async function maps19(step){
  const q=s=>document.querySelector('.stat-view '+s);
  const all=s=>Array.from(document.querySelectorAll('.stat-view '+s));
  const active=()=>all('svg [data-selected=true]');
  const sleep=()=>new Promise(r=>setTimeout(r,20));
  async function wait(test){
    for(let i=0;i<600;i++){
      const error=document.querySelector('[role=alert]')?.textContent;
      if(error)throw Error(step+' '+error);
      if(test())return;
      await sleep();
    }
    throw Error(step+' '+test+' '+document.body.innerText.slice(-220));
  }
  if(step==='save'){
    q('.map-settings').click();
    await wait(()=>q('#colocation-save')?.offsetHeight);
    q('#colocation-save').click();
    await wait(()=>q('[data-save-codes][open]'));
    q('[data-save-codes] [type=submit]').click();
    return;
  }
  if(step==='colocation'){
    for(const name of ['zika_d','mic_d']){
      const input=()=>q('[data-candidate][value="'+name+'"]');
      await wait(input);
      input().click();
      await wait(()=>input().checked);
    }
    await wait(()=>q('[data-co-ok]:enabled'));
    q('[data-co-ok]').click();
  }
  if(step==='movie'){
    await wait(()=>q('[data-stat-field]'));
    const field=q('[data-stat-field]');
    field.value='sanitation';
    field.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('#movie-frame')?.max==='184');
  }else await wait(()=>all('svg [data-slot]').length>=184);
  const fields=all('[data-stat-field],[data-variable]').sort((a,b)=>a.dataset.variable-b.dataset.variable).map(el=>el.value);
  if(step==='movie'){
    const slider=q('#movie-frame');
    const seek=n=>{
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(slider,n);
      slider.dispatchEvent(new Event('input',{bubbles:true}));
    };
    seek(21);
    const linked=(frame,count,record)=>q('output[data-frame="'+frame+'"][data-linked=true]')&&
      +document.querySelector('.animation').dataset.count===count&&(!record||+q('output').dataset.record===record);
    await wait(()=>linked(21,21,14));
    const summary=q('output').textContent;
    if(!summary.includes('2301208')||!summary.endsWith('0.536'))throw Error(summary);
    q('#movie-cumulative').click();
    await wait(()=>linked(21,1,14));
    q('#movie-next').click();
    await wait(()=>linked(22,1)&&q('output').dataset.record!=='14');
    q('#movie-back').click();
    await wait(()=>linked(21,1,14));
    q('#movie-cumulative').click();
    await wait(()=>linked(21,21,14));
    return {summary,fields};
  }
  if(step==='cartogram'){
    const before=all('circle').map(c=>+c.getAttribute('cx'));
    if(before.length!==184)throw Error('Cartogram incomplete');
    q('[data-extra="100"]').click();
    await wait(()=>q('[data-iterations="200"]')&&all('circle').length===184);
    const moved=all('circle').filter((c,i)=>Math.abs(c.getAttribute('cx')-before[i])>1e-5).length;
    if(moved<170)throw Error('No cartogram improvement '+moved);
    q('[data-bin="0"]').click();
    await wait(()=>active().length===6);
    return {fields,moved,slots:active().map(c=>+c.dataset.slot)};
  }
  const counts=all('[data-bin]').sort((a,b)=>a.dataset.bin-b.dataset.bin).map(el=>+el.dataset.count);
  q('[data-bin="1"]').click();
  await wait(()=>active().length===17);
  return {fields,counts,slots:active().map(c=>+c.dataset.slot)};
}

async function table19(field){
  for(let i=0;i<600;i++){
    const t=document.querySelector('tbody[data-epoch]');
    if(t?.closest('table').ariaBusy==='false'&&document.querySelector('[data-column="'+field+'"]')){
      const index=Array.from(document.querySelectorAll('button[data-column]'),b=>b.dataset.column).indexOf(field);
      if(index<0)throw Error('Column not available');
      return Array.from(t.rows,r=>[r.dataset.key,Number(r.cells[1+index].title)]);
    }
    await new Promise(r=>setTimeout(r,25));
  }
  throw Error('Table update '+field);
}

async function visit19(h){
  const report={passed:true};
  await h.load('Ceara',184);
  await setupAxes19(h);
  await h.openStyles?.();
  const style=h.styles||h.toolbar;
  report.themes=await style(exerciseThemes19);
  report.box=await h.selected(6);
  await h.open('map-custom-new');
  await h.study(require('./category-prompt.cjs'));
  report.custom=await h.study(exerciseCategories19);
  report.first=await h.selected(16);
  await h.capture('category');
  await h.close();
  report.legend=await style(exerciseLegend19,'custom:Custom1','infra',3);
  report.last=await h.selected(1);
  await h.open('map-categories-save');
  report.field=await h.study(saveCategories19);
  report.categories=await h.table(table19,report.field);
  for(const [kind,count] of [['movie',21],['cartogram',6],['colocation',17]]){
    await h.open(kind);
    if(kind==='cartogram')await h.study(require('./cartogram-map.cjs').chooseCartogram,'housing');
    report[kind]=await h.study(maps19,kind);
    report[kind].keys=await h.selected(count);
    await h.capture(kind);
    if(kind==='colocation'){
      await h.study(maps19,'save');
      report.codes=await h.table(table19,'CO_I');
    }else await h.close();
  }
  return report;
}
module.exports={visit19,axes19,setupAxes19};
