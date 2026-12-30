async function movieTies({call,toolbar,drive,menu,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const {view}=await call('geoda_view_open',{epoch,kind:'movie',fields:['ppov_10'],frame:50,revision:(await state()).revision});
  function check(s,record,label,range,selected){
    if(s.observation!==record||s.valueLabel!==label||s.rankRange?.join()!==range||s.selectedCount!==selected)
      throw Error(JSON.stringify(s));
  }
  check(view.summary,69,'58','50,51',50);
  const readout=await drive('study',async()=>{
    const q=s=>document.querySelector('.animation '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('output')?.outerHTML);
    };
    const obs=n=>q('output[data-linked=true][data-record="'+n+'"]');
    await wait(()=>obs(69));
    q('input[value=desc]').click();
    await wait(()=>obs(294));
    if(!q('output').textContent.includes('96.600')||!q('.movie-range').textContent.includes('20.200'))throw Error('Decimal labels');
    q('#movie-cumulative').click();
    await wait(()=>obs(294)&&document.querySelector('.animation').dataset.count==='1');
    q('#movie-next').click();
    await wait(()=>obs(129));
    if(!q('[data-tied-ranks]').textContent.includes('51–52'))throw Error('First tie');
    q('#movie-next').click();
    await wait(()=>obs(213));
    if(!q('[data-tied-ranks]').textContent.includes('51–52'))throw Error('Second tie');
    return q('output').textContent;
  },'movieTies443');
  if(capture)await capture('ties','.animation [data-tied-ranks]');
  const seek=async args=>(await call('geoda_view_update',{epoch,id:view.id,revision:(await state()).revision,...args})).view;
  const tied=await seek({cutoff:96.50000001,cumulative:true});
  check(tied.summary,213,'96.500','51,52',52);
  const above=await seek({cutoff:96.500001});
  check(above.summary,294,'96.600','49,50',50);
  const ascending=await seek({cutoff:58,descending:false});
  check(ascending.summary,79,'58','50,51',51);
  const empty=await seek({cutoff:20});
  if(empty.options.frame||empty.summary.rankRange||empty.summary.valueLabel||empty.summary.selectedCount)throw Error('Empty');
  return {readout,selected:tied.summary.selectedCount,ascending:ascending.summary.rankRange};
}
module.exports={movieTies};
