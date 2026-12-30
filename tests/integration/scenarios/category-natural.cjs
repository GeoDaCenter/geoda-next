async function categoryNatural({call,toolbar,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(capture)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const open=await call('geoda_view_open',{epoch,kind:'cartogram',fields:['UND5','UND5'],style:'geojenks',k:5});
  const ui=await drive('study',async()=>{
    const root=document.querySelector('[data-study=cartogram]'),q=s=>root.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+root.innerText.slice(-370));
    };
    const set=(s,value)=>{
      const el=q(s);Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,String(value));
      el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    };
    const bins=()=>JSON.parse(q('.cat-bars')?.dataset.counts??'[]').join();
    const cuts=()=>Array.from(root.querySelectorAll('input[id^=category-break-]'),e=>Number(e.title)).join();
    const check=values=>wait(()=>q('#category-apply:enabled')&&cuts()===values);
    q('svg[data-panel]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:210,clientY:80}));
    await wait(()=>q('[data-submenu="Classification Themes"]'));
    q('[data-submenu="Classification Themes"]').click();
    await wait(()=>q('[data-create-custom]'));
    q('[data-create-custom]').click();
    await wait(()=>q('.cat-prompt input')?.value.includes('UND5'));
    q('.cat-prompt .main-action').click();
    await check('1107,1792,3025,4867');
    if(q('#category-source').value!=='manual'||q('.cat-row [type=color]').value!=='#ffffd4')throw Error('Inherited scheme');
    set('#category-source','geojenks');
    await wait(()=>q('#category-solver')?.value==='classic'&&q('#category-apply:enabled'));
    set('#category-k',3);await check('2062,4343');
    set('#category-variable','TOT_POP');await check('29936,63170');
    if(bins()!=='38,28,11')throw Error(bins());
    const title=q('#category-solver').parentElement.firstChild.textContent;
    set('#category-solver','exact');
    await wait(()=>bins()==='40,26,11'&&q('#category-apply:enabled'));
    const exact=cuts();
    set('#category-solver','classic');await check('29936,63170');
    set('#category-break-0',30000);await check('30000,63170');
    if(q('#category-source').value!=='manual'||q('#category-solver'))throw Error('Unlocked cuts');
    set('#category-variable','UND5');await check('30000,63170');
    if(bins()!=='77,0,0')throw Error('Unexpected recomputation '+bins());
    return {title,exact};
  },'categoryNatural358');
  if(capture)await capture('frozen','#category-break-0');
  const run=opts=>call('geoda_custom_breaks',{epoch,field:'TOT_POP',title:'Classic population',action:'preview',source:'geojenks',k:3,...opts});
  const exact=await run({naturalBreaks:'exact'});
  if(exact.definition.breaks.join()!==ui.exact||exact.naturalSeed!=null)throw Error('Exact mismatch');
  let rejected=false;
  try{await run({source:'geoequal',naturalBreaks:'classic'})}catch{rejected=true}
  if(!rejected)throw Error('Invalid combination');
  const classic=await run({action:'create'});
  if(classic.naturalSeed!==123456789||classic.definition.breaks.join()!=='29936,63170'||classic.definition.boundary!=='lower')
    throw Error(JSON.stringify(classic));
  const map=await call('geoda_view_open',{epoch,kind:'mapView',fields:['TOT_POP'],style:classic.style});
  const counts=map.view.summary.maps[0].counts;
  if(counts.join()!=='38,28,11'||open.view.summary.breaks.length!==4)throw Error('Stored scheme');
  return {ui,classic:classic.definition.breaks,counts};
}
module.exports={categoryNatural};
