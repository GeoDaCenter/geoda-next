async function drive65(step,ext){
  const q=s=>document.querySelector(s), tick=()=>new Promise(r=>setTimeout(r,25));
  const body=()=>q('tbody[data-epoch]');
  const field=name=>q('button[data-column="'+name+'"]')?.closest('th').dataset.fieldIndex;
  const cell=name=>body()?.rows[0]?.querySelector('td[data-cell-index="'+field(name)+'"]');
  async function wait(test){
    for(let i=0;i<750;i++){if(test())return;await tick();}
    throw Error(step+' '+ext+' '+test+' '+q('[role=alert]')?.innerText+' '+document.body.innerText.slice(0,215));
  }
  function check(ok,msg){if(!ok)throw Error(step+' '+ext+' '+msg);}
  async function click(s){
    await wait(()=>q(s)&&!q(s).disabled);
    q(s).scrollIntoView({block:'nearest'});q(s).click();await tick();
  }
  async function set(s,value){
    await wait(()=>q(s)?.matches(':enabled'));
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await tick();check(q(s)?.value===value,'not accepted '+s+' '+value);
  }
  if(step==='before'){
    await wait(()=>body()?.dataset.epoch&&body().closest('table').ariaBusy==='false');
    return body().dataset.epoch;
  }
  if(step==='open'){
    await click('#OPEN');await click('[data-source=File]');
    const name='Chicago65.'+ext;
    if(window.geo?.drop&&ext!=='xls'){
      await click('#connect-file');
      await wait(()=>q('#csv-import')||q('#sheet65-select'));
      return;
    }
    const transfer=new DataTransfer();
    const bytes=ext==='xls'?'unsupported':await (await fetch('/'+name)).arrayBuffer();
    transfer.items.add(new File([bytes],name));
    q('#connect-source').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:transfer}));
    if(ext==='xls'){
      await wait(()=>q('#connect-source [role=alert]')?.innerText.includes('Legacy Excel'));
      const error=q('#connect-source [role=alert]').innerText;
      await click('#connect-source button[aria-label=Close]');
      return error;
    }
    await wait(()=>q('#csv-import')||q('#sheet65-select'));
    return;
  }
  if(step==='sheet'){
    const list=Array.from(q('#sheet65-select').options,o=>o.value);
    if(ext==='xlsx'){
      await click('#sheet65-preview');
      await wait(()=>q('#sheet65-back'));
      await click('#sheet65-back');
      await set('#sheet65-select','Carjackings');
    }
    const info=q('#sheet65-info').dataset;
    return {list,rows:+info.rows,columns:+info.columns};
  }
  if(step==='types'){
    if(ext!=='csv')await click('#sheet65-preview');
    await wait(()=>q('#csv-import'));
    const source=ext==='xlsx';
    const id=source?'ID':'area_num_1';
    const type=field=>'[data-csv-type="'+field+'"]';
    const table=q('#csv-table').getAttribute('aria-pressed')==='true';
    if(source){
      check(q('#csv-id').value===id&&q('#csv-x').value==='Longitude'&&q('#csv-y').value==='Latitude'&&!table,'point axes');
      await set(type('Date'),'date');
      check(q('#csv-import').disabled&&q('.csv-sheet [role=alert]').innerText.includes('Date'),'invalid date');
      await set(type('Date'),'usdatetime');
    }else{
      check(table,'geometry not disabled');
      await set('#csv-id',id);
      await set(type('community'),'integer');
      check(q('#csv-import').disabled&&q('.csv-sheet [role=alert]').innerText.includes('community'),'invalid integer');
      await set(type('community'),'string');
      await set(type('districtno'),'string');
      await set(type('TOT_POP'),'integer');
    }
    check(q(type(id)).disabled&&q(type(id)).value==='string','ID must remain text');
    check(!q('#csv-import').disabled,'valid preview');
    return {table,id,fields:Array.from(document.querySelectorAll('[data-csv-type]'),c=>[c.dataset.csvType,c.value])};
  }
  if(step==='commit')return click('#csv-import');
  if(step==='points'||step==='table'){
    const source=step==='points', key=source?'12243012':'35';
    await wait(()=>body()?.dataset.epoch&&body().dataset.epoch!==ext&&body().rows[0]?.dataset.key===key&&
      body().closest('table').ariaBusy==='false');
    const props=source?['Date']:['districtno','TOT_POP'];
    const result={};
    for(const name of props){
      const td=cell(name);
      td.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:60,clientY:60}));
      await click('#selection-menu-properties');
      await wait(()=>q('#variable-type'));
      result[name]={type:q('#variable-type').value,value:td.title};
      await click('#variable-cancel');
    }
    await click('tbody[data-epoch] tr th');
    await wait(()=>body().rows[0].ariaSelected==='true');
    return result;
  }
  throw Error(step);
}

async function visit65(h){
  await h.load('ItalyBanks',261);
  const report={passed:true,legacy:await h.toolbar(drive65,'open','xls')};
  for(const ext of ['csv','dbf','ods','xlsx']){
    const before=await h.table(drive65,'before');
    await h.openLocal(ext,()=>h.toolbar(drive65,'open',ext));
    const result=report[ext]={};
    if(ext!=='csv')result.sheet=await h.toolbar(drive65,'sheet',ext);
    if(ext==='xlsx')await h.capture('worksheet','toolbar');
    result.preview=await h.toolbar(drive65,'types',ext);
    if(['csv','xlsx'].includes(ext))await h.capture('type'+ext,'toolbar');
    await h.toolbar(drive65,'commit',ext);
    result.properties=await h.table(drive65,ext==='xlsx'?'points':'table',before);
    result.selected=await h.selected(1);
  }
  await h.capture('typed');
  return report;
}
module.exports={visit65};
