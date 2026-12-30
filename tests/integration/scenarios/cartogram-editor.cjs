async function cartControls(){
  const q=s=>document.querySelector('[data-study=cartogram] '+s);
  const wait=async fn=>{
    for(let n=0;n<360;n++){
      if(fn())return;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error(String(fn)+' '+document.body.innerText.slice(-400));
  };
  const set=(selector,value)=>{
    const node=q(selector);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(node),'value').set.call(node,value);
    node.dispatchEvent(new Event(node.tagName==='SELECT'?'change':'input',{bubbles:true}));
  };
  const counts=()=>Array.from(document.querySelectorAll('[data-study=cartogram] [data-bin]'),b=>b.dataset.count).join();
  const circles=()=>Array.from(document.querySelectorAll('[data-study=cartogram] circle[data-slot]'),c=>
    ['cx','cy','r'].map(k=>c.getAttribute(k)).join()).join('|');
  await wait(()=>q('[data-cart-create]'));
  set('[aria-label="Circle Size"]','housing');
  await wait(()=>q('[aria-label="Circle Color"]').value==='housing');
  q('[data-cart-create]').click();
  await wait(()=>counts()==='6,40,46,48,43,1');
  const before=circles();
  if(before.split('|').length!==184)throw Error('Lost circles');
  q('[data-panel]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:85,clientY:90}));
  await wait(()=>q('[data-submenu="Classification Themes"]'));
  q('[data-submenu="Classification Themes"]').click();
  await wait(()=>q('[data-create-custom]')?.getClientRects().length);
  q('[data-create-custom]').click();
  await wait(()=>q('.cat-prompt[open] input'));
  set('.cat-prompt input','Custom1');
  q('.cat-prompt .main-action').click();
  await wait(()=>q('#category-apply:enabled'));
  set('#category-variable','sanitation');
  set('#category-scheme','sequential');
  set('#category-k','5');
  await wait(()=>q('#category-apply:enabled')&&q('#category-break-3')&&!q('#category-break-4'));
  set('#category-break-0','0.99');
  await wait(()=>q('[role=alert]')&&q('#category-apply:disabled'));
  for(const [i,x] of [.4,.6,.8,.9].entries())set('#category-break-'+i,String(x));
  await wait(()=>q('#category-apply:enabled')&&q('.cat-bars').dataset.counts==='[0,75,95,12,2]');
  q('[aria-label="Select break 3"]').click();
  await wait(()=>q('[aria-label="Adjust break 3"]:not([hidden])'));
  q('#category-apply').click();
  await wait(()=>counts()==='0,75,95,12,2');
  if(circles()!==before)throw Error('Reclassification moved the circles');
  return counts();
}

async function lessons(){
  const q=s=>document.querySelector('#connect-source '+s);
  q('[data-source=Textbook]').click();
  const tick=()=>new Promise(r=>setTimeout(r,40));
  await tick();
  const select=q('[aria-label="Language / 语言"]');
  const change=async lang=>{select.value=lang;select.dispatchEvent(new Event('change',{bubbles:true}));await tick()};
  await change('zh');
  const list=()=>Array.from(document.querySelectorAll('[data-key74]'));
  const entry=list().find(b=>b.textContent.includes('边调整圆形变形地图'));
  if(!entry||list().length!==161)throw Error('Missing Chinese lesson');
  entry.click();await tick();await change('en');
  if(!q('.co-detail').textContent.includes('Improve a circular cartogram')||list().length!==161)throw Error('Changed exercise');
  if(/[\u4e00-\u9fff]/.test(q('.lessons74').textContent.replace('简体中文','')))throw Error('Mixed tutorial languages');
  q('[data-source=File]').click();
}

async function cartEditor({toolbar,source=toolbar,drive,call}){
  const wait=async fn=>{
    for(let i=0;i<300;i++){
      const result=await fn();
      if(result)return result;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(String(fn));
  };
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await toolbar(()=>document.querySelector('[data-tool=OPEN]').click());
  await wait(()=>source(()=>!!document.querySelector('[data-source=Textbook]')));
  await source(lessons);
  await wait(()=>source(()=>!!document.querySelector('[data-sample=Ceara]')));
  await source(()=>document.querySelector('[data-sample=Ceara]').click());
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=cartogram]:enabled')));
  await toolbar(()=>document.querySelector('[data-tool=cartogram]').click());
  const first=await drive('study',cartControls,'map');
  const state=()=>call('geoda_workspace_state',{});
  const {epoch,windows}=await wait(async()=>{
    const s=await state();
    return s.windows.some(w=>w.options?.style==='custom:Custom1'&&w.ready)&&s;
  });
  const id=windows.find(w=>w.kind==='cartogram').id;
  const spec={epoch,field:'infra',title:'Infra',breaks:[.4,.6,.8,.9],colors:['#fffacd','#ffcc55','#e07939','#d04821','#834312']};
  const preview=await call('geoda_custom_breaks',{...spec,action:'preview'});
  if(preview.created||(await state()).mapStyles.includes(preview.style))throw Error('Preview changed the project');
  const {style}=await call('geoda_custom_breaks',{...spec,action:'create'});
  const {view}=await call('geoda_view_update',{epoch,id,style,fields:['housing','infra'],cartIterations:200});
  const second=view.summary.legend.map(l=>l.count).join();
  if(second!=='16,139,28,1,0'||view.summary.iterations!==200)throw Error('Wrong updated cartogram '+second);
  const {epoch:next}=await call('geoda_cartogram_save',{epoch,id,field:'INFRA_C'});
  const bins=[0,0,0,0,0];
  for(const offset of [0,100]){
    const {rows}=await call('geoda_table_read',{epoch:next,fields:['INFRA_C'],offset,limit:100});
    for(const r of rows)bins[Number(r.values[0])-1]++;
  }
  if(bins.join()!==second)throw Error('Saved category codes do not match');
  return {first,second,bins,iterations:view.summary.iterations,lessons:161};
}
module.exports={cartEditor};
