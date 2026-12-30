async function datePage(){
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
  await click('#calculator-toggle');
  await wait(()=>q('#tools-ready[data-ready=true]'));
  await click('#calc-date');
  const format=q('#calc-date-format');
  if(format.value!=='auto')throw Error('Automatic date format');
  const label=format.selectedOptions[0].textContent;
  await set('date-part','Month');
  await set('date-constant','04/03/2024');
  await set('field','Month490');
  const automatic=(await preview())[0][1];
  await set('date-format','%m/%d/%Y');
  const explicit=(await preview())[0][1];
  await set('date-format','auto');
  await set('date-column','Date');
  await set('date-part','Hour');
  const first=(await preview())[0][1];
  const midnight=q('[data-part96="0"]')?.dataset.n;
  if(automatic!==3||explicit!==4||midnight!=='75')throw Error([automatic,explicit,midnight]);
  return {automatic,explicit,midnight,first,label};
}
async function datePrefs({call,menu,menuItems,toolbar,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Carjackings');
  if(menuItems)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await menu('File','preferences');
  const label=await drive('study',async()=>{
    const q=s=>document.querySelector(s),tick=()=>new Promise(requestAnimationFrame);
    q('#pref-tab-Data').click();await tick();
    const el=q('#pref-date-formats'),initial=el.value;
    const set=async v=>{
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(el,v);
      el.dispatchEvent(new Event('input',{bubbles:true}));await tick();
      q('#pref-apply').click();await tick();
    };
    if(initial.split(',').length!==11)throw Error('Defaults '+initial);
    for(const bad of ['','%Y-%m-%d, %z','%H:%M,%H:%M']){
      await set(bad);
      if(!q('.pref128 [role=alert]'))throw Error('Accepted '+bad);
    }
    await set('%d/%m/%Y, %m/%d/%Y, %m/%d/%Y %I:%M:%S %p');
    if(!q('.pref128 [role=status]'))throw Error('Date formats not applied');
    q('#pref-defaults').click();await tick();
    if(el.value!==initial)throw Error('Default draft');
    const label=el.labels[0].innerText;
    q('.pref128 footer button:nth-child(2)').click();
    return label;
  },'datePrefs490');
  await call('geoda_table_show',{epoch});
  const ui=await drive('table',datePage,'datePrefs490');
  if(ui.label!==(menuItems?'自动识别 · 偏好设置':'Automatic · Preferences'))throw Error(ui.label);
  if(capture)await capture('table');
  const calc=args=>call('geoda_calculator',{epoch,op:'date',part:'Month',limit:1,...args});
  const patterns=['%m/%d/%Y','%d/%m/%Y'],constant='04/03/2024';
  const tool=(await calc({constant,patterns})).rows[0].value;
  const leap=(await calc({constant:'29/02/2024',patterns})).rows[0].value;
  const times=await calc({x:'Date',part:'Hour',patterns:[...patterns,'%m/%d/%Y %I:%M:%S %p']});
  if(tool!==4||leap!==2||times.total!==1412||times.missing||times.rows[0].value!==ui.first)throw Error('Date extraction');
  for(const bad of [{patterns:[]},{patterns,pattern:patterns[0]},{constant:'29/02/2023',patterns}]){
    let rejected=false;try{await calc({constant,...bad})}catch{rejected=true}
    if(!rejected)throw Error('Invalid date or pattern accepted');
  }
  return {label,ui,tool,leap,total:times.total,missing:times.missing};
}
module.exports={datePrefs};
