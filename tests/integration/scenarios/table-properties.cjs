// Fig. 2.19. Source time is local, never use the browser's Date parser.
async function fieldEditor(step){
  const q=s=>document.querySelector(s);
  const wait=async f=>{
    for(let i=0;i<400;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f)+' '+(q('#variable-dialog')?.innerText?.slice(-420)||q('[role=alert]')?.textContent));
  };
  const click=async s=>{await wait(()=>q(s)&&!q(s).disabled);q(s).click();await new Promise(requestAnimationFrame)};
  const set=async(id,v)=>{
    const el=q('#variable-'+id);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);
    el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
    await new Promise(requestAnimationFrame);
  };
  if(step==='apply'){
    await click('#variable-apply');
    await wait(()=>!q('#variable-dialog')&&q('[data-edit-type=Date]'));
    return;
  }
  await wait(()=>q('[data-column=Date]'));
  q('[data-column=Date]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:80,clientY:70}));
  await click('#selection-menu-properties');
  await wait(()=>q('[data-property-row=Date] #variable-type'));
  if(q('.variable-head').children.length!==8||!q('#variable-digits:disabled')||
    !['date','time','datetime'].every(k=>q('#variable-type option[value='+k+']')))throw Error('Missing types');
  await click('[data-property-row=Longitude] [data-edit=digits]');
  await set('digits','4');await set('style','dot');
  if(q('#variable-example').textContent!=='-87,6482')throw Error('Precision');
  await click('#variable-cancel');
  await click('[data-edit-type=Date]');
  await wait(()=>q('.variable-current #variable-type'));
  await set('type','time');
  await set('pattern','%H:%M:%S');
  await wait(()=>q('.variable-preview[data-invalid="1412"]'));
  if(!q('#variable-apply:disabled'))throw Error('Invalid time accepted');
  await set('pattern','%m/%d/%Y %I:%M:%S %p');
  await wait(()=>q('.variable-preview[data-invalid="0"]'));
  if(!q('.conversion-list').innerText.includes('23:45:00'))throw Error('Clock');
  const rect=s=>q(s).getBoundingClientRect();
  if(rect('#variable-type').top<rect('.variable-head').bottom-1||rect('#variable-type').right>rect('.variable-list').right)throw Error('Hidden controls');
  return {title:q('#variable-title').textContent,types:Array.from(q('#variable-type').options,o=>o.label)};
}

async function tableProperties({call,menu,toolbar,drive,capture,save,reopen}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Carjackings');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const wait=async(f,l)=>{
    for(let i=0;i<500;i++){if(await f())return;await new Promise(r=>setTimeout(r,30))}
    throw Error(l||String(f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const props=(field,opts)=>call('geoda_table_properties',{epoch,field,...opts});
  const read=async()=> (await call('geoda_table_read',{epoch,fields:['Date','Longitude'],limit:4})).rows;
  const original=await read(),key=original[0].key;
  const convert=(target,action='preview',pattern='%m/%d/%Y %I:%M:%S %p')=>call('geoda_table_type',{epoch,field:'Date',target,action,pattern});
  const full=await convert('datetime');
  if(full.valid!==1412||full.examples[0].after!=='2020-12-11 23:45:00')throw Error('Stamp');
  epoch=(await convert('date','apply')).epoch;
  if((await read())[0].values[0]!=='2020-12-11'||(await props('Date')).format.kind!=='date')throw Error('Date');
  await call('geoda_table_history',{epoch,action:'undo'});
  epoch=(await state()).epoch;
  await call('geoda_table_show',{epoch});
  const ui=await drive('table',fieldEditor,'open');
  if(ui.title!==(menu?'编辑变量属性':'Edit Variable Properties'))throw Error(JSON.stringify(ui));
  if(capture)await capture('table');
  if((await props('Longitude')).format.digits!=null)throw Error('Cancel');
  await drive('table',fieldEditor,'apply');
  epoch=(await state()).epoch;
  const check=async()=>{
    const originalTime=(await read())[0].values[0];
    if(originalTime!=='23:45:00'||(await props('Date')).format.kind!=='time')throw Error('Time '+originalTime);
  };
  await check();
  let rejected=false;
  try{await call('geoda_table_cell',{epoch,field:'Date',key,input:'25:00:00'})}catch{rejected=true}
  if(!rejected)throw Error('Invalid hour');
  await call('geoda_table_cell',{epoch,field:'Date',key,input:'00:02:03'});
  epoch=(await state()).epoch;
  const formatted=await props('Longitude',{digits:4,style:'dot'});
  epoch=formatted.epoch;
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));

  epoch=(await state()).epoch;
  const after=await read();
  const {format}=await props('Longitude');
  if(format.digits!==4||format.style!=='dot'||(await props('Date')).format.kind!=='time'||after[0].values[0]!=='00:02:03'||
     after.some((r,i)=>r.key!==original[i].key||r.values[1]!==original[i].values[1]))throw Error('Restore');
  const hour=await call('geoda_calculator',{epoch,op:'date',x:'Date',part:'Hour',pattern:'%H:%M:%S',limit:4});
  if(hour.rows[0].value!==0||hour.rows[1].value!==20)throw Error('Calendar components');
  return {ui,converted:full.valid,format,clock:after[0].values[0]};
}
module.exports={tableProperties};
