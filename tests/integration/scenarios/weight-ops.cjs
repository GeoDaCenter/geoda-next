// Rows of old GeoDa's ChicagoCCA Classic229knn.gwt, symmetric and mutual GAL.
// The union and intersection of the two GALs were also checked in GeoDa.
const classic=require('../../reference/weights-operations.json');
async function weightOps({call,toolbar,menu,drive,capture,studyById=(_,fn)=>drive('study',fn)}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  const weights=args=>call('geoda_weights',{epoch,...args});
  await weights({action:'create',kind:'knn',k:4,idField:'area_num_1',name:'K4'});
  const verify=(out,j)=>{
    const rows=new Map(out.rows.map(r=>[Number(r.key),r.ids.map(Number).sort((a,b)=>a-b)]));
    const diff=classic.filter(r=>r[j].join()!==rows.get(r[0])?.join());
    if(rows.size!==77||diff.length)throw Error(JSON.stringify([out.entry.name,diff.length,diff[0],rows.get(diff[0]?.[0])]));
    return out.entry.summary.links;
  };
  const read=name=>weights({action:'inspect',includeNeighbors:true,name});
  verify(await read('K4'),1);
  if(menu){
    await toolbar(()=>{localStorage.setItem('geoda-next.language','zh');localStorage.setItem('geoda-next.appearance.v1','dark')});
    menu('Tools','weights22');
  }else{
    await toolbar(()=>document.querySelector('[data-menu=Tools]').click());
    await toolbar(()=>document.querySelector('[data-command=weights22]').click());
  }
  const label=await drive('study',async()=>{
    const q=s=>document.querySelector('.wm22 '+s);
    const wait=async f=>{
      for(let i=0;i<500;i++){
        if(q('[role=alert]'))throw Error(q('[role=alert]').innerText);
        if(f())return;
        await new Promise(r=>setTimeout(r,25));
      }
      throw Error(String(f)+' '+document.querySelector('.wm22')?.innerText.slice(0,500));
    };
    const click=async s=>{await wait(()=>q(s)?.matches(':enabled'));q(s).click();await new Promise(requestAnimationFrame)};
    const active=name=>wait(()=>q('#weights22-active:enabled')?.value===name&&q('#ops39-name:enabled')&&!q('#ops39-name').value);
    const pick=async names=>{
      const el=q('#weights22-active');
      for(const o of el.options)o.selected=names.includes(o.value);
      el.dispatchEvent(new Event('change',{bubbles:true}));
      await new Promise(requestAnimationFrame);
      if(names.length===1)await active(names[0]);
      else await wait(()=>q('#ops39-union:enabled'));
    };
    const run=async op=>{
      const el=q('#ops39-name');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,op);
      el.dispatchEvent(new Event('input',{bubbles:true}));
      await new Promise(requestAnimationFrame);
      await click('#ops39-'+op);await active(op);
    };
    await active('K4');
    if(!q('#weights22-active').multiple||!q('#ops39-union:disabled')||!q('#ops39-intersection:disabled'))throw Error('One matrix');
    await run('inclusive');
    await pick(['K4']);await click('#ops39-mutual');await run('mutual');
    await pick(['inclusive','mutual']);
    if(!q('#ops39-mutual:disabled')||!q('#ops39-inclusive:disabled'))throw Error('Two matrices');
    await run('union');
    await pick(['union','mutual']);await run('intersection');
    await click('#weights22-histogram');
    return q('#ops39-union').textContent;
  },'weightOps230');
  let histogram;
  for(let i=0;i<300&&!histogram;i++){
    histogram=(await call('geoda_workspace_state',{})).windows.find(w=>w.ready&&w.options?.weightsName==='intersection');
    if(!histogram)await new Promise(r=>setTimeout(r,25));
  }
  if(!histogram)throw Error('Missing intersection histogram');
  const ui=await studyById(histogram.id,async()=>{
    const q=s=>document.querySelector('[data-standalone=histogram] '+s);
    for(let i=0;i<400&&!q('.wm-chart text');i++)await new Promise(r=>setTimeout(r,25));
    q('#stats108').click();
    await new Promise(requestAnimationFrame);
    if(!q('[data-stats108]'))throw Error('Missing statistics');
    const axis=q('.wm-chart text[transform]');
    const light=color=>color.match(/\d+/g).slice(0,3).reduce((s,n)=>s+Number(n),0)/3;
    const dark=document.documentElement.dataset.appearance==='dark';
    if(Math.abs(light(getComputedStyle(q('.wm-chart')).backgroundColor)-light(getComputedStyle(axis).fill))<120)
      throw Error('Unreadable axis '+getComputedStyle(axis).fill);
    return {dark,axis:axis.textContent};
  });
  ui.label=label;
  if(ui.axis!==(menu?'频数':'Frequency')||ui.label!==(menu?'并集':'Union'))throw Error(JSON.stringify(ui));
  if(capture)await capture('weights','.wm22:not([data-standalone])');
  const counts=[];
  for(const [name,j] of [['inclusive',2],['mutual',3],['union',2],['intersection',3]])counts.push(verify(await read(name),j));
  const matrices=['union','K4','mutual'];
  const preview=await weights({action:'preview',kind:'intersection',matrices,includeNeighbors:true});
  verify(preview,3);
  for(const [kind,list] of [['intersection',['K4']],['union',['K4','K4']],['inclusive',matrices],['mutual',['unknown']]]){
    let rejected=false;
    try{await weights({action:'preview',kind,matrices:list})}catch{rejected=true}
    if(!rejected)throw Error('Invalid operation '+kind);
  }
  await weights({action:'create',name:'toolUnion',kind:'union',matrices});
  verify(await read('toolUnion'),2);
  return {ui,counts,sourceRows:classic.length};
}
module.exports={weightOps};
