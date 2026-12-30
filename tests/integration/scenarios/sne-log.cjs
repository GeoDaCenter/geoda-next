async function sneLog({call,toolbar,menu,drive,capture,exportFormat}){
  const wait=async f=>{
    for(let i=0;i<400;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,20))}
    throw Error(String(f));
  };
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const {view}=await call('geoda_view_open',{epoch,kind:'tsne',fields:['ALTID','ppov_10','ppov_20'],
    maxIterations:350,seed:123456789,captureIteration:257});
  const read=()=>call('geoda_tsne_control',{epoch,id:view.id,action:'report'});
  const {iterations,trace,text,kl}=await read();
  if(view.summary.captureIteration!==257||iterations!==350||trace.map(v=>v.iteration).join()!=='50,100,150,200,250,300,350'||
     kl!==view.summary.kl||trace[6].error===kl)throw Error(JSON.stringify({iterations,kl,trace}));
  const lines=text.split('\n');
  if(lines.length!==8||lines[0]!==((menu?'最终代价':'Final cost')+': '+kl.toFixed(6))||
     trace.some(({iteration,error},i)=>!lines[7-i].endsWith(iteration+' · '+(menu?'误差':'Error')+': '+error.toFixed(6))))throw Error(text);
  const displayed=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-iteration-log] '+s);
    const wait=async f=>{for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    await wait(()=>q('summary'));
    q('summary').click();
    const el=q('textarea');
    if(!el.readOnly)throw Error('Editable log');
    el.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('[data-select-report]'));
    q('[data-select-report]').click();
    await wait(()=>el.selectionStart===0&&el.selectionEnd===el.value.length);
    el.scrollIntoView({block:'center'});
    return el.value;
  },'sneLog453');
  const bytes=await exportFormat('t-SNE.txt',wait,'report');
  if(text!==displayed||text!==new TextDecoder().decode(Uint8Array.from(atob(bytes),c=>c.charCodeAt(0))))throw Error('Summary export');
  if(capture)await capture('iteration','[data-iteration-log]');
  return {iterations,entries:trace.length,kl,last:trace[6].error,first:lines[0]};
}
module.exports={sneLog};
