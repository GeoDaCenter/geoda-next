// Run unchanged in the real Electron Table and in the browser workspace.
async function spatialOperationAction(op, settings = {}) {
  const q = s => document.querySelector(s);
  const sleep = () => new Promise(r => setTimeout(r, 20));
  const wait = async (condition, name) => {
    for (let i=0; i<900; i++) {
      if (condition()) return;
      const issue = q('.tool-workspace [role=alert],.alert');
      if (issue) throw Error(op+' '+issue.textContent);
      await sleep();
    }
    throw Error(op+' waiting for '+name+' '+q('#tools-ready')?.innerText);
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
  const body = () => q('tbody');
  const prior = body()?.dataset.epoch;
  const current = () => q('#sql-toggle') && body()?.dataset.epoch && body().closest('table').ariaBusy==='false';
  const selected = () => Array.from(body().querySelectorAll('[aria-selected=true]'), r=>r.dataset.key).sort();
  const state = () => ({name:q('.grid-heading h1').textContent, rows:body().rows.length, selected:selected()});
  if (op==='close') {
    await click('#tools-close');
    await wait(current,'original table');
    return state();
  }
  if (op==='pick') {
    const selector='tbody[data-preview] tr[data-key="'+settings+'"]';
    await click(selector);
    await wait(()=>q(selector).ariaSelected==='true' && selected().length===1, 'linked row');
    return selected();
  }
  if (op==='setup') {
    await click('#spatial-toggle');
    await wait(ready,'spatial setup');
    for (const [id,value] of Object.entries(settings)) await set('#'+id,value);
    return;
  }
  if (op==='read') {
    await wait(current,'active table');
    return state();
  }
  if (op==='apply' || ['activate','rename','remove'].includes(op)) {
    if (op==='apply') await click('#tools-apply');
    else {
      await click('#data-toggle');
      await wait(ready,'project layers');
      await set('#data-table',settings.table || 'geoda');
      if (op==='rename') await set('#project-name',settings.name);
      if (op==='remove') {
        await click('#project-remove');
        await click('#project-remove'); // Cancel once; nothing was removed.
        if (q('#data-confirm') || q('#data-table').options.length!==2) throw Error('remove cancellation');
      }
      await click('#project-'+op);
      if (op==='remove') await click('#data-confirm');
    }
    await wait(()=>current() && body().dataset.epoch!==prior,'updated table');
    return state();
  }
  if (!q('#tools-ready')) await click('#spatial-toggle');
  await wait(ready,'catalog');
  await click('#spatial-'+op);
  for (const [id,value] of Object.entries(settings)) await set('#'+id,value);
  if (q('#tools-apply:enabled')) throw Error('previous preview can be committed after a parameter change');
  await click('#tools-preview');
  await wait(()=>ready() && q('#tools-apply:enabled') && q('tbody[data-preview]'), 'preview');
  return Array.from(body().rows, r=>[r.dataset.key,r.cells[1].textContent,
    Number(r.dataset.members),r.cells[3] ? Number(r.cells[3].textContent) : null]);
}

async function exerciseSpatialOperations({drive, verify, capture, features}) {
  const report = {};
  const pick = key => () => drive('pick',key);
  const expect = (x,reason) => { if (!x) throw Error(reason+' '+JSON.stringify(x)); };
  report.buffer = await drive('buffer',{'spatial-distance':'0.05'});
  await verify('buffer',['75'],pick('75'));
  await verify('scatter',null,'SCATTER');
  await capture('buffer');
  report.clip = await drive('clip',{'spatial-source':'geoda'});
  await verify('clip',['01'],pick('01'));
  await verify('map',['75'],'MAP');
  report.intersect = await drive('intersect');
  report.union = await drive('union');
  for (const method of ['intersect','union']) {
    const rows=report[method];
    expect(rows.length>=85 && rows.some(r=>r[2]===1),method);
  }
  report.aggregate = await drive('aggregate',{
    'join-predicate':'intersects','join-aggregate':'avg','join-column':'Litercy',
    'spatial-name':'Local literacy'
  });
  expect(report.aggregate.find(r=>r[0]==='01')?.[3]===43.2,'mean of five');
  await verify('aggregate',['01'],pick('01'));
  await capture('aggregate');
  report.added = await drive('apply');
  expect(report.added.rows===85 && report.added.selected.join()==='01','applied aggregate');
  report.removed = await drive('remove');
  await verify('removed',['01']);
  const params={'spatial-group':'Region','join-aggregate':'avg','join-column':'Litercy','spatial-name':'Regions'};
  await drive('setup',params);
  await capture('setup');
  report.dissolve = await drive('dissolve');
  const region = features.map(f=>f.properties).filter(p=>p.Region==='E').map(p=>p.CODE_DE).sort();
  expect(report.dissolve.length===5 && report.dissolve.every(r=>r[2]===17),'five regions');
  await drive('pick','E');
  await capture('dissolve');
  await drive('close');
  await verify('dissolve',region);
  await drive('dissolve',params);
  report.regions = await drive('apply');
  expect(report.regions.rows===5 && report.regions.selected.length===1,'inherited grouped selection');
  report.renamed = await drive('rename',{name:'Literacy regions'});
  expect(report.renamed.name==='Literacy regions' &&
    report.renamed.selected.join()===report.regions.selected.join(),'rename selection');
  report.source = await drive('activate',{table:'layer_1'});
  await verify('original',region);
  await verify('paris',['75'],'MAP');
  return report;
}

module.exports={spatialOperationAction,exerciseSpatialOperations};
