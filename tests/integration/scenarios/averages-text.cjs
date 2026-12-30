async function averagesText({menu,toolbar,call,drive,capture,exportFormat}){
  const wait=async(f,label)=>{
    for(let i=0;i<420;i++){if(await f())return;await new Promise(r=>setTimeout(r,24))}
    throw Error('averagesText: '+(label||f));
  };
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const labels=['2000','2010','2020','2030'],fields=['p_PHA00','p_PHA10','p_PHA20'];
  await call('geoda_time_group',{epoch,name:'p_PHA',fields:[...fields,''],labels});
  const state=()=>call('geoda_workspace_state',{});
  const {revision}=await state();
  const {view}=await call('geoda_view_open',{epoch,kind:'averages',fields,seriesName:'p_PHA',periods:[0,2],meanGroups:['all','all']});
  const {report:r,reportText}=await call('geoda_averages_panel',{epoch,id:view.id,revision,showReport:true,limit:1});
  if(r.n!==1140||Math.abs(r.r2-.825679)>.000001||Math.abs(r.coefficients[1].estimate-62.4603)>.00005||
    !reportText.includes('T2000_2020')||!reportText.includes('p_PHA (2000, 2020)'))throw Error(JSON.stringify(r));
  await wait(async()=>(await state()).windows.some(w=>w.role==='averagesReport'&&w.ready));
  const text=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-averages-report] '+s);
    const el=q('pre'),node=el.firstChild,start=node.data.indexOf('T2000_2020');
    const range=document.createRange();
    range.setStart(node,start);range.setEnd(node,start+10);
    const select=window.getSelection();
    select.removeAllRanges();select.addRange(range);
    const prior=Object.getOwnPropertyDescriptor(navigator,'clipboard'),writes=[];
    try{
      Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async str=>{writes.push(str)}}});
      el.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true,clientX:240,clientY:260}));
      for(let i=0;i<80&&!q('[data-copy-selection]');i++)await new Promise(r=>setTimeout(r,25));
      q('[data-copy-selection]').click();
      q('[data-copy-report]').click();
      if(writes[0]!=='T2000_2020'||writes[1]!==el.textContent)throw Error('Copy '+writes[0]);
      return el.textContent;
    }finally{
      if(prior)Object.defineProperty(navigator,'clipboard',prior);else delete navigator.clipboard;
    }
  },'averagesText329');
  if(text!==reportText)throw Error('Report text mismatch');
  if(capture)await capture('report','[data-averages-report] pre');
  const bytes=await exportFormat('Diff-in-Diff.txt',wait,'report');
  if(new TextDecoder().decode(Uint8Array.from(atob(bytes),c=>c.charCodeAt(0)))!==text)throw Error('Saved report mismatch');
  return {title:text.split('\n')[0],r2:r.r2,coef:r.coefficients[1],length:bytes.length};
}
module.exports={averagesText};
