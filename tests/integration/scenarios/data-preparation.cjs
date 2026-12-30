// Renderer-side actions, shared by the browser and isolated Electron windows.
async function exerciseDataPreparation(step, arg) {
  const q = s=>document.querySelector(s);
  const all = s=>Array.from(document.querySelectorAll(s));
  const sleep=()=>new Promise(r=>setTimeout(r,25));
  async function wait(test) {
    for(let i=0;i<600;i++){
      if(q('[role=alert]')?.textContent) throw Error(step+' '+q('[role=alert]').textContent);
      if(test()) return;
      await sleep();
    }
    throw Error('Timed out in '+step+' '+test.toString()+' '+document.body.innerText.slice(0,80));
  }
  async function click(selector) {
    await wait(()=>q(selector) && !q(selector).disabled);
    const b=q(selector);
    b.scrollIntoView({block:'center'});
    b.dispatchEvent(new MouseEvent('click',{bubbles:true}));
    await sleep();
  }
  async function set(selector, value) {
    await wait(()=>q(selector));
    const el=q(selector);
    if(Array.isArray(value)) {
      for(const o of el.options) o.selected=value.includes(o.value);
    } else el.value=value;
    el.dispatchEvent(new Event('change',{bubbles:true}));
    await sleep();
    if(!Array.isArray(value) && el.value!==value) throw Error('Not set '+selector);
  }
  if(step==='group'||step==='dissolve'){
    await wait(()=>q('#tools-ready')?.dataset.ready==='true');
    const table=step==='group';
    await set(table?'#aggregate-group':'#spatial-group','districtno');
    await set('#join-aggregate','sum');
    await set('#join-column','2000_POP');
    await set('#aggregate-more',['2010_POP','TOT_POP']);
    await click(table?'#aggregate-run':'#tools-preview');
    const selector=table?'tbody[data-sql] tr':'tbody[data-preview] tr';
    await wait(()=>all(selector).length===9);
    const rows=all(selector).map(r=>Array.from(r.cells,c=>c.innerText));
    await click(selector);
    await wait(()=>q(selector).ariaSelected==='true');
    return rows.map(r=>table?r.slice(0,5).map(Number):[r[0],...r.slice(2)].map(Number));
  }
  if(step==='back') {
    await click(q('#sql-close')?'#sql-close':'#tools-close');
    await wait(()=>q('tbody[data-epoch]') && !q('.sql-workspace'));
    return;
  }
  if(step==='pca') {
    await wait(()=>q('[data-pca-method]'));
    await wait(()=>q('[data-study-example]'),'textbook fields');
    q('[data-study-example]').click();
    await wait(()=>q('[data-variable]'),'selected fields');
    const fields=all('[data-variable]').sort((a,b)=>a.dataset.variable-b.dataset.variable).map(s=>s.value);
    if(fields.length!==10) throw Error('Wrong columns '+JSON.stringify(fields));
    await click('.atool form button[type=submit]');
    await wait(()=>q('[data-pca-results]'));
    const count=Number(q('[data-pca-count]').value);
    if(count!==7) throw Error('PCA count '+count);
    await wait(()=>all('[data-scatter] circle').length===261);
    const pair=q('[data-scatter] [data-slot="0"]').dataset.coordinate.split(',').map(Number);
    const dot=q('[data-scatter] [data-slot="0"]');
    dot.scrollIntoView({block:'center'});
    const rect=dot.getBoundingClientRect();
    for(const type of ['pointerdown','pointerup'])
      dot.dispatchEvent(new PointerEvent(type,{pointerId:17,button:0,bubbles:true,
        clientX:rect.left+rect.width/2,clientY:rect.top+rect.height/2}));
    await wait(()=>q('[data-scatter] [data-slot="0"]').getAttribute('fill')==='#ff6313');
    return {fields,count,pair};
  }
  if(step==='pointmap'){
    await click('[data-dimension="0"]');
    await wait(()=>all('[data-rate-map] path[data-slot]').length===261);
    const values=all('[data-rate-map] path[data-slot]').map(p=>+p.dataset.value);
    if(Math.abs(values[0]-arg)>1e-12) throw Error('Lost PC1');
    await click('[data-rate-map] path[data-slot="1"]');
    await wait(()=>q('[data-rate-map] [data-slot="1"]').dataset.selected==='true');
    return values.slice(0,3);
  }
  if(step==='save'){
    await click('[data-pca-save]');
    await wait(()=>all('[data-pca-field]').length===7);
    if(!all('[data-pca-field]').every((el,i)=>el.value==='PC'+(i+1))) throw Error('Default names');
    q('[data-pca-apply]').click();
    return;
  }
  if(step==='stored'){
    const fields=['PC1','PC2','PC3','PC4','PC5','PC6','PC7'];
    await wait(()=>fields.every(f=>q('[data-column="'+f+'"]')) && q('tbody tr[aria-selected="true"]'));
    const order=all('[data-column]').map(el=>el.dataset.column);
    const row=q('tbody tr[aria-selected="true"]');
    return {key:row.dataset.key,values:fields.map(f=>Number(row.cells[1+order.indexOf(f)].title))};
  }
  throw Error('Unknown step '+step);
}

async function visitDataPreparation(host) {
  const report={};
  report.points=await host.points();
  await host.load('ChicagoCCA',77);
  report.merge=await host.merge();
  report.mergedKey=await host.selected(1);
  if(report.mergedKey[0]!=='35') throw Error('Incorrect merge selection');
  for(const op of ['group','dissolve']){
    await host.open(op);
    report[op]=await host.drive(op);
    report[op+'Keys']=await host.selected(12);
    await host.capture(op);
    await host.drive('back');
  }
  report.grid=await host.grid();
  await host.load('ItalyBanks',261);
  await host.open('pca');
  report.pca=await host.drive('pca');
  report.scatter=await host.selected(1);
  report.map=await host.drive('pointmap',report.pca.pair[0]);
  report.picked=await host.selected(1);
  await host.capture('banks');
  await host.drive('save');
  report.stored=await host.drive('stored');
  if(report.scatter[0]!=='1'||report.picked[0]!=='8'||report.stored.key!=='8'||
    !(Math.abs(report.stored.values[0]-report.map[1])<1e-10)) throw Error('Score selection or save failed');
  return report;
}
module.exports={exerciseDataPreparation,visitDataPreparation};
