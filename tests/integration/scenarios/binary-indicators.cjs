async function inspectBinaryIndicators(kind,action,params){
  const root=()=>document.querySelector('[data-study="'+kind+'"]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,20));
  async function wait(test){
    for(let i=0;i<1200;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
      if(test())return;
      await tick();
    }
    throw Error(action+' '+test+' '+root()?.textContent.slice(-220));
  }
  async function click(s){
    await wait(()=>q(s)?.matches(':enabled'));
    q(s).click();
    await tick();
  }
  async function set(s,value){
    await wait(()=>q(s)?.matches(':enabled'));
    q(s).value=String(value);
    q(s).dispatchEvent(new Event('change',{bubbles:true}));await tick();
    await wait(()=>q(s)?.value===String(value));
  }
  const marked=()=>all('[data-lisa-map]').map(panel=>Array.from(panel.querySelectorAll('[data-marked=true]'),el=>+el.dataset.slot));
  const select=async(n)=>{
    await wait(()=>+root().dataset.count===n&&marked().length===1&&marked().every(slots=>slots.length===n));
    return marked();
  };
  if(action==='save'){
    await click('#lisa26-save');
    await wait(()=>q('#focal88'));
    if(q('#focal88').checked)throw Error('Legacy complete rows should be the default');
    if(params)await click('#focal88');
    return {names:all('.lisa-save input[type=text]').map(i=>i.value),focal:q('#focal88').checked};
  }
  if(action==='commit'){
    await click('#lisa26-commit');
    return true;
  }
  if(['single','filter','swap'].includes(action)&&q('#binary88')?.getAttribute('aria-pressed')==='true'){
    await click('#binary88');
    await wait(()=>q('[data-lisa-significance="1"]'));
  }
  if(action==='single'){
    await wait(()=>q('#lisa26-filter option[value="0.00001"]'));
    await set('#lisa26-filter',.00001);
    await wait(()=>q('[data-lisa-significance="1"]')?.dataset.n==='1');
    await click('[data-lisa-significance="1"]');
    await click('#binary88');
    await wait(()=>q('[data-lisa-binary="1"]'));
    const marks=await select(1);
    await click('#inspect88');
    await wait(()=>q('[data-id88]'));
    return {marks,key:q('[data-id88]').dataset.id88,text:q('[data-id88]').textContent,
      hit:all('[data-join88][data-hit=true]').map(el=>+el.dataset.join88)};
  }
  if(action==='neighbors'||action==='joins'){
    await click('#'+action+'88');
    return select(params);
  }
  if(action==='run'){
    await set('#lisa26-permutations',99999);
    await set('#lisa26-weights','');
    if(kind==='joinCo'){
      for(const field of params){
        await click('#lisa29-fields input[value="'+field+'"]');
      }
    }else{
      for(const [i,field] of params.entries())await set('#lisa29-variable-'+i,field);
    }
  }
  if(action==='swap')await click('#swap88');
  if(action!=='filter'){
    await click('#lisa26-run');
    await wait(()=>q('[data-lisa-significance="1"]')&&q('#binary88:enabled')&&q('#lisa26-filter option[value="0.00001"]'));
  }else{
    await set('#lisa26-filter',params);
    await wait(()=>q('#lisa26-filter:enabled')?.value===String(params));
  }
  const cuts=all('[data-lisa-significance]').map(el=>+el.dataset.n);
  await click('#binary88');
  await wait(()=>q('[data-lisa-binary="1"]'));
  const counts=all('[data-lisa-binary]').map(el=>+el.dataset.n);
  const sites=all('[data-lisa-map=binary] [data-category="1"]').map(el=>+el.dataset.slot);
  await click('#lisa26-select');
  await click('#lisa26-cores');
  const marks=await select(791-cuts[0]);
  return {counts,cuts,sites,marks};
}

async function readIndicatorFields(names){
  const q=s=>document.querySelector(s),header=n=>q('[data-column="'+n+'"]');
  const page=()=>q('tbody[data-epoch]');
  async function wait(test){
    for(let i=0;i<710;i++){
      if(page()?.closest('table').ariaBusy==='false'&&test())return;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Table '+names+' '+test+' '+page()?.dataset.start);
  }
  await wait(()=>names.every(header));
  const indices=names.map(n=>header(n).closest('th').dataset.fieldIndex);
  if(+page().dataset.start>0)q('[aria-label="First page"]').click();
  const out=[];
  for(let i=0;i<791;i+=100){
    await wait(()=>+page().dataset.start===i&&page().rows.length===Math.min(100,791-i));
    for(const tr of page().rows){
      const values=indices.map(j=>{
        const text=tr.querySelector('[data-cell-index="'+j+'"]').title;
        if(text==='Missing')return null;
        if(!text||!Number.isFinite(+text))throw Error('Saved cell '+text);
        return +text;
      });
      out.push([tr.dataset.key,...values]);
    }
    if(i<700)q('[aria-label="Next page"]').click();
  }
  page().rows[0].lastElementChild.scrollIntoView({block:'nearest',inline:'end'});
  return out;
}
async function visitBinaryIndicators(h){
  const r={passed:true};
  await h.load('ChicagoSDOH',791);
  let kind='joinBi';
  const step=async(action,args=null)=>{
    const result=await h.study(inspectBinaryIndicators,kind,action,args);
    const marks=Array.isArray(result)?result:result?.marks;
    if(marks)marks.push(await h.linked('significance',require('../linked-marks.cjs'),'significance',marks[0]));
    return result;
  };
  const linked=async(tag,action,params,n)=>{
    const result=await step(action,params);
    r[tag]={...result,keys:await h.selected(n)};
  };
  await h.open(kind,'Space');
  await linked('hispBlk','run',['Hisp','Blk'],12);
  await linked('blkHisp','swap',null,7);
  await linked('outlier','single',null,1);
  r.neighbors={marks:await step('neighbors',11),keys:await h.selected(11)};
  await h.capture('neighbors');
  r.both={marks:await step('joins',12),keys:await h.selected(12)};
  await h.close();
  kind='joinCo';
  await h.open(kind,'Space');
  await linked('co','run',['Blk','CAR'],90);
  await linked('co01','filter',.01,57);
  await h.capture('colocation');
  await h.close();
  kind='joinLocal';
  for(const [field,n,k,focal] of [['Hisp',132,103,true],['Blk',227,188,false]]){
    await h.open(kind,'Space');
    await linked(field,'run',[field],n);
    await linked(field+'01','filter',.01,k);
    if(focal)await h.capture('indicator');
    const save=await step('save',focal);
    await step('commit');
    save.rows=await h.table(readIndicatorFields,save.names);
    save.keys=await h.selected(k);
    r[field].save=save;
    await h.closeAfterSave();
  }
  return r;
}
module.exports={visitBinaryIndicators,readIndicatorFields};
