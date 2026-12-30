async function timeGroups({menu,toolbar,call,drive,capture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('timeGroups: '+(label||f));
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
    const groups=['p_P614NS','p_PJOB','p_PHA','p_CAR'];
    const xml='<project><layers><layer><variable_order><time_ids><id>2000</id><id>2010</id><id>2020</id></time_ids>'+
      groups.map(n=>'<group><name>'+n+'</name>'+['00','10','20'].map(k=>'<var>'+n+k+'</var>').join('')+'</group>').join('')+
      '</variable_order></layer></layers></project>';
    const load=v=>{
      const files=new DataTransfer();files.items.add(new File([v],'time.gda',{type:'text/xml'}));
      const input=q('#time-source');input.files=files.files;input.dispatchEvent(new Event('change',{bubbles:true}));
    };
    load(xml.replace('p_CAR10','unknownField'));
    await wait(()=>q('[role=alert]')?.textContent.includes('unknownField'));
    if(q('#time-apply')||q('select[size="7"]').options.length)throw Error('Partial import');
    load(xml);await wait(()=>q('#time-apply:enabled'));
    q('#time-apply').click();
    await wait(()=>q('select[size="7"]').options.length===4&&q('#time-menu:enabled'));
    const context=i=>q('[data-time-row="'+i+'"]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    context(1);await wait(()=>q('#time-remove:enabled'));
    q('#time-remove').click();await wait(()=>q('#time-apply:enabled'));q('#time-apply').click();
    await wait(()=>!q('[data-time-row="2"]')&&q('#time-menu:enabled'));
    context(0);await wait(()=>q('#time-remove:disabled'));
    q('#time-add').click();await wait(()=>q('#time-apply:disabled'));
    const label=q('#time-new-label');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(label,'2010');
    label.dispatchEvent(new Event('input',{bubbles:true}));
    for(const [i,name] of groups.entries()){
      const sel=q('[data-add-field="'+i+'"]');sel.value=name+'10';sel.dispatchEvent(new Event('change',{bubbles:true}));
    }
    await wait(()=>q('#time-apply:enabled'));q('#time-apply').click();
    await wait(()=>q('[data-time-row="2"] input')?.value==='2010'&&q('#time-menu:enabled'));
    q('[data-space32] summary').click();
    q('#space32-read').click();await wait(()=>q('[data-space32-id="1"]'));
    const luminance=rgb=>rgb.match(/\d+/g).slice(0,3).reduce((s,c,i)=>{
      const v=c/255;return s+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
    },0);
    const fg=luminance(getComputedStyle(q('[data-space32] pre')).color);
    const bg=luminance(getComputedStyle(q('[data-space32]')).backgroundColor);
    if((Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)<4.5)throw Error('Unreadable time preview');
  },'timeGroups201');
  const t=(await state()).time;
  if(t.labels.join()!=='2000,2020,2010'||t.groups.some(g=>g.fields.join()!==['00','20','10'].map(k=>g.name+k).join()))throw Error('Periods');
  if(capture)await capture('editor','[data-study=timeEditor] #time-load');
  const edit=opts=>call('geoda_time_period',{epoch,...opts});
  for(const bad of [{operation:'add',label:'extra',fields:['ID']},{operation:'remove',index:3},{operation:'rename',labels:['A','A','B']}]){
    let rejected=false;
    try{await edit(bad)}catch{rejected=true}
    if(!rejected)throw Error('Bad period '+bad.operation);
  }
  await call('geoda_time_seek',{epoch,index:2});
  const {time:after}=await edit({operation:'remove',index:1});
  if(after.index!==1||after.labels[1]!=='2010')throw Error('Current period shifted');
  const {time:restored}=await edit({operation:'add',label:'2020',fields:t.groups.map(g=>g.name+'20')});
  if(restored.labels.join()!=='2000,2010,2020'||restored.groups.length!==4)throw Error('Rebuild');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));

  await wait(async()=>(await state()).time?.groups?.length===4,'time restored');
  const s=await state();
  if(JSON.stringify(s.time)!==JSON.stringify(restored))throw Error('Time definition changed');
  const {time:last}=await call('geoda_time_period',{epoch:s.epoch,operation:'ungroup',name:'p_CAR'});
  if(last.groups.length!==3)throw Error('Ungroup');
  return {periods:restored.labels,groups:restored.groups.length,current:restored.index,rows:s.rowCount};
}
module.exports={timeGroups};
