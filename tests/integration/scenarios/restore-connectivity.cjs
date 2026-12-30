// Two histograms of the same layer must retain distinct matrices and binning (Fig 10.21).
async function restoreConnectivity({call,toolbar,menu,save,reopen}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<520;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f)+' '+JSON.stringify((await state()).windows.map(w=>[w.kind,w.ready,w.options?.weightsName])));
  };
  const weights=(action,name,extra={})=>call('geoda_weights',{epoch,action,name,...extra});
  const rook='Rook511',queen='Queen511';
  await weights('create',rook,{kind:'rook'});
  await weights('create',queen,{kind:'queen'});
  const configs=[
    {weightsName:rook,connectivity:'histogram',intervals:4,statistics:true,background:'#ddeefa'},
    {weightsName:queen,connectivity:'histogram',intervals:6,status:false,background:'#eeddaa'},
    {weightsName:rook,connectivity:'map',display:{showNeighbors:true}},
    {weightsName:rook,connectivity:'graph',display:{hideMap:true}}
  ];
  const expected=[];
  for(const config of configs){
    const {view,histogram}=await call('geoda_connectivity',{epoch,...config});
    expected.push({options:view.options,counts:histogram?.bins.map(b=>b.count)});
  }
  if(expected[0].counts.join()!=='16,39,20,2')throw Error('Wrong Rook reference');
  await save(wait);
  await toolbar(()=>{
    document.querySelector('[data-tool=CLOSE]').click();
    document.querySelector('.close-workspace [value=close]').click();
  });
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const restored=await wait(async()=>{
    const s=await state();
    return s.epoch!==epoch&&s.windows.filter(w=>w.ready&&w.kind==='weights22').length===4&&s;
  });
  epoch=restored.epoch;
  if(restored.activeWeights!==queen)throw Error('Changed active matrix');
  const {rows}=await weights('inspect',rook,{limit:77});
  const keys=rows.filter(r=>r.neighbors===4).map(r=>r.key);
  if(keys.length!==20)throw Error('Expected 20 areas with four neighbors');
  await call('geoda_selection',{epoch,revision:restored.revision,mode:'replace',keys});
  const images=[];
  for(const {options,counts} of expected){
    const view=restored.windows.find(w=>w.options?.connectivity===options.connectivity&&w.options.weightsName===options.weightsName);
    if(!view||JSON.stringify(view.options)!==JSON.stringify(options))throw Error(JSON.stringify({options,got:view?.options}));
    if(!counts)continue;
    const svg=atob((await call('geoda_plot_image',{epoch,id:view.id,format:'svg'})).base64);
    const bars=Array.from(svg.matchAll(/data-n="(\d+)" data-selected="(\d+)"/g),m=>[+m[1],+m[2]]);
    if(!svg.includes(options.background)||bars.map(b=>b[0]).join()!==counts.join()||
       bars.reduce((sum,b)=>sum+b[1],0)!==20||options.weightsName===rook&&bars[1][1]!==20)
      throw Error(JSON.stringify({counts,bars,xml:svg.slice(0,180)}));
    images.push(bars);
  }
  const plan=await weights('dependencies',rook);
  if(plan.dependents.length!==3||(await weights('dependencies',queen)).dependents.length!==1)throw Error('Incorrect dependencies');
  await weights('remove',rook,{closeWindows:plan.closeWindows});
  const remain=(await state()).windows.filter(w=>w.kind==='weights22');
  if(remain.length!==1||remain[0].options.weightsName!==queen)throw Error('Other histogram closed');
  return {images,closed:plan.dependents.length,surviving:remain[0].options.weightsName};
}
module.exports={restoreConnectivity};
