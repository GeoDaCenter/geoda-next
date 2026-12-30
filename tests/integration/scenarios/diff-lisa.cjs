async function diffLisa({call,toolbar,menu,drive,capture}){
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
  for(const name of ['p_P614NS','p_PJOB','p_PHA','p_CAR'])
    await call('geoda_time_group',{epoch,name,labels,fields:labels.map(v=>name+v.slice(-2))});
  await call('geoda_time_seek',{epoch,index:2});
  if(menu)menu('Space','diffLocal');
  else{
    await toolbar(()=>document.querySelector('[data-tool=lisa-menu]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=diffLocal]')));
    await toolbar(()=>document.querySelector('[data-command=diffLocal]').click());
  }
  const initial=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=diffLocal] '+s);
    const wait=async f=>{for(let i=0;i<170;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    await wait(()=>q('#lisa26-next'));
    const group=q('#moran24-variable-0'),a=q('#moran24-period-0'),b=q('#moran24-period-1');
    for(const select of [group,a,b,q('#lisa26-weights')]){
      const box=select.getBoundingClientRect(),label=select.closest('label').getBoundingClientRect();
      if(box.width<64||box.right>label.right+1)throw Error('Overflow '+select.id+' '+box.width+'/'+label.width);
    }
    const groups=Array.from(group.options,o=>o.textContent).join();
    if(groups!=='p_P614NS,p_PJOB,p_PHA,p_CAR'||group.selectedIndex!==0||a.value!=='1'||b.value!=='0')throw Error(groups+' '+a.value+' '+b.value);
    const set=(el,v)=>{el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}))};
    set(group,'p_PHA00');await wait(()=>group.value==='p_PHA00');
    set(b,'1');await wait(()=>q('[role=alert]')&&q('#lisa26-next').disabled);
    const warning=q('[role=alert]').textContent;
    set(a,'2');await wait(()=>!q('[role=alert]')&&!q('#lisa26-next').disabled);
    return {groups,warning,title:q('[data-diff] h3').textContent};
  },'diffLisa307');
  if(initial.warning!==(menu?'请选择两个不同的时期。':'Please choose two different time periods.')||
    initial.title!==(menu?'差分 Moran 变量设置':'Differential Moran Variable Settings'))throw Error(JSON.stringify(initial));
  if(capture)await capture('settings');
  const title=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=diffLocal] '+s);
    const wait=async f=>{for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f)+' '+q('[role=alert]')?.textContent)};
    q('#lisa26-next').click();await wait(()=>q('#lisa26-run'));
    const choices=Array.from(q('.lisa-outputs').querySelectorAll('input[type=checkbox]'),x=>x.id+':'+Number(x.checked));
    if(choices.join()!=='lisa26-show-significance:0,lisa26-show-cluster:1,lisa26-show-scatter:0')throw Error(choices);
    q('#lisa26-show-significance').click();await wait(()=>q('#lisa26-show-significance').checked);
    q('#lisa26-run').click();await wait(()=>q('[data-lisa-cluster="4"]'));
    return q('.lisa-bar h3').textContent;
  },'diffLisa307');
  const year='p_PHA (2020) - p_PHA (2010) (999 ';
  if(!title.includes(year))throw Error(title);
  const child=await wait(async()=>(await state()).windows.find(w=>w.role==='significance'&&w.ready));
  const source=(await state()).windows.find(w=>w.id===child.sourceId);
  if(!child.title.includes(year)||source.fields.join()!=='p_PHA20,p_PHA10'||source.summary.counts.join()!=='414,59,75,10,12'||
    source.summary.cuts.slice(0,4).join()!=='414,90,57,9')throw Error(JSON.stringify([child.title,source.summary]));
  const saved=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-linked-lisa] '+s);
    const wait=async f=>{for(let i=0;i<150;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    q('.lm-canvas svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('[data-save-linked]'));q('[data-save-linked]').click();await wait(()=>q('[data-linked-save]'));
    const names=Array.from(q('[data-linked-save]').querySelectorAll('input[type=text]'),x=>x.value);
    if(names.join()!=='LISA_I,LISA_CL,LISA_P,DIFF_VAL2'||q('[data-linked-save] input:not(:checked)[type=checkbox]'))throw Error(names);
    return names;
  },'lisaSave290');
  if(capture)await capture('save','[data-linked-lisa]');
  return {initial,title,child:child.title,counts:source.summary.counts,cuts:source.summary.cuts,saved};
}
module.exports={diffLisa};
