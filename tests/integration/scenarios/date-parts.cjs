async function calculatorPage(step){
  const q=s=>document.querySelector(s);
  const wait=async f=>{
    for(let i=0;i<500;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f)+' '+(q('.tool-error')?.textContent||q('#tools-ready')?.innerText?.slice(0,320)));
  };
  const click=async s=>{await wait(()=>q(s)?.matches(':enabled'));q(s).click();await new Promise(requestAnimationFrame)};
  const set=async(id,value)=>{
    const s='#calc-'+id;
    await wait(()=>q(s)?.matches(':enabled'));
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await new Promise(requestAnimationFrame);
    if(q(s)?.value!==value||q('#tools-apply:enabled'))throw Error('Stale '+s+' '+value);
  };
  const preview=async()=>{
    await click('#tools-preview');
    await wait(()=>q('#tools-apply:enabled')&&q('[data-preview]')?.rows.length);
    return Array.from(q('[data-preview]').rows,r=>[r.dataset.key,Number(r.cells[1].textContent)]);
  };
  if(step==='apply'){
    const epoch=q('[data-preview]').dataset.epoch;
    await click('#tools-apply');
    await wait(()=>q('tbody[data-epoch]')&&q('tbody[data-epoch]').dataset.epoch!==epoch&&q('#calculator-toggle'));
    return true;
  }
  await click('#calculator-toggle');
  await wait(()=>q('#tools-ready[data-ready=true]'));

  await click('#calc-date');
  const operator=q('#calc-date-part');
  if(operator.options.length!==6||operator.value!=='Year'||q('#calc-date-column').value||q('#tools-preview:enabled'))throw Error('Defaults');
  const label=operator.selectedOptions[0].textContent;
  await set('date-part','Hour');
  await set('date-format','%Y%m%d%H%M%S');
  await set('date-constant','20201211162345');
  const constants=await preview();
  if(constants.some(r=>r[1]!==16)||q('[data-part96="16"]')?.dataset.n!=='1412')throw Error('Packed clock');
  await set('date-column','Date');
  await click('#tools-preview');
  await wait(()=>q('[data-missing="1412"]'));
  if(q('#tools-apply:enabled'))throw Error('All missing');
  await set('date-format','%m/%d/%Y %I:%M:%S %p');
  await set('field','Hour221');
  const first=(await preview())[0];
  if(q('[data-part96="0"]')?.dataset.n!=='75'||q('[data-part96="12"]')?.dataset.n!=='44')throw Error('Clock groups');
  const box=s=>q('[data-part96="0"] '+s).getBoundingClientRect();
  if(box('b').left-box('span').right<5)throw Error('Time and count overlap');
  await click('[data-part96="0"]');
  await wait(()=>q('[data-part96="0"]')?.dataset.selected==='75');
  return {first,label};
}
async function dateParts({call,menu,toolbar,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Carjackings');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await call('geoda_table_show',{epoch});
  const {first,label}=await drive('table',calculatorPage,'date221');
  if(label!==(menu?'提取年份':'Get Year'))throw Error(label);
  if(capture)await capture('table');
  const calendar=require('../../reference/calculator-statistics.json').calendar;
  const calc=opts=>call('geoda_calculator',{epoch,op:'date',x:'Date',part:'Month',pattern:'%m/%d/%Y %I:%M:%S %p',...opts});
  for(const opts of [{part:'Week'},{constant:'20241122'},{pattern:'%s'},{field:'Fail',pattern:'%Y%m%d'}]){
    let rejected=false;try{await calc(opts)}catch{rejected=true}
    if(!rejected)throw Error('Date validation');
  }
  const check=await call('geoda_calculator',{epoch,op:'date',pattern:'%d.%m.%Y',constant:'29.02.2024',part:'Day',limit:1});
  if(check.rows[0].value!==29)throw Error('Leap day');
  const midnight=[],keys=[];
  for(let offset=0;offset<1412;offset+=100){
    for(const [part,expected] of Object.entries(calendar)){
      const page=await calc({part,offset});
      if(page.missing||page.total!==1412||page.rows.length!==Math.min(100,1412-offset))throw Error(part);
      for(const [i,{key,value}] of page.rows.entries()){
        const slot=i+offset;
        keys[slot]??=key;
        if(keys[slot]!==key||expected[slot]!==value)throw Error(part+' '+key+' '+value+' '+expected[slot]);
        if(part==='Hour'&&!value)midnight.push(key);
      }
    }
  }
  const state=()=>call('geoda_workspace_state',{});
  const {selectedKeys:selected}=await state();
  if(!selected||selected.length!==75||selected.some(k=>!midnight.includes(k)))throw Error('Midnight selection');
  await drive('table',calculatorPage,'apply');
  const next=await calc({epoch:(await state()).epoch,field:'Month221'});
  for(let offset=0;offset<1412;offset+=200){
    const {rows}=await call('geoda_table_read',{epoch:next.epoch,fields:['Hour221','Month221'],offset,limit:200});
    if(rows.some(({key,values:[h,m]},i)=>keys[offset+i]!==key||calendar.Hour[offset+i]!==h||calendar.Month[offset+i]!==m))throw Error('Stored calendar');
  }
  return {label,first,midnight:midnight.length,november:calendar.Month.filter(m=>m===11).length,comparisons:keys.length*6};
}
module.exports={dateParts};
