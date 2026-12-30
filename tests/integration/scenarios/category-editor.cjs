// Standalone menu path. Saving the preview must use its own variable and
// cuts even when the main map still displays another scheme.
async function editor(){
  const q=s=>document.querySelector('.category-editor '+s);
  const wait=async fn=>{
    for(let i=0;i<250;i++){
      if(fn())return;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error(String(fn)+' '+document.body.innerText.slice(-320));
  };
  const set=(selector,value)=>{
    const el=q(selector);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
  };
  const accept=()=>q('.cat-prompt .main-action').click();
  const until=()=>wait(()=>q('.cat-prompt[open] input'));
  await wait(()=>q('.cat-prompt[open] select'));
  set('.cat-prompt select','sanitation');
  accept();await until();
  if(!q('.cat-prompt input').value.includes('sanitation'))throw Error('Wrong initial field');
  set('.cat-prompt input','Test');accept();
  await wait(()=>q('#category-apply:enabled'));
  set('#category-k',5);
  await wait(()=>q('#category-break-3')&&q('#category-apply:enabled'));
  for(const [i,x] of [.4,.6,.8,.9].entries())set('#category-break-'+i,x);
  await wait(()=>q('.cat-bars').dataset.counts==='[0,75,95,12,2]'&&q('#category-apply:enabled'));
  const width=i=>q('[data-category="'+i+'"]').getBoundingClientRect().width;
  if(width(2)<1.7*width(4))throw Error('Check interval widths');
  q('#category-apply').click();
  await wait(()=>q('#category-rename:enabled'));
  q('#category-rename').click();await until();
  set('.cat-prompt input','Services');accept();
  await wait(()=>q('#category-apply:enabled'));
  q('#category-apply').click();
  await wait(()=>q('#category-profile').value==='Services'&&q('#category-apply:enabled'));
  q('#category-delete').click();
  await wait(()=>q('button.danger'));
  q('button.danger').previousElementSibling.click();
  set('#category-variable','infra');
  await wait(()=>q('.cat-bars').dataset.counts==='[16,139,28,1,0]'&&q('#category-to-table:enabled'));
  q('#category-to-table').click();await until();
  set('.cat-prompt input','PREVIEW_C');accept();
}
async function categories({menu,drive,call,toolbar}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Ceara');
  await menu('Map','map-custom-new');
  await drive('study',editor,'category');
  for(let i=0;i<250;i++){
    await new Promise(r=>setTimeout(r,30));
    let s;
    try{s=await call('geoda_workspace_state',{})}catch{continue}
    if(s.epoch===epoch)continue;
    if(!s.mapStyles.includes('custom:Services')||s.mapStyles.includes('custom:Test'))throw Error('Rename did not persist');
    const bins=[0,0,0,0,0];
    for(const offset of [0,100]){
      const {rows}=await call('geoda_table_read',{epoch:s.epoch,fields:['PREVIEW_C'],offset,limit:100});
      for(const r of rows)bins[Number(r.values[0])-1]++;
    }
    if(bins.join()!=='16,139,28,1,0')throw Error('Wrong preview output '+bins);
    return {bins,scheme:'Services'};
  }
  throw Error('Preview was not saved');
}
module.exports={categories};
