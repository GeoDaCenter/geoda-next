async function clusterWindow({call,toolbar,menu,drive,exportFormat,capture}){
  const wait=async f=>{
    for(let i=0;i<400;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const fields=['ALTID','ppov_10','ppov_20'];
  const {view:k}=await call('geoda_view_open',{epoch,kind:'kmeans',fields,k:4,seed:1,starts:150,maxIterations:1000,components:0});
  epoch=(await call('geoda_cluster_save',{epoch,id:k.id,field:'KM455'})).epoch;
  const {view:r}=await call('geoda_view_open',{epoch,kind:'makespatial',indicator:'KM455',weights:'queen',fields});
  const study=f=>drive('study',f,'clusterWindow462');
  await study(()=>{
    const input=document.querySelector('[data-region-output]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'MS462');
    input.dispatchEvent(new Event('input',{bubbles:true}));
  });
  const report=await wait(async()=>{
    const {text}=await call('geoda_cluster_rows',{epoch,id:r.id,report:true});
    return text.includes('MS462')&&text;
  });
  if(!['KM455','1255.28','0.264628',menu?'拟用输出字段':'Proposed output field'].every(v=>report.includes(v)))throw Error(report);
  epoch=(await call('geoda_cluster_save',{epoch,id:r.id,field:'MS462'})).epoch;
  const {view:v}=await call('geoda_view_open',{epoch,kind:'validity22',fields:[],weights:'queen',originIndicator:'field:KM455',targetIndicator:'',epsg:4326});
  const id=v.id,read=args=>call('geoda_validation_report',{epoch,id,...args});
  const prior=await read({run:1});
  const {view:w}=await call('geoda_view_update',{epoch,id,originIndicator:'field:MS462'});
  const latest=await read({}),all=await read({all:true});
  if(v.summary.connected||!w.summary.connected||w.summary.counts.join()!=='426,76,38,30'||!latest.text.includes('MS462')||
    !prior.text.includes('KM455')||all.total!==2||all.text!==latest.text+'\n\n-----\n'+prior.text)throw Error(all.text);
  let rejected=false;
  try{await read({all:true,run:1})}catch{rejected=true}
  if(!rejected)throw Error('Accepted contradictory run order');
  await study(()=>document.querySelector('[data-open-validation-report]').click());
  const child=await wait(async()=>(await call('geoda_workspace_state',{})).windows.find(x=>x.role==='validationReport'&&x.ready));
  const ui=await study(async()=>{
    const q=s=>document.querySelector('[data-validation-window] '+s);
    const area=q('textarea');
    area.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    for(let i=0;i<90&&!q('[data-select-report]');i++)await new Promise(r=>setTimeout(r,25));
    q('[data-select-report]').click();
    if(!area.readOnly||area.selectionStart||area.selectionEnd!==area.value.length)throw Error('Select All');
    area.setSelectionRange(0,0);area.scrollTop=0;
    return area.value;
  });
  if(ui!==all.text)throw Error('Child report differs');
  if(capture)await capture('validation','[data-validation-window]');
  const file=await exportFormat('Spatial-Validation.txt',wait,menu?'report':'validation');
  if(new TextDecoder().decode(Uint8Array.from(atob(file),c=>c.charCodeAt(0)))!==ui)throw Error('TXT mismatch');
  return {child:child.role,groups:w.summary.counts,joins:[v.summary.joins,w.summary.joins],reports:all.total};
}
module.exports={clusterWindow};
