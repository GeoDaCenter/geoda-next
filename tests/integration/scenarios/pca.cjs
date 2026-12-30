// Volume II, Figures 2.4–2.6. Compare the UI and tool writes against fitted PC2.
async function pca({menu,toolbar,call,drive,capture}){
  const wait=async(f,label)=>{
    for(let i=0;i<480;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('PCA: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ItalyBanks');
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Clusters','pca');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=clusters]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=pca]')));
    await toolbar(()=>document.querySelector('[data-command=pca]').click());
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('.atool '+s);
    const wait=async f=>{
      for(let i=0;i<360;i++){if(f())return;await new Promise(r=>setTimeout(r,18))}
      throw Error(String(f)+' '+q('article')?.innerText.slice(0,220));
    };
    await wait(()=>q('[data-study-example]'));
    if(window.study&&q('h2').innerText!=='主成分分析设置')throw Error('Title '+q('h2').innerText);
    if(q('[data-variable]')||!q('[type=submit]').disabled||q('[data-pca-method]').value!=='SVD'||
       q('[data-pca-transform]').value!=='z'||q('[data-pca-transform]').options.length!==6)throw Error('Initial');
    q('[data-study-example]').click();
    await wait(()=>q('[data-variable="9"]'));
    q('[type=submit]').click();
    await wait(()=>q('[data-pca-count]')?.value==='7');
    q('[data-pca-summary]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('[data-summary-preview]'));
    q('[data-summary-preview]').click();
    await wait(()=>q('[data-pca-summary] textarea'));
    const preview=q('[data-pca-summary] textarea');
    const labels=window.study?['Kaiser 准则: 3','首次达到 95% 的成分数: 8']:['Kaiser criterion: 3','First count reaching 95%: 8'];
    if(!labels.every(label=>preview.value.includes(label)))throw Error('Summary');
    preview.nextElementSibling.click();
    const count=q('[data-pca-count]');count.value='2';count.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('[data-pca-save]')?.matches(':enabled'));
    q('[data-pca-save]').click();
    await wait(()=>q('[data-pca-dialog][open]'));
    q('[data-pca-include="0"]').click();
    await wait(()=>q('[data-pca-field="0"]').disabled);
    q('[data-pca-include="1"]').click();
    await wait(()=>q('[data-pca-apply]').disabled);
    q('[data-pca-include="1"]').click();
    await wait(()=>!q('[data-pca-apply]').disabled);
    const boxes=[...document.querySelectorAll('[data-pca-include]')];
    if(boxes[0].checked||!boxes[1].checked||boxes[1].getBoundingClientRect().top<=boxes[0].getBoundingClientRect().top)
      throw Error('PCA checkbox order');
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())));
  },'pca168');
  if(capture)await capture('pca-save');
  const view=(await state()).windows.find(w=>w.kind==='pca'&&w.ready);
  const {recommended,reaches95,eigenvalues,kaiser}=view.summary;
  if(recommended!==7||reaches95!==8||kaiser!==3||Math.abs(eigenvalues[0]-2.98675)>5e-6)throw Error('Banks');
  const expected=(await call('geoda_analysis_rows',{epoch,id:view.id,limit:1})).rows[0].coordinates[1];
  await drive('study',()=>document.querySelector('[data-pca-apply]').click(),'pca168');
  await wait(async()=>{try{return (await state()).columns?.includes('PC2')}catch{return false}},'Save PC2');
  const current=await state();
  if(current.columns.includes('PC1'))throw Error('Unexpected first component');
  const score=async(epoch,field)=>(await call('geoda_table_read',{epoch,fields:[field],limit:1})).rows[0].values[0];
  if(Math.abs(await score(current.epoch,'PC2')-expected)>1e-10)throw Error('Wrong PC2');
  const fit=await call('geoda_view_open',{epoch:current.epoch,kind:'pca',fields:view.fields,standardization:'mad',solver:'Eigen'});
  const id=fit.view.id;
  let rejected=false;
  try{await call('geoda_pca_save',{epoch:current.epoch,id,indices:[2,2],fields:['A','B']})}catch{rejected=true}
  if(!rejected)throw Error('Duplicate indices');
  const second=(await call('geoda_analysis_rows',{epoch:current.epoch,id,limit:1})).rows[0].coordinates[1];
  const written=await call('geoda_pca_save',{epoch:current.epoch,id,indices:[2],fields:['SECOND'],reverse:[2]});
  if(written.rows!==261||Math.abs(await score(written.epoch,'SECOND')+second)>1e-10)throw Error('Reversed PC2');
  return {recommended,reaches95,first:eigenvalues[0],kaiser,expected,second,rows:written.rows};
}
module.exports={pca};
