// Only the active PCA window owns these reports. A recipe change keeps the log.
async function pcaLog({toolbar,call,drive,capture,menu}){
  const epoch=await require('./visit145.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const spec={epoch,kind:'pca',fields:['TOT_POP','WHITE','UNEMP'],solver:'SVD',standardization:'raw'};
  const {view:{id}}=await call('geoda_view_open',spec);
  const read=(run)=>call('geoda_pca_report',{epoch,id,...(run?{run}:{})});
  const initial=await read();
  if(initial.total!==1||!initial.text.includes('SVD')||!initial.text.includes(menu?'Kaiser 准则: 3':'Kaiser criterion: 3'))throw Error(initial.text);
  const {view}=await call('geoda_view_update',{epoch,id,solver:'Eigen',standardization:'z'});
  const latest=await read();
  if(view.summary.reportCount!==2||latest.total!==2||!latest.text.includes('Eigen')||(await read(2)).text!==initial.text)
    throw Error(JSON.stringify([view.summary.reportCount,latest.total,latest.text.slice(0,95)]));
  let failed=false;
  try{await read(3)}catch{failed=true}
  if(!failed)throw Error('Missing report');
  const shown=await drive('study',async()=>{
    const q=s=>document.querySelector(s);
    const wait=async f=>{for(let i=0;i<240;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    await wait(()=>q('[data-pca-log]')?.innerText.includes('(2)'));
    q('[data-pca-log]').click();
    await wait(()=>q('[data-pca-summary] textarea'));
    const area=q('[data-pca-summary] textarea');
    area.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('[data-pca-select-all]'));
    q('[data-pca-select-all]').click();
    await wait(()=>area.selectionEnd===area.value.length&&area.selectionStart===0);
    if(!area.readOnly)throw Error('Writable results');
    area.scrollTop=0;
    area.scrollIntoView({block:'center'});
    const click=HTMLAnchorElement.prototype.click,create=URL.createObjectURL;
    let blob,url,download;
    try{
      URL.createObjectURL=function(value){blob=value;return url=create.call(URL,value)};
      HTMLAnchorElement.prototype.click=function(){download=this.href===url&&this.download};
      q('[data-pca-download]').click();
      if(download!=='PCA-results.txt'||await blob.text()!==area.value)throw Error('Export differs');
    }finally{HTMLAnchorElement.prototype.click=click;URL.createObjectURL=create}
    return area.value;
  },'pcaLog257');
  if(shown!==latest.text+'\n\n---\n\n'+initial.text)throw Error('Report order or language');
  if(capture)await capture('pca-history');
  const other=await call('geoda_view_open',spec);
  if(other.view.summary.reportCount!==1||(await read()).total!==2)throw Error('Reports leaked across windows');
  return {reports:latest.total,secondWindow:other.view.summary.reportCount,characters:shown.length,first:latest.text.split('\n')[0]};
}
module.exports={pcaLog};
