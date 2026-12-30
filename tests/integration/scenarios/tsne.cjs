async function tsne({menu,toolbar,call,drive,capture}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('t-SNE: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ItalyBanks');
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Clusters','tsne');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=clusters]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=tsne]')));
    await toolbar(()=>document.querySelector('[data-command=tsne]').click());
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('.atool '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('article')?.innerText.slice(0,260));
    };
    async function set(s,v){
      const el=q(s);Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
      await wait(()=>q(s).value===v);
    }
    await wait(()=>q('[data-study-example]'));
    if(!q('[data-local-fit]').parentElement.textContent.includes(window.study?'共同覆盖率':'Common Coverage Percentage')||
      !q('[data-mds-match]').parentElement.textContent.includes(window.study?'局部邻居匹配检验':'Local Neighbor Match Test'))
      throw Error('Diagnostics language');
    if(window.study&&q('h2').innerText!=='t-SNE 设置')throw Error(q('h2').innerText);
    if(!q('[type=submit]').disabled||q('[data-setting=iterations]').value!=='5000'||
      q('[data-setting=perplexity]').value!=='30'||q('[data-setting=transform]').options.length!==6)
      throw Error('Defaults');
    q('[data-study-example]').click();
    await wait(()=>q('[data-variable="9"]'));
    q('[data-seed-check]').click();
    await wait(()=>q('[data-seed-change]').disabled);
    q('[data-seed-check]').click();
    await wait(()=>!q('[data-seed-change]').disabled);
    await set('[data-setting=iterations]','300');
    q('[data-seed-change]').click();
    await wait(()=>q('[data-seed-dialog][open]'));
    await set('[data-setting=seed]','12345');
    q('[data-seed-ok]').click();
    await wait(()=>q('[data-seed-value]').textContent==='12345');
    await set('[data-category-input]','REGCODE');
    q('form button[type=submit]').click();
    await wait(()=>q('[data-iteration="300"]'));
    q('[data-trace] summary').click();
    await wait(()=>q('[data-error-step="250"] button'));
    q('[data-error-step="250"] button').click();
    await wait(()=>q('[data-iteration="250"]'));
    q('[data-mds-save]').click();
    await wait(()=>q('[data-score-dialog][open]'));
    if(!q('[data-score-dialog]').textContent.includes('250')||q('[data-mds-field="1"]').value!=='V2')throw Error('Save frame');
    q('[data-mds-close]').click();
    await set('[data-exact-iteration]','257');
    q('[data-go-iteration]').click();
    await wait(()=>q('[data-iteration="257"]')&&q('[data-fit-stats]'));
    if(!q('[data-fit-stats]').textContent.includes('257'))throw Error('Plot stats');
    const xy=q('[data-embedding-plot] [data-coordinate]').dataset.coordinate.split(',').map(v=>+Number(v).toPrecision(4)).join(', ');
    if(!q('[data-record]').textContent.endsWith(xy))throw Error('Row did not follow the displayed step');
    if(window.study&&!q('[data-final-cost]').parentElement.textContent.includes('无采样'))throw Error('Trace translation');
    q('[data-embedding-plot]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2}));
    await wait(()=>q('.lisa-actions:not([hidden])'));
    q('[data-submenu="View"]').click();await wait(()=>q('[data-back]'));
    q('[data-embedding-toggle=origin]').click();
    await wait(()=>!q('[data-origin]'));
    q('[data-embedding-plot]').scrollIntoView({block:'center'});
  },'tsne170');
  const fitted=async()=>(await state()).windows.find(w=>w.kind==='tsne'&&w.ready);
  await wait(async()=>(await fitted())?.options.origin===false,'sync step');
  const first=await fitted(),id=first.id;
  if(first.summary.captureIteration!==257||!Number.isFinite(first.summary.rank)||first.summary.categories.length<2)
    throw Error(JSON.stringify(first));
  if(capture)await capture('tsne');
  const row=async()=>(await call('geoda_analysis_rows',{epoch,id,limit:1})).rows[0].coordinates;
  const exact=await row();
  const {view}=await call('geoda_view_update',{epoch,id,captureIteration:250,shape:'line'});
  const at250=await row();
  if(view.summary.kl!==first.summary.kl||at250[0]===exact[0]||view.summary.captureIteration!==250)throw Error('Step mismatch');
  const saved=await call('geoda_embedding_save',{epoch,id,indices:[2,1],fields:['V2STEP','V1STEP']});
  const check=await call('geoda_table_read',{epoch:saved.epoch,fields:saved.fields,limit:1});
  const [v2,v1]=check.rows[0].values;
  if(Math.abs(v1-at250[0])>1e-10||Math.abs(v2-at250[1])>1e-10)throw Error('Frame write');
  return {kl:first.summary.kl,rank257:first.summary.rank,exact,at250,v2,v1};
}
module.exports={tsne};
