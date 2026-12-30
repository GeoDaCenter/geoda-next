// Classic ChicagoRook343.gal, Connectivity Histogram, then Choose Intervals = 4.
async function degrees({call,toolbar,drive,menu,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await call('geoda_weights',{epoch,action:'create',kind:'rook',name:'ChicagoRook343',idField:'area_num_1'});
  const open=options=>call('geoda_connectivity',{epoch,connectivity:'histogram',statistics:true,...options});
  const {view,histogram}=await open({});
  const initial=[1,4,11,20,19,16,4,1,1];
  if(histogram.bins.map(b=>b.count).join()!==initial.join())throw Error(JSON.stringify(histogram));
  const ui=await drive('study',async()=>{
    const q=s=>document.querySelector('.wm22 '+s);
    const bars=()=>Array.from(document.querySelectorAll('.wm22 [data-degree]'));
    const wait=async f=>{
      for(let i=0;i<320;i++){
        if(q('[role=alert]'))throw Error(q('[role=alert]').innerText);
        if(f())return;
        await new Promise(r=>setTimeout(r,25));
      }
      throw Error(String(f)+' '+q('main')?.innerText.slice(-270));
    };
    await wait(()=>bars().length===9&&q('[data-sample-sd]'));
    if(new Set(bars().map(b=>b.querySelector('rect').getAttribute('fill'))).size!==9)throw Error('Class colors');
    bars()[3].querySelector('rect').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
    await wait(()=>bars()[3].dataset.selected==='20');
    for(const cancel of [true,false]){
      q('.wm-chart').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:310,clientY:170}));
      await wait(()=>q('[data-intervals]'));
      q('[data-intervals]').click();
      await wait(()=>q('#connectivity-intervals'));
      const input=q('#connectivity-intervals');
      if(input.value!=='9')throw Error(input.value);
      const set=async v=>{
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,v);
        input.dispatchEvent(new Event('input',{bubbles:true}));
        await new Promise(requestAnimationFrame);
      };
      await set('10');
      if(!q('dialog button[type=submit]:disabled'))throw Error('Too many bins');
      await set('4');
      if(cancel)q('dialog button[type=submit]').previousElementSibling.click();
      if(!cancel)q('dialog button[type=submit]').click();
      await wait(()=>!q('#connectivity-intervals'));
    }
    await wait(()=>bars().length===4);
    const counts=bars().map(b=>[+b.dataset.degree,+b.dataset.n,+b.dataset.selected]);
    const measures=Array.from(document.querySelectorAll('.wm22 [data-measure]')).map(tr=>Array.from(tr.querySelectorAll('td'),td=>+td.innerText));
    return {counts,measures,sd:+q('[data-sample-sd]').dataset.sampleSd};
  },'degrees343');
  if(capture)await capture('histogram','.wm22 [data-sample-sd]');
  if(JSON.stringify(ui.counts)!==JSON.stringify([[1,16,0],[3.25,39,20],[5.5,20,0],[7.75,2,0]])||
    ui.measures[3].join()!=='20.779,50.649,25.974,2.597'||ui.measures[4].join()!=='-0.954,0,0.58,2.114'||
    Math.abs(ui.sd-1.46688)>.000005)throw Error(JSON.stringify(ui));
  const tool=await open({id:view.id,intervals:4});
  if(tool.histogram.bins.some((b,i)=>b.from!==ui.counts[i][0]||b.count!==ui.counts[i][1])||
    (await call('geoda_workspace_state',{})).selectedCount!==20)throw Error('Tool and chart mismatch');
  const one=await open({id:view.id,intervals:1});
  if(one.histogram.bins.length!==1||one.histogram.bins[0].count!==77)throw Error('Single interval');
  return {initial,ui,bins:tool.histogram.bins};
}
module.exports={degrees};
