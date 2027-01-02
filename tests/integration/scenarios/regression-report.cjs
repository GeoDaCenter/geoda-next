async function runRegressionReport({menu,toolbar,call,drive,capture,exportFormat}){
  const wait=async(f,label)=>{
    for(let i=0;i<420;i++){if(await f())return;await new Promise(r=>setTimeout(r,24))}
    throw Error('report331: '+(label||f));
  };
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const fields=['ppov_20','ALTID','peduc_20'];
  const {view:{id}}=await call('geoda_view_open',{epoch,kind:'regression',fields,estimator:'ols',weights:'none',whiteTest:true,coefficientMatrix:true});
  const rows=(args={})=>call('geoda_regression_rows',{epoch,id,limit:1,...args});
  const initial=await rows({run:1});
  if(!initial.reportText.includes('126.2638'))throw Error(initial.reportText);
  await drive('study',async()=>{
    document.querySelector('[data-reg-flag=whiteTest]').click();
    await new Promise(r=>setTimeout(r,30));
    document.querySelector('#model-run').click();
    for(let i=0;i<400&&!document.querySelector('#reg-table:enabled');i++)await new Promise(r=>setTimeout(r,25));
    document.querySelector('[data-report]').click();
  },'reg331');
  await wait(async()=>(await state()).windows.some(w=>w.role==='regressionReport'&&w.ready));
  const {reportText,reportCount}=await rows({report:true});
  const current=await rows({run:1}),older=await rows({run:2});
  if(reportCount!==2||current.reportText.includes('126.2638')||older.reportText!==initial.reportText||
    reportText!==current.reportText+'\n'+older.reportText)throw Error('Wrong report order '+reportCount);
  let refused=false;
  try{await rows({run:3})}catch{refused=true}
  if(!refused)throw Error('Missing report number accepted');
  const text=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-regression-report] '+s);
    const el=q('pre'),node=el.firstChild,start=node.data.indexOf('peduc_20');
    const range=document.createRange();
    range.setStart(node,start);range.setEnd(node,start+8);
    const select=window.getSelection();
    select.removeAllRanges();select.addRange(range);
    const prior=Object.getOwnPropertyDescriptor(navigator,'clipboard'),writes=[];
    try{
      Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async str=>{writes.push(str)}}});
      el.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true,clientX:240,clientY:260}));
      for(let i=0;i<80&&!q('[data-copy-selection]');i++)await new Promise(r=>setTimeout(r,25));
      q('[data-copy-selection]').click();
      q('[data-copy-report]').click();
      if(writes[0]!=='peduc_20'||writes[1]!==el.textContent)throw Error('Copy '+writes[0]);
      return el.textContent;
    }finally{
      if(prior)Object.defineProperty(navigator,'clipboard',prior);else delete navigator.clipboard;
    }
  },'report331331');
  if(text!==reportText)throw Error('Report text mismatch');
  if(capture)await capture('report','[data-regression-report] pre');
  const bytes=await exportFormat('Regression.txt',wait,'report');
  if(new TextDecoder().decode(Uint8Array.from(atob(bytes),c=>c.charCodeAt(0)))!==text)throw Error('Saved report mismatch');
  return {title:text.split('\n')[1],reportCount,length:bytes.length};
}
module.exports={runRegressionReport};
