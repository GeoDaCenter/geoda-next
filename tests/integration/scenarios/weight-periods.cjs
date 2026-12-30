async function weightPeriods({call,toolbar,menu,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  for(const name of ['p_PHA','p_PJOB']){
    const fields=['',name+'00',name+'10',name+'20'];
    await call('geoda_time_group',{epoch,name,fields,labels:['1990','2000','2010','2020']});
  }
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Tools','weights22');
  }else{
    await toolbar(()=>document.querySelector('[data-menu=Tools]').click());
    await toolbar(()=>document.querySelector('[data-command=weights22]').click());
  }
  const ui=await drive('study',async()=>{
    const q=s=>document.querySelector('.wm22 '+s);
    const wait=async f=>{
      for(let i=0;i<550;i++){
        if(q('[role=alert]'))throw Error(q('[role=alert]').innerText);
        if(f())return;
        await new Promise(r=>setTimeout(r,25));
      }
      throw Error(String(f)+' '+document.querySelector('.wm22')?.innerText.slice(0,530));
    };
    const click=async s=>{await wait(()=>q(s)?.matches(':enabled'));q(s).click();await new Promise(requestAnimationFrame)};
    const set=async(s,v)=>{
      const el=q(s);
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);
      el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
      await new Promise(requestAnimationFrame);
      if(q(s)?.value!==v)throw Error('Invalid '+s+' '+v);
    };
    await click('#weights22-new');
    if(!q('#weights22-distance:disabled'))throw Error('Missing ID');
    await set('#weights22-id','ID');
    await click('#weights22-distance');
    const setSource=v=>set('#distance22-source',v);
    await setSource('variables');
    const option=f=>'#distance22-variables [value="'+f+'"]';
    await click('#distance22-variables [data-clear-variables]');
    if(!q('#weights22-preview:disabled')||!q('#weights22-create:disabled'))throw Error('Empty');
    if(q(option('p_PHA10')).getAttribute('aria-label')!=='p_PHA (2010)')throw Error('Period name');
    await click(option('p_PHA10'));await click(option('p_PHA20'));await click(option('p_PHA10'));
    if(q(option('p_PHA10')).checked||!q(option('p_PHA20')).checked)throw Error('Toggle');
    await setSource('xy');
    const axis=s=>'[aria-label="Distance '+s+'"]',year=s=>'[data-coordinate-period='+s+']';
    await set(axis('X'),'p_PHA00');await set(axis('Y'),'p_PJOB00');
    if(!q(year('X')).options[0].disabled||q(year('Y')).value!=='1')throw Error('Placeholder');
    const threshold=async()=>{
      await wait(()=>q('[data-threshold]'));
      return Number(q('[data-threshold]').dataset.threshold);
    };
    const first=await threshold();
    await set(year('X'),'2');await set(year('Y'),'3');
    if(q(axis('X')).value!=='p_PHA10'||q(axis('Y')).value!=='p_PJOB20')throw Error('Physical fields');
    const crossed=await threshold();
    await set('#weights22-name','Years439');
    return {first,crossed};
  },'weightPeriods439');
  if(capture)await capture('years','.wm22');
  const weights=args=>call('geoda_weights',{epoch,...args});
  const fields=['p_PHA10','p_PJOB20'],labels=['p_PHA (2010)','p_PJOB (2020)'];
  const p=await weights({action:'preview',kind:'band',fields,idField:'ID'});
  if(p.entry.inputLabels.join()!==labels.join()||p.matches!==570)throw Error(JSON.stringify(p.entry));
  const source=await drive('study',async()=>{
    const q=s=>document.querySelector('.wm22 '+s);
    q('#weights22-create').click();
    for(let i=0;i<500;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').innerText);
      const source=q('[data-property="Distance source"]');
      if(source&&q('#weights22-active').value==='Years439')return source.innerText;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error('Create '+q('.wm-summary')?.innerText);
  },'weightPeriods439');
  const actual=await weights({action:'inspect',name:'Years439'});
  if(source!==labels.join(' · ')||actual.entry.inputLabels.join()!==labels.join()||
    actual.entry.params.fields.join()!==fields.join()||JSON.stringify(p.rows)!==JSON.stringify(actual.rows))
    throw Error(JSON.stringify({source,entry:actual.entry}));
  if(Math.abs(ui.first-10.611216)>1e-6||Math.abs(ui.crossed-10.751063)>1e-6)throw Error(JSON.stringify(ui));
  return {ui,source,links:actual.entry.summary.links};
}
module.exports={weightPeriods};
