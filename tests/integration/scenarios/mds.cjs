// Volume II §3.2–3.3. Check unrotated V3, the two-dimensional plot and actual UI writes.
async function mds({menu,toolbar,call,drive,capture}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('MDS: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ItalyBanks');
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Clusters','mds');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=clusters]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=mds]')));
    await toolbar(()=>document.querySelector('[data-command=mds]').click());
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('.atool '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('article')?.innerText.slice(0,260));
    };
    async function set(s,v){
      const el=q(s);el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}));
      await wait(()=>q(s).value===v);
    }
    await wait(()=>q('[data-study-example]'));
    if(window.study&&q('h2').innerText!=='多维尺度分析设置')throw Error(q('h2').innerText);
    if(!q('[type=submit]').disabled||!q('[data-mds-distance]').disabled||!q('[data-mds-iterations]').disabled||
       !q('[data-mds-epsilon]').disabled||q('[data-mds-transform]').options.length!==6)throw Error('Default MDS state');
    q('[data-study-example]').click();
    await wait(()=>q('[data-variable="9"]'));
    q('[data-mds-power]').click();
    await wait(()=>!q('[data-mds-iterations]').disabled);
    await set('[data-mds-method]','smacof');
    await wait(()=>!q('[data-mds-epsilon]').disabled&&q('[data-mds-power]').disabled);
    await set('[data-mds-distance]','manhattan');
    await set('[data-mds-method]','classic');
    await wait(()=>q('[data-mds-distance]').value==='euclidean');
    q('form button[type=submit]').click();
    await wait(()=>q('[data-score-dialog][open]'));
    if(q('[data-mds-field="1"]').value!=='V2')throw Error('MDS field name');
    q('[data-mds-close]').click();
    await wait(()=>!q('[data-score-dialog]')&&q('[data-fit-stats]'));
    const label=q('[data-fit-stats]').textContent;
    const rect=q('[data-embedding-plot]').getBoundingClientRect();
    if(rect.height<330||rect.width<300)throw Error('Collapsed chart '+rect.width+'x'+rect.height);
    if(!label.includes('0.394')||!label.includes('0.804')||!label.includes('CAPRAT13'))throw Error('Fit '+label);
    const open=async page=>{
      q('[data-embedding-plot]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2}));
      await wait(()=>q('.lisa-actions:not([hidden])'));
      if(page){q('[data-submenu="'+page+'"]').click();await wait(()=>q('[data-back]'))}
    };
    await open();q('[data-embedding-menu]').click();
    await wait(()=>q('[data-embedding-modal]')?.open);
    q('[data-embedding-modal]').close();
    await open('View');q('[data-embedding-toggle=origin]').click();
    await wait(()=>!q('[data-origin]'));
    await open('Selection Shape');q('[data-embedding-shape=circle]').click();
    await wait(()=>q('[data-embedding-shape=circle]').checked);
    await open('Save & Export');
    q('[data-save-plot]').click();
    await wait(()=>q('.image-dimensions[open]'));
    const confirm=()=>q('.image-dimensions button[type=submit]').click();
    if(window.study)confirm();
    else{
      const create=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;
      let image;
      try{
        URL.createObjectURL=b=>{image=b;return create.call(URL,b)};
        HTMLAnchorElement.prototype.click=function(){};
        confirm();
        await wait(()=>image?.type==='image/png'&&image.size>2500);
      }finally{URL.createObjectURL=create;HTMLAnchorElement.prototype.click=click}
    }
  },'mds169');
  const fitted=async()=>(await state()).windows.find(w=>w.kind==='mds'&&w.ready);
  await wait(async()=>(await fitted())?.options.shape==='circle','save shape');
  const first=await fitted(),id=first.id;
  if(first.options.origin||Math.abs(first.summary.stress-.3940827362)>1e-8)throw Error(JSON.stringify(first));
  if(capture)await capture('mds');
  const {view}=await call('geoda_view_update',{epoch,id,dimensions:3,axes:[2,0],colorField:'REGCODE',showStats:false});
  if(view.summary.categories.length<2||view.options.showStats)throw Error('Categories');
  const row=(await call('geoda_analysis_rows',{epoch,id,limit:1})).rows[0];
  const saved=await call('geoda_embedding_save',{epoch,id,indices:[3,1],fields:['THIRD','FIRST'],reverse:[1]});
  const check=await call('geoda_table_read',{epoch:saved.epoch,fields:saved.fields,limit:1});
  const [v3,v1]=check.rows[0].values;
  if(Math.abs(v3-row.coordinates[0])>1e-10||Math.abs(v1+row.coordinates[1])>1e-10)throw Error('Axis order');
  return {stress:first.summary.stress,rank:first.summary.rank,shape:first.options.shape,categories:view.summary.categories.length,v3,v1};
}
module.exports={mds};
