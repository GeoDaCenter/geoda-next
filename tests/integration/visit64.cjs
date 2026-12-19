const {axes19}=require('./visit19.cjs');

async function rates64(action){
  const q=s=>document.querySelector('.atool '+s);
  const all=s=>[...document.querySelectorAll('.atool '+s)];
  const paths=i=>all('[data-side64="'+i+'"] path[data-slot]');
  const selected=i=>paths(i).filter(el=>el.getAttribute('fill')==='#ff6313').map(p=>+p.dataset.slot);
  const fields=()=>all('[data-variable]').map(c=>c.value);
  const bands=i=>all('[data-side64="'+i+'"] [data-band64]');
  const pause=()=>new Promise(r=>setTimeout(r,20));
  async function wait(test,label,allowError=false){
    for(let i=0;i<600;i++){
      if(!allowError&&q('[role=alert]'))throw Error(q('[role=alert]').textContent);
      if(test())return;
      await pause();
    }
    throw Error('Rate comparison '+action+' '+label+' '+document.querySelector('.atool')?.innerText.slice(0,310));
  }
  async function set(sel,value){
    const el=q(sel);
    if(el.tagName==='SELECT'){
      el.value=value;
      el.dispatchEvent(new Event('change',{bubbles:true}));
    }else{
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,String(value));
      el.dispatchEvent(new Event('input',{bubbles:true}));
    }
    await wait(()=>q(sel)?.value===String(value),sel);
    await pause();
  }
  async function run(){
    q('button[type=submit]').click();
    await wait(()=>q('[data-rate-map]')&&!q('[data-compare64]:disabled'),'run');
  }
  async function method(id){
    q('[data-rate-map]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    const sel='[data-rate-method="'+id+'"]';
    await wait(()=>q(sel),sel);
    q(sel).click();
    await wait(()=>!q('[data-rate-map]')&&q('button[type=submit]:enabled'),'change method');
    return {fields:fields(),scale:+q('[data-setting=scale]').value,
      k:+q('[data-setting=classes]').value,theme:q('[data-rate-theme]')?.value??null};
  }
  async function pair(){
    q('[data-compare64]').click();
    await wait(()=>paths(0).length===184&&paths(1).length===184,'two maps');
    q('[data-pair64]').scrollIntoView({block:'start'});
    return {fields:fields(),cut:+q('[data-match64]').dataset.cut,
      sides:[0,1].map(i=>({values:paths(i).map(p=>+p.dataset.value),
        classes:paths(i).map(p=>+p.dataset.class),counts:bands(i).map(e=>+e.dataset.count)}))};
  }
  async function linked(n){
    const count=i=>bands(i).reduce((a,b)=>a+Number(b.dataset.n),0);
    await wait(()=>selected(0).length===n&&selected(0).join()===selected(1).join()&&
      count(0)===n&&count(1)===n,'linked '+n);
    return selected(0);
  }
  function event(el,type,x,y){
    el.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:64,button:0,clientX:x,clientY:y,buttons:type==='pointerup'?0:1}));
  }
  await wait(()=>q('[data-variable="0"]'),'variables');
  if(action==='GDP'){
    await run();
    const eb=await method('eb');
    await run();
    const risk=await method('risk');
    await run();
    const output=await pair();
    bands(1)[5].click();
    return {...output,eb,risk,highest:await linked(1)};
  }
  if(action==='above'){
    q('[data-match64]').click();
    return linked(9);
  }
  if(action==='Zika'){
    await method('rate');
    await set('[data-variable="0"]','acu_zik_3q');
    await set('[data-variable="1"]','pop_zikv');
    await set('[data-rate-theme]','geoquantile');
    await set('[data-setting=classes]',5);
    await set('[data-setting=scale]',100000);
    await run();
    const risk=await method('risk');
    await run();
    const eb=await method('eb');
    await set('[data-setting=classes]',6);
    await set('[data-setting=scale]',1);
    await run();
    const output=await pair();
    bands(0)[3].click();
    return {...output,risk,eb,zero:await linked(152)};
  }
  if(action==='lift'){
    q('[data-match64]').click();
    return linked(60);
  }
  if(action==='brush'){
    // Three small neighbors in Ceará. All cross the EB median from zero.
    const svg=q('[data-side64="0"] svg');
    const matrix=svg.getScreenCTM();
    const centers=[68,120,128].map(i=>{
      const points=Array.from(paths(0)[i].getAttribute('d').matchAll(/[ML]([^,]+),([^MLZ]+)/g));
      const mean=k=>points.reduce((sum,p)=>sum+Number(p[k]),0)/points.length;
      return new DOMPoint(mean(1),mean(2)).matrixTransform(matrix);
    });
    const xs=centers.map(p=>p.x),ys=centers.map(p=>p.y);
    const box=[Math.min(...xs)-matrix.a,Math.min(...ys)-matrix.d,Math.max(...xs)+matrix.a,Math.max(...ys)+matrix.d];
    event(svg,'pointerdown',box[0],box[1]);
    event(svg,'pointermove',box[2],box[3]);
    await wait(()=>q('[data-brush=active]'),'active brush');
    await linked(3);
    event(svg,'pointerup',box[2],box[3]);
    await wait(()=>q('[data-brush=held]'),'held brush');
    return {held:true,slots:await linked(3)};
  }
  if(action==='posterior'){
    const el=paths(1)[68],pt=el.getBoundingClientRect();
    event(el,'pointerdown',pt.x+pt.width/2,pt.y+pt.height/2);
    event(el,'pointerup',pt.x+pt.width/2,pt.y+pt.height/2);
    await linked(1);
    q('[data-rate32] summary').click();
    await wait(()=>q('[data-rate32][open] [data-rate32-slot="68"]')&&q('[data-bayes64]'),'posterior');
    q('[data-rate32]').scrollIntoView({block:'start'});
    const t=q('[data-rate32-slot]');
    return {terms:JSON.parse(t.dataset.rate32Values),shown:Array.from(t.rows,r=>+r.cells[1].textContent)};
  }
  if(action==='save'){
    q('[data-rate-map]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('[data-rate-context]'),'Save Rates');
    q('[data-rate-context]').click();
    await wait(()=>document.activeElement===q('[data-rate-field]'),'Save Rates focus');
    q('[data-both64]').click();
    await wait(()=>q('[data-raw64]'),'second variable');
    const names=[q('[data-raw64]').value,q('[data-rate-field]').value];
    await set('[data-raw64]',names[1].toLowerCase());
    q('[data-save-rates]').click();
    await wait(()=>q('[role=alert]')?.textContent.includes('different field names'),'collision',true);
    await set('[data-raw64]',names[0]);
    q('[data-save-rates]').click();
    return {names,collision:true};
  }
  throw Error(action);
}

async function read64(names){
  const q=s=>document.querySelector(s);
  async function page(start){
    for(let i=0;i<600;i++){
      const cols=names.map(name=>q('button[data-column="'+name+'"]')?.closest('th').dataset.fieldIndex);
      const tbody=q('tbody[data-epoch]');
      if(cols.every(x=>x!=null)&&tbody?.closest('table').ariaBusy==='false'&&+tbody.dataset.start===start){
        return Array.from(tbody.rows,row=>[row.dataset.key,row.ariaSelected==='true',
          ...cols.map(col=>+row.querySelector('td[data-cell-index="'+col+'"]').title)]);
      }
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Saved rates page '+start);
  }
  const first=await page(0);
  q('#next-page').click();
  return first.concat(await page(100));
}
async function visit64(h){
  await h.load('Ceara',184);
  await h.toolbar(axes19);
  await h.open('rate','Rates');
  const ui=action=>h.study(rates64,action);
  const gdp=await ui('GDP');
  gdp.keys=await h.selected(1);
  await h.capture('risk-pair');
  gdp.above=await ui('above');
  gdp.excess=await h.selected(9);
  const zika=await ui('Zika');
  zika.zeroKeys=await h.selected(152);
  zika.lift=await ui('lift');
  zika.liftKeys=await h.selected(60);
  const brush=await ui('brush');
  brush.keys=await h.selected(3);
  await h.capture('eb-pair');
  const posterior=await ui('posterior');
  posterior.keys=await h.selected(1);
  await h.capture('posterior');
  const saved=await ui('save');
  saved.rows=await h.table(read64,saved.names);
  saved.keys=await h.selected(1);
  return {passed:true,gdp,zika,brush,posterior,saved};
}
module.exports={visit64};
