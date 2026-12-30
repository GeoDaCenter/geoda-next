// Shared browser-side actions, executed in either the real Electron table or the Web workspace.
async function dataManagerAction(op, arg) {
  const q = s => document.querySelector(s);
  const sleep = () => new Promise(r => setTimeout(r, 25));
  const wait = async (condition, name) => {
    for (let i=0; i<800; i++) {
      if (condition()) return;
      const issue = q('.tool-workspace [role=alert],.alert');
      if (issue) throw Error(op+' '+issue.textContent);
      await sleep();
    }
    throw Error(op+' waiting for '+name+' '+(q('#tools-ready')?.innerText || q('#sql-status')?.textContent));
  };
  const click = async id => {
    await wait(()=>q(id) && !q(id).disabled,id);
    q(id).click();
    await sleep();
  };
  async function set(id, value) {
    const input = q(id);
    if (!input) throw Error('missing '+id);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input),'value').set.call(input,value);
    input.dispatchEvent(new Event(input.tagName === 'SELECT' ? 'change' : 'input',{bubbles:true}));
    await sleep();
    if(q(id).value!==value) throw Error(id+' could not set '+value);
  }
  const ready = () => q('#tools-ready')?.dataset.ready === 'true';
  const preview = () => q('tbody[data-preview]');
  if (op==='click') return click(arg);
  if (op==='apply') {
    const prior = preview().dataset.epoch;
    await click('#tools-apply');
    await wait(()=>q('#sql-toggle') && q('tbody')?.dataset.epoch && q('tbody').dataset.epoch!==prior &&
        q('tbody').closest('table').ariaBusy==='false', 'updated active table');
    return Array.from(document.querySelectorAll('button[data-column]'), c=>c.dataset.column);
  }
  if (op==='manager') {
    await click('#data-toggle');
    await wait(ready, 'catalog');
    const list=()=>Array.from(q('#data-table').options, o=>o.value);
    const history=[list()];
    const dt=new DataTransfer();
    const file=arg instanceof File ? arg :
      new File([Uint8Array.from(atob(arg), c=>c.charCodeAt(0))],'regions.fgb');
    dt.items.add(file);
    q('#data-files').files=dt.files;
    q('#data-files').dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>ready() && q('#data-table').value==='overlay','file import');
    history.push(list());
    await set('#data-rename','areas');
    await click('#data-save');
    await wait(()=>ready() && q('#data-table').value==='areas','rename');
    history.push(list());
    await click('#data-drop');
    await click('#data-confirm');
    await wait(()=>ready() && !list().includes('areas'),'confirmed drop');
    history.push(list());
    await click('#tools-close');
    return history;
  }
  if (op!=='preview') await click('#'+op);
  await wait(ready,'catalog');
  if(arg?.['calc-expression'])await click('#calc-expression-mode');
  for (const [k,v] of Object.entries(arg || {})) await set('#'+k,v);
  if(op==='join-toggle') return;
  await click('#tools-preview');
  await wait(()=>ready() && !q('#tools-apply').disabled && preview()?.rows.length===85, 'preview');
  return Array.from(preview().rows,r=>[r.dataset.key,r.cells[1].textContent]);
}

async function exerciseDataManager({drive, verify, sql, capture, file}) {
  const result={};
  const pick = key => () => drive('click','tbody[data-preview] tr[data-key="'+key+'"]');
  result.tables = await drive('manager', file);
  result.ratio = await drive('calculator-toggle',{'calc-field':'CrimeRatio','calc-expression':'Crm_prs / Litercy'});
  await verify('preview', ['75'], pick('75'));
  await verify('scatter', null, 'SCATTER');
  await capture('calculator');
  result.fields=await drive('apply');
  await verify('computed',null);
  await drive('join-toggle',{'join-source':'geoda','join-predicate':'intersects',
    'join-aggregate':'avg','join-column':'Litercy','join-field':'LocalMean'});
  await capture('setup');
  result.avg = await drive('preview');
  await verify('join', ['01'], pick('01'));
  await capture('join');
  await verify('map', ['75'], 'MAP');
  result.joinFields=await drive('apply');
  await verify('joined',['75']);
  await sql('open');
  const rows = await sql('query','SELECT __geoda_id, Litercy, Crm_prs, CrimeRatio, LocalMean FROM geoda ORDER BY 1');
  result.derived = rows.rows;
  result.geometry = await drive('sql-layer',{'layer-name':'Literacy summary'});
  await capture('layer');
  result.layerFields = await drive('apply');
  await verify('inherited',['75']);
  await verify('histogram',null,'BIN');
  await drive('join-toggle',{'join-source':'layer_1','join-predicate':'intersects',
    'join-aggregate':'count','join-field':'Matches'});
  result.count = await drive('preview');
  await verify('secondLayer',['02'],pick('02'));
  result.linkFields = await drive('apply');
  await verify('savedLayer',['02']);
  return result;
}
module.exports={dataManagerAction,exerciseDataManager};
