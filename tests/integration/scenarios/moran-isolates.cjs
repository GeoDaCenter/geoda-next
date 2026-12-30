async function moranIsolates({menu,toolbar,call,drive,capture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('MORAN: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ItalyBanks');
  const weights='ItalyBands521';
  await call('geoda_weights',{epoch,name:weights,action:'create',kind:'band',idField:'idd',fields:['COORD_X','COORD_Y'],threshold:50000});
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Space','moran');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=moran-menu]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=moran]')));
    await toolbar(()=>document.querySelector('[data-command=moran]').click());
  }
  const question=await drive('study',async()=>{
    const q=s=>document.querySelector('.mor-root '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    async function set(s,v){
      const el=q(s);Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
      await wait(()=>q(s).value===v);
    }
    await wait(()=>q('#moran23-variable'));
    await set('#moran23-variable','XKM');
    await set('#moran23-weights','ItalyBands521');
    q('#moran23-run').click();
    await wait(()=>q('dialog[open][data-moran-isolates="6"]'));
    if(q('[data-moran-i]'))throw Error('Premature result');
    const label=q('[data-moran-isolates] p').textContent;
    q('[data-exclude=yes]').click();
    await wait(()=>q('[data-moran-excluded="6"]'));
    const value=q('[data-moran-i]').dataset.moranI;
    if(Number(value).toFixed(3)!=='0.989')throw Error('Classic slope '+value);
    q('[data-moran-edit]').click();
    await wait(()=>q('fieldset').style.display!=='none');
    await set('#moran23-variable','YKM');
    q('#moran23-run').click();
    await wait(()=>q('dialog[open][data-moran-isolates]'));
    q('[data-exclude=no]').click();
    await wait(()=>q('[data-moran-i]')?.dataset.moranI===value&&q('#moran23-variable').value==='XKM');
    return label;
  },'moranIsolates521');
  if(!question.includes(menu?'排除':'Continue'))throw Error(question);
  const fitted=async()=>(await state()).windows.find(w=>w.kind==='moran'&&w.ready);
  await wait(fitted);
  const {id,summary:s}=await fitted();
  if(s.isolates!==6||s.n!==255)throw Error(JSON.stringify(s));
  let rejected=false;
  try{await call('geoda_view_update',{epoch,id,fields:['YKM'],isolatePolicy:'reject'})}catch(e){rejected=/6 isolates/.test(e.message)}
  if(!rejected||(await fitted()).summary.i!==s.i)throw Error('Reject must preserve the original plot');
  const rows=[],points=[];
  for(const offset of [0,100,200]){
    rows.push(...(await call('geoda_moran_results',{epoch,id,offset,limit:100})).rows);
    points.push(...(await call('geoda_table_read',{epoch,fields:['XKM','YKM'],offset,limit:100})).rows);
  }
  const neighbors=points.map(a=>points.filter(b=>a!==b&&Math.hypot(a.values[0]-b.values[0],a.values[1]-b.values[1])<=50));
  const sample=points.filter((_,i)=>neighbors[i].length);
  const mean=sample.reduce((sum,p)=>sum+p.values[0],0)/sample.length;
  const sd=Math.sqrt(sample.reduce((sum,p)=>sum+(p.values[0]-mean)**2,0)/(sample.length-1));
  const z=p=>(p.values[0]-mean)/sd;
  let xy=0,xx=0;
  if(rows.length!==261||sample.length!==255)throw Error('Rows');
  for(const [i,r] of rows.entries()){
    const ns=neighbors[i];
    if(r.key!==points[i].key||r.isolate!==!ns.length)throw Error('Membership '+i);
    if(!ns.length){
      if(r.lag!==null||r.z!==null)throw Error('Non-null isolate');
      continue;
    }
    const x=z(points[i]),y=ns.reduce((sum,p)=>sum+z(p),0)/ns.length;
    if(!Number.isFinite(r.z+r.lag)||Math.max(Math.abs(r.z-x),Math.abs(r.lag-y))>1e-10)throw Error('Lag '+i);
    xy+=x*y;xx+=x*x;
  }
  if(Math.abs(xy/xx-s.i)>1e-10)throw Error('Independent slope');
  const {view}=await call('geoda_view_update',{epoch,id,isolatePolicy:'exclude',seed:123456789,permutations:99});
  if(view.summary.isolates!==6||view.summary.n!==255||!view.summary.random)throw Error('Random');
  return {question,n:s.n,i:s.i,isolates:s.isolates,independent:xy/xx,p:view.summary.random.p};
}
module.exports={moranIsolates};
