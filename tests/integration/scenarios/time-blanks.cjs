async function timeBlanks({menu,toolbar,call,drive,capture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('timeBlanks: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const kind='timeEditor';
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Time',kind);
  }else{
    await toolbar(()=>document.querySelector('[data-menu=Time]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=timeEditor]')));
    await toolbar(()=>document.querySelector('[data-command=timeEditor]').click());
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=timeEditor] '+s);
    const wait=async f=>{
      for(let i=0;i<410;i++){if(f())return;await new Promise(r=>setTimeout(r,22))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    await wait(()=>q('#time-source'));
    const xml='<project><layers><layer><variable_order><time_ids><id>2000</id><id>2010</id><id>2020</id></time_ids>'+
      '<group><name>Cars</name><var>p_CAR00</var><placeholder/><var>p_CAR20</var></group>'+
      '</variable_order></layer></layers></project>';
    const files=new DataTransfer();files.items.add(new File([xml],'time.gda',{type:'text/xml'}));
    const input=q('#time-source');input.files=files.files;input.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('#time-apply:enabled'));q('#time-apply').click();
    await wait(()=>q('#time-menu:enabled')&&q('select[size="7"]').options.length);
    q('#time-menu').click();await wait(()=>q('#time-add'));q('#time-add').click();
    await wait(()=>q('#time-blanks'));
    const label=q('#time-new-label');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(label,'2030');
    label.dispatchEvent(new Event('input',{bubbles:true}));
    q('#time-blanks').click();await wait(()=>q('#time-apply:enabled'));q('#time-apply').click();
    await wait(()=>q('[data-time-row="3"] input')?.value==='2030'&&q('#time-menu:enabled'));
    const groups=q('select[size="7"]');groups.value='Cars';groups.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('#time-ungroup:enabled'));q('#time-ungroup').click();
    await wait(()=>q('#time-create:enabled')&&q('[data-included="4"]')&&q('[data-time-row="1"] [data-placeholder=true]'));
    if(!q('[data-time-row="3"] [data-placeholder=true]'))throw Error('Blank insertion');
    q('#time-create').click();await wait(()=>groups.options.length===1&&q('[data-included="0"]'));
  },'timeBlanks326');
  if(capture)await capture('placeholders','[data-study=timeEditor] #time-ungroup');
  const labels=['2000','2010','2020','2030'];
  const check=(t,index)=>{
    if(t.index!==index||t.labels.join()!==labels.join()||t.groups[0].fields.join()!=='p_CAR00,,p_CAR20,')throw Error(JSON.stringify(t));
  };
  check((await state()).time,0);
  const group={epoch,name:'Cars',labels,replace:true};
  let rejected=false;
  try{await call('geoda_time_group',{...group,fields:['','','','']})}catch{rejected=true}
  if(!rejected)throw Error('All missing group');
  await call('geoda_time_seek',{epoch,index:1});
  check((await state()).time,1);
  await call('geoda_table_show',{epoch});
  await drive('table',async()=>{
    for(let i=0;i<320;i++){
      const hdr=document.querySelector('button[data-column=p_CAR00]');
      if(hdr?.disabled&&hdr.textContent.includes('Cars (2010)')&&document.querySelector('td[data-placeholder=true]')){
        const cells=Array.from(document.querySelectorAll('td[data-placeholder=true]'));
        if(cells.some(c=>c.dataset.cellIndex!=null||c.title!=='Missing'||c.textContent!=='—'))throw Error('Placeholder exposed a source value');
        return true;
      }
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error('Missing table column');
  });
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));

  await wait(async()=>(await state()).time?.groups?.length===1,'group restored');
  const s=await state();check(s.time,1);
  const filled=await call('geoda_time_group',{...group,epoch:s.epoch,fields:['p_CAR00','p_CAR10','p_CAR20','']});
  const added=await call('geoda_time_period',{epoch:s.epoch,operation:'add',label:'2040',fields:['']});
  if(filled.time.groups[0].fields[1]!=='p_CAR10'||added.time.groups[0].fields[4]!=='')throw Error('Edit placeholders');
  return {time:s.time,filled:filled.time.groups[0],length:added.time.labels.length};
}
module.exports={timeBlanks};
