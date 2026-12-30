async function validationLog({call,toolbar,menu,drive,capture}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const weights=args=>call('geoda_weights',{epoch,...args});
  await weights({action:'create',kind:'knn',k:4,idField:'area_num_1',name:'K4'});
  await weights({action:'create',kind:'inclusive',matrices:['K4'],name:'Classic230symmetric'});
  const state=()=>call('geoda_workspace_state',{});
  async function wait(f){
    for(let i=0;i<430;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f)+' '+JSON.stringify((await state()).windows.map(w=>[w.kind,w.ready,w.fields,w.options.k])));
  }
  const fields=['TOT_POP','WHITE','UNEMP'];
  const {view:k}=await call('geoda_view_open',{epoch,kind:'kmeans',fields,k:4,seed:1,starts:150,maxIterations:1000,components:0});
  epoch=(await call('geoda_cluster_save',{epoch,id:k.id,field:'KM280'})).epoch;
  const open=indicator=>call('geoda_view_open',{epoch,kind:'makespatial',indicator,weights:'active',fields});
  const {view:r}=await open('KM280');
  epoch=(await call('geoda_cluster_save',{epoch,id:r.id,field:'SC280'})).epoch;
  const {view:before}=await call('geoda_view_open',{epoch,kind:'validity22',weights:'active',fields:[],
    originIndicator:'field:KM280',targetIndicator:'',epsg:4326});
  const id=before.id;
  const read=run=>call('geoda_validation_report',{epoch,id,run});
  const initial=await read(1),a=before.summary;
  if(a.connected||a.joins!==200||a.neighbors!==370||a.detail.map(d=>d.fragmentation?.n??0).join()!=='7,0,3,0'||
    !initial.text.includes('0.5405')||!initial.text.includes('1.1857'))throw Error(JSON.stringify(a));
  const {view:after}=await call('geoda_view_update',{epoch,id,originIndicator:'field:SC280'});
  const latest=await read(1),b=after.summary;
  if(!b.connected||b.joins!==288||b.neighbors!==370||b.detail.map(d=>d.diameter).join()!=='5,17,7,2'||
      b.detail.map(d=>d.ipq.toFixed(6)).join()!=='0.041963,0.011066,0.040078,0.094715')throw Error(JSON.stringify(b));
  if(latest.total!==2||!latest.text.includes('0.7784')||!latest.text.includes('4326')||
      !latest.text.includes(menu?'空间验证':'Spatial Validation')||(await read(2)).text!==initial.text)throw Error(latest.text);
  const text=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-validation-summary] '+s);
    for(let i=0;i<300&&!q('summary')?.textContent.includes('(2)');i++)await new Promise(r=>setTimeout(r,20));
    q('summary').click();
    const area=q('textarea');
    area.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await new Promise(requestAnimationFrame);
    q('[data-validation-select]').click();
    if(!area.readOnly||area.selectionStart!==0||area.selectionEnd!==area.value.length)throw Error('Report selection');
    area.scrollTop=0;
    return area.value;
  },'validationLog281');
  if(text!==latest.text+'\n\n-----\n'+initial.text)throw Error('UI and tool differ');
  if(capture)await capture('summary','[data-validation-summary]');
  const saved=await call('geoda_cluster_save',{epoch,id,field:'VAL281',openMap:true});
  const m=await wait(async()=>(await state()).windows.find(w=>w.id===saved.mapId&&w.ready));
  if(m.summary.maps[0].counts.join()!==b.counts.join())throw Error('Validation map');
  return {reports:latest.total,joins:[a.joins,b.joins],ipq:b.detail.map(d=>d.ipq),counts:b.counts};
}
module.exports={validationLog};
