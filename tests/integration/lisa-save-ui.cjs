const {exerciseTimeEditor}=require('./time-groups.cjs');

// All interactions below execute in both the study window and the web view.
async function saveLocalResults(kind,step,arg){
  const root=()=>document.querySelector('[data-study="'+kind+'"]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)??[]);
  const pause=()=>new Promise(resolve=>setTimeout(resolve,24));
  async function wait(fn){
    for(let i=0;i<3000;i++){
      const error=q('[role=alert]')?.innerText;
      if(error)throw Error(kind+' '+step+' '+error);
      if(fn())return;
      await pause();
    }
    throw Error(kind+' '+step+' '+fn+' '+root()?.innerText.slice(-200));
  }
  async function click(s){
    await wait(()=>q(s)?.matches(':enabled'));
    q(s).click();await pause();
  }
  async function set(s,v){
    await wait(()=>q(s)?.matches(':enabled'));
    q(s).value=String(v);
    q(s).dispatchEvent(new Event('change',{bubbles:true}));
    await pause();
    if(q(s)?.value!==String(v))throw Error('Cannot choose '+s+' '+v);
  }
  if(step==='run'){
    if(kind==='diffLocal'){
      await set('#moran24-variable-0','p_PHA00');
      await set('#moran24-period-0',2);
      await set('#moran24-period-1',1);
    }else if(kind==='ebLocal'){
      await set('#moran24-variable-0','DIS20');
      await set('#moran24-variable-1','PTOT20');
    }else{
      await set('#lisa27-variable','p_PHA00');
      await set('#lisa27-period','1');
    }
    if(q('#lisa26-next'))await click('#lisa26-next');
    await set('#lisa26-permutations',99999);
    if(q('#lisa26-show-significance')&&!q('#lisa26-show-significance').checked)await click('#lisa26-show-significance');
    await click('#lisa26-run');
    await wait(()=>q('[data-lisa-cluster="1"]'));
    const counts=all('[data-lisa-cluster]').map(b=>+b.dataset.n);
    await click('[data-lisa-cluster="1"]');
    await wait(()=>+root()?.dataset.count===counts[1]);
    return counts;
  }
  if(step==='compare'){
    if(q('.lisa-popup'))await click('#lisa26-done');
    await click('#compare46');
    await set('#lisa46-other','lisa26');
    await set('#lisa50-reference',arg[0]);
    await click('#lisa46-go');
    await wait(()=>q('#lisa46-cross:enabled')&&!q('.lisa-popup'));
    await click('#lisa46-cross');
    await wait(()=>q('[data-cross=all-all]'));
    const sel='[data-cross="'+arg[1]+'"]';
    const counts=all('table.cross46 tbody tr').map(tr=>Array.from(tr.querySelectorAll('button[data-cross]'),b=>+b.dataset.count));
    await click(sel);
    await wait(()=>+root()?.dataset.count===arg[2]&&+q(sel).dataset.selected===arg[2]);
    const marks=all('[data-lisa-map=cluster]').map(map=>Array.from(map.querySelectorAll('[data-marked=true]'),o=>+o.dataset.slot));
    if(marks.length!==1||marks[0].length!==arg[2])throw Error('Mismatched linked locations');
    return {counts,marks:marks[0]};
  }
  if(step==='save'){
    if(q('.lisa-popup'))await click('#lisa26-done');
    await click('#lisa26-save');
    await wait(()=>q('.lisa-save input[type=text]'));
    const inputs=all('.lisa-save input[type=text]');
    const names=inputs.map(t=>t.value);
    const checkboxes=all('.lisa-save input[type=checkbox]');
    checkboxes[0].click();await pause();
    if(!inputs[0].disabled||!checkboxes.slice(1).every(t=>t.checked))throw Error('Cannot choose outputs');
    checkboxes[0].click();await pause();
    if(inputs.some(el=>el.disabled))throw Error('Missing output');
    return names;
  }
  if(step==='apply'){
    await click('#lisa26-commit');
    return true;
  }
}
async function readLocalResults(names){
  const q=s=>document.querySelector(s);
  const page=()=>q('tbody[data-epoch]');
  async function ready(test){
    for(let i=0;i<800;i++){
      if(page()?.closest('table').ariaBusy==='false'&&test())return;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Incomplete Table '+names+' '+test+' '+page()?.dataset.start);
  }
  const header=name=>q('[data-column="'+name+'"]');
  await ready(()=>names.every(header));
  const fields=names.map(n=>header(n).closest('th').dataset.fieldIndex);
  if(+page().dataset.start>0)q('[aria-label="First page"]').click();
  const rows=[];
  for(let i=0;i<570;i+=100){
    await ready(()=>+page().dataset.start===i&&page().rows.length===Math.min(100,570-i));
    for(const tr of page().rows){
      const values=fields.map(j=>Number(tr.querySelector('[data-cell-index="'+j+'"]').title));
      if(!values.every(Number.isFinite))throw Error('Column did not save');
      rows.push([tr.dataset.key,...values]);
    }
    if(i+100<570)q('[aria-label="Next page"]').click();
  }
  page().rows[0].lastElementChild.scrollIntoView({block:'nearest',inline:'end'});
  return rows;
}
async function visitLocalSaveDialog(h){
  await h.load('Oaxaca',570);
  await h.open('timeEditor','Time');
  await h.study(exerciseTimeEditor);
  await h.close();
  const report={};
  for(const kind of ['diffLocal','ebLocal','gearyLocal','getis','getisStar']){
    await h.open(kind,'Space');
    const ui=(step,arg=null)=>h.study(saveLocalResults,kind,step,arg);
    const counts=await ui('run');
    const r=report[kind]={counts,keys:await h.selected(counts[1])};
    for(const args of kind==='diffLocal'?[['p_PHA10','1-2',36],['p_PHA20','1-1',9]]:
        kind==='ebLocal'?[['p_DIS20','1-0',4]]:[]){
      const c=r[args[0]]=await ui('compare',args);
      await h.linked('paired',require('./linked-marks.cjs'),'cluster',c.marks);
      c.keys=await h.selected(args[2]);
      await h.capture('compare-'+args[0]);
    }
    r.names=await ui('save');
    if(kind==='ebLocal'||kind==='getisStar')await h.capture('save-'+kind);
    await ui('apply');
    r.rows=await h.table(readLocalResults,r.names);
    await h.closeAfterSave();
  }
  return report;
}
module.exports={visitLocalSaveDialog};
