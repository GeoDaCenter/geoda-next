// The same actions execute in Electron's Table renderer and in the Web panel.
// Keep the full source table in the DOM to let the existing pixel witnesses
// verify map, scatterplot and histogram on the identical Selection revision.
async function selectionAction(op, arg) {
  const q = selector => document.querySelector(selector);
  const wait = async (fn, name) => {
    for (let i=0; i<900; ++i) {
      const error = q('#selection-tool [role=alert], .alert');
      if (error) throw Error(op+' '+error.textContent);
      if (fn()) return;
      await new Promise(resolve=>setTimeout(resolve,20));
    }
    throw Error(op+' waiting for '+name+' '+q('#selection-tool')?.innerText);
  };
  const sleep = () => new Promise(resolve=>setTimeout(resolve,20));
  const ready = () => q('#selection-tool')?.dataset.ready==='true' &&
    q('#selection-tool form').getBoundingClientRect().height>90;
  async function click(id) {
    await wait(()=>q(id) && !q(id).disabled,id);
    q(id).click();
    await sleep();
  }
  async function set(id, value) {
    const el=q(id);
    if (!el) throw Error('Missing '+id);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await sleep();
    await wait(ready,'variable bounds');
    if (q(id).value!==value) throw Error(id+' did not accept '+value);
  }
  if (op==='context') {
    const table=q('section[aria-label="Attribute table"]');
    const r=table.getBoundingClientRect();
    table.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true,
      clientX:r.right-8,clientY:r.bottom-8}));
    await wait(()=>q('#selection-menu-tool'),'context menu');
    const box=q('.selection-menu').getBoundingClientRect();
    if (box.left<0 || box.top<0 || box.right>innerWidth+1 || box.bottom>innerHeight+1)
      throw Error('Off-screen Table menu.');
    await click('#selection-menu-tool');
    return wait(ready,'Selection Tool');
  }
  if (op==='button') {
    if(q('.table-host')?.hidden){
      await click('[data-tool=TABLE]');
      await wait(()=>!q('.table-host').hidden,'visible table');
    }
    await click('#selection-toggle');
    return wait(ready,'Selection Tool');
  }
  await wait(ready,'selection controls');
  if (op==='range') {
    await click('#selection-'+arg.mode);
    await set('#selection-variable',arg.column);
    await set('#selection-min',arg.min);
    await set('#selection-max',arg.max);
    return click('#selection-range');
  }
  if (op==='missing') await set('#selection-variable',arg);
  if (['invert','clear','missing'].includes(op)) return click('#selection-'+op);
  if (op==='indicator') {
    await click('#selection-tab-indicator');
    await set('#selection-field',arg.field);
    await set('#selection-yes',arg.yes);
    await set('#selection-no',arg.no);
    return;
  }
  if (op==='subset') {
    await click('#selection-tab-subset');
    return set('#selection-layer',arg);
  }
  if (op==='save' || op==='apply') {
    const body=()=>q('tbody[data-epoch]');
    const before=body().dataset.epoch;
    await click('#selection-'+op);
    await wait(()=>body() && body().dataset.epoch!==before &&
      body().closest('table').ariaBusy==='false','committed table');
    const columns=Array.from(document.querySelectorAll('[data-column]'),el=>el.dataset.column);
    const index=columns.indexOf('SELECTED')+1;
    if (!index) throw Error('Missing SELECTED indicator.');
    return {name:q('.grid-heading h1').textContent,
      records:Array.from(body().rows,row=>[row.dataset.key,row.ariaSelected==='true',
        row.cells[index].classList.contains('missing') ? null : Number(row.cells[index].textContent)])};
  }
  throw Error('Unexpected operation '+op);
}

async function exerciseSelection({drive,verify,capture=async()=>{},features}) {
  const keys = fn => features.map(f=>f.properties).filter(fn).map(p=>p.CODE_DE).sort();
  const low = p=>p.Litercy>=12 && p.Litercy<=30;
  const sub = p=>low(p) && p.Crm_prs>=5883 && p.Crm_prs<=18000;
  const append = p=>sub(p) || p.dept===75;
  function range(label,fn,mode,column,min,max) {
    return verify(label,keys(fn),()=>drive('range',{mode,column,min:String(min),max:String(max)}));
  }
  await drive('context');
  await range('new',low,'new','Litercy',12,30);
  await range('sub',sub,'sub','Crm_prs',5883,18000);
  await range('append',append,'append','dept',75,75);
  await capture('selection');
  await verify('invert',keys(p=>!append(p)),()=>drive('invert'));
  await verify('clear',[],()=>drive('clear'));
  await range('fromEmpty',low,'sub','Litercy',12,30);
  await drive('indicator',{field:'SELECTED',yes:'1',no:''});
  await capture('indicator');
  const indicator=await drive('apply');
  const selected=keys(low);
  const check=(record,rows,all)=>{
    if (record.records.length!==rows || new Set(record.records.map(r=>r[0])).size!==rows)
      throw Error('Incomplete Selection Tool records');
    for (const [key,flag,value] of record.records) {
      const expected=selected.includes(key);
      if ((all && !expected) || expected!==flag || value!==(expected ? 1 : null))
        throw Error('Incorrect indicator '+key);
    }
  };
  check(indicator,features.length,false);
  await verify('indicator',selected);
  await drive('button');
  await verify('missing',keys(p=>!low(p)),()=>drive('missing','SELECTED'));
  await verify('restore',selected,()=>drive('invert'));
  await drive('subset','Low literacy');
  await capture('subset');
  const subset=await drive('save');
  check(subset,selected.length,true);
  if (subset.name!=='Low literacy') throw Error('Unexpected subset name');
  return {indicator,subset};
}
module.exports={selectionAction,exerciseSelection};
