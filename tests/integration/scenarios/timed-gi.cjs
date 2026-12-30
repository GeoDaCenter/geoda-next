async function timedGi({call,toolbar,menu,drive,capture}){
  const start=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>{localStorage.setItem('geoda-next.language','zh');window.dispatchEvent(new Event('geoda-next.language'))});
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<400;i++){
      const r=await f();if(r)return r;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(String(f));
  };
  const epoch=start;
  const labels=['2000','2010','2020'];
  await call('geoda_time_group',{epoch,name:'p_PHA',fields:['p_PHA00','p_PHA10','p_PHA20'],labels});
  const seek=index=>call('geoda_time_seek',{epoch,index});
  await seek(1);
  const open=async(kind,rowStandardized,significance)=>{
    const {view}=await call('geoda_view_open',{epoch,kind,fields:['p_PHA10'],sync:true,rowStandardized,significance,cluster:true});
    if(view.summary.counts.join()!=='454,52,64'||view.summary.cuts.join()!=='454,72,35,9')throw Error(JSON.stringify(view.summary));
    return view;
  };
  const gi=await open('getis',false,false);
  const binary=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=getis] '+s);
    const wait=async f=>{for(let i=0;i<210;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    await wait(()=>q('.lm-canvas svg'));q('.lm-canvas svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('#lisa26-save'));q('#lisa26-save').click();await wait(()=>q('.lisa-save'));
    const h=q('.lisa-popup h3').textContent;
    if(!q('.lisa-bar h3').textContent.includes('p_PHA (2010)')||!h.includes('999')||!/binary W|二元权重/.test(h))throw Error(h);
    q('#lisa26-done').click();await wait(()=>!q('.lisa-save'));return h;
  },'timedGi312');
  const star=await open('getisStar',true,true);
  const child=await wait(async()=>(await state()).windows.find(w=>w.ready&&w.sourceId===star.id));
  const header=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-linked-lisa] '+s);
    const wait=async f=>{for(let i=0;i<170;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    q('[data-lisa-trigger]').click();await wait(()=>q('[data-save-linked]'));q('[data-save-linked]').click();
    await wait(()=>q('[data-linked-save] h3'));
    const title=q('[data-linked-save] h3').textContent;
    const names=Array.from(q('[data-linked-save]').querySelectorAll('input[type=text]'),el=>el.value);
    if(names.join()!=='G_STR,C_ID,PP_VAL'||!title.includes('Gi*')||!title.includes('999')||!/row-standardized W|行标准化权重/.test(title))throw Error(title+' '+names);
    return title;
  },'lisaSave290');
  if(capture)await capture('star','[data-linked-save]');
  await drive('study',()=>document.querySelector('[data-linked-save] button[type=button]').click(),'lisaSave290');
  const rows=async id=>(await call('geoda_lisa_map',{epoch,id,map:'cluster',output:'rows'})).rows;
  await seek(2);
  const now=await wait(async()=>{
    const windows=(await state()).windows;
    const peer=windows.find(w=>w.id===child.id&&w.ready&&w.title.includes('p_PHA (2020)'));
    return peer&&windows;
  });
  for(const view of [gi,star]){
    const next=now.find(w=>w.id===view.id);
    if(next.fields[0]!=='p_PHA20'||view.options.rowStandardized!==next.options.rowStandardized)throw Error(JSON.stringify(next));
  }
  const after=await rows(gi.id),afterStar=await rows(star.id);
  const fresh=async(kind,rowStandardized)=>(await call('geoda_view_open',{epoch,kind,fields:['p_PHA20'],sync:false,rowStandardized})).view;
  const reference=await rows((await fresh('getis',false)).id),refStar=await rows((await fresh('getisStar',true)).id);
  const equal=(a,b)=>a.length===100&&a.every((r,i)=>r.key===b[i].key&&r.local===b[i].local&&r.p===b[i].p&&r.category===b[i].category);
  if(!equal(after,reference)||!equal(afterStar,refStar))throw Error('Time change did not preserve Gi/Gi* weights');
  const standard=await rows((await fresh('getis',true)).id);
  if(Math.abs(after[0].local/standard[0].local-6)>1e-10)throw Error('Expected six Queen neighbors for Abejones');
  return {binary,header,gi:gi.summary.counts,star:star.summary.cuts,rows:after.length+afterStar.length,ratio:after[0].local/standard[0].local};
}
module.exports={timedGi};
