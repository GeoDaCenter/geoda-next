async function fractionalLimits({menu,call,toolbar,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const fields=['p_PJOB00','p_PJOB10','p_PJOB20'];
  await call('geoda_time_group',{epoch,name:'p_PJOB',fields,labels:['2000','2010','2020']});
  const result={};
  for(const kind of ['azp','maxp']){
    const year=kind==='azp'?2010:2020;
    const boundField=fields[year===2010?1:2];
    const args={epoch,kind,fields,boundField,boundPercent:5,seed:123456789,
      ...(kind==='azp'?{k:2}:{constructionAttempts:3})};
    const {view}=await call('geoda_view_open',args);
    const id=view.id;
    const v=await drive('study',async()=>{
      const q=s=>document.querySelector('.atool '+s);
      const wait=async f=>{
        for(let i=0;i<500;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
        throw Error(String(f)+' '+q('[role=alert]')?.textContent);
      };
      const set=(el,v)=>{
        Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);
        el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
      };
      await wait(()=>q('[data-parameters]')&&q('.region-audit'));
      if(!q('.region-audit').textContent.includes('p_PJOB (')||!q('article').textContent.includes('p_PJOB (2000)'))throw Error('Labels');
      if(q('[data-parameters]').getAttribute('aria-expanded')==='false')q('[data-parameters]').click();
      await wait(()=>q('[data-zone-manager]'));
      const setting=k=>q('[data-setting='+k+']');
      const sel=setting('boundField'),name=sel.value;
      const five=+setting('bound').value;
      const label=sel.selectedOptions[0].textContent;
      set(sel,'');
      await wait(()=>!q('[data-zone-percent]'));
      set(sel,name);
      await wait(()=>q('[data-zone-percent]'));
      const ten=+setting('bound').value;
      set(q('[data-zone-percent]'),'5');
      await wait(()=>+setting('bound').value===five);
      if(Math.abs(ten-five*2)>1e-9||!setting('minSize').disabled)throw Error('Percentage '+ten+' '+five);
      q('button[type=submit]').click();
      await wait(()=>q('.region-audit'));
      q('.region-audit summary').click();
      return {label,five,ten};
    },'fractionalLimits422');
    if(capture&&kind==='azp')await capture('audit','.region-audit');
    const current=(await call('geoda_workspace_state',{})).windows.find(w=>w.id===id);
    if(v.label!=='p_PJOB ('+year+')'||Math.abs(v.five-(kind==='azp'?1176.22:1335.15))>.005||
       Math.abs(current.summary.boundPercent-5)>1e-8||current.summary.boundLabel!==v.label||
       current.summary.lowerSums.join()!==view.summary.lowerSums.join()||
       Math.abs(current.summary.lowerSums.reduce((a,b)=>a+b,0)-v.five*20)>.00001)throw Error(JSON.stringify({kind,v,summary:current.summary}).slice(0,440));
    let rejected=false;
    try{await call('geoda_view_update',{epoch,id,boundPercent:10,bound:1})}catch{rejected=true}
    if(!rejected)throw Error('Ambiguous limit');
    result[kind]={...v,counts:view.summary.counts};
    await call('geoda_view_close',{epoch,id});
  }
  return result;
}
module.exports={fractionalLimits};
