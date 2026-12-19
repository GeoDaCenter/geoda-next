const {dialog}=require('electron');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');

module.exports=async({studies,getToolbar,getTable,openFile,errors,getState,until})=>{
  const out=process.env.GEODA_RESULTS;
  const source=path.join(fs.mkdtempSync(path.join(out,'source-')),'观测.geojson');
  fs.writeFileSync(source,JSON.stringify({type:'FeatureCollection',features:Array.from({length:125},(_,i)=>({
    type:'Feature',id:'k'+i,properties:{amount:125-i,score:i/3,city:"Xi'an "+i,中文:'测试',missing:i||null},
    geometry:{type:'Point',coordinates:[i%10,Math.floor(i/10)]}
  }))}));
  const table=script=>getTable().webContents.executeJavaScript(script);
  const toolbar=script=>getToolbar().webContents.executeJavaScript(script);
  const check=async fn=>{
    if(errors.length)throw Error(JSON.stringify(errors));
    return fn();
  };
  const ready=async key=>table(`document.querySelector('table[aria-busy=false] tbody tr')?.dataset.key==='${key}'`);
  const click=selector=>table(`document.querySelector('${selector}').click()`);
  const pairs=[['amount','score'],['score','amount']];
  const scatter=()=>[...studies.views.values()].filter(v=>v.kind==='SCATTER'&&!v.win.isDestroyed());
  async function linked(){
    await until(async()=>{
      if(scatter().length!==2||studies.snapshot().length!==6)return false;
      for(const v of studies.views.values()){
        if(v.kind==='SCATTER')continue;
        if(v.win.webContents.isLoading())return false;
        const f=v.savedView.fields[0];
        const selector=v.kind==='mapView'?'svg[data-panel="'+f+'"] [data-selected=true]':'.d19[data-distribution="'+f+'"]';
        if(!await v.win.webContents.executeJavaScript(`!!document.querySelector('[data-study][data-count="1"] ${selector}')`))return false;
      }
      for(const [i,v] of scatter().entries()){
        const fields=await v.win.webContents.executeJavaScript(`(()=>{
          if(!document.querySelector('[data-study=SCATTER][data-count="1"] canvas')||document.querySelector('[data-variables40]'))return '';
          return ['X','Y'].map(a=>document.querySelector('select[aria-label="Scatter Plot '+a+'"]').value).join();
        })()`);
        if(fields!==pairs[i].join())return false;
      }
      return true;
    },'both linked scatter plots with independent variables');
  }
  const open=dialog.showOpenDialog,save=dialog.showSaveDialog;
  const savedFile=path.join(path.dirname(source),'saved.gda');
  const isolated=path.join(fs.mkdtempSync(path.join(out,'isolated-')),'moved.gda');
  try{
    if(process.env.GEODA_RETURN138==='1'){
      let input;
      dialog.showOpenDialog=async()=>({canceled:false,filePaths:[input]});
      async function browse(name,rows){
        input=path.join(out,name+'.gda');
        const epoch=getState().epoch;
        await toolbar("document.querySelector('#OPEN').click()");
        await toolbar("document.querySelector('[data-source=File]').click()");
        await toolbar("document.querySelector('#connect-file').click()");
        await until(()=>check(async()=>getState().epoch!==epoch&&getState().rows===rows&&
          await table("document.querySelector('tbody')?.dataset.epoch")===getState().epoch),'open '+name);
      }
      await browse('web138',125);
      assert.equal(getState().project.mapTool,'pan');
      await linked();
      await until(()=>table("document.querySelector('tr[aria-selected=true]')?.dataset.key==='k23'"),'returned selection');
      await browse('Chicago',1412);
      const state=getState();
      assert.equal(state.selected,207);
      assert.equal(state.project.layers[0].rows,77);
      await until(()=>fs.existsSync(path.join(process.env.GEODA_CAPTURE,'Map-207.png')),'restored map');
      await until(()=>table("!!document.querySelector('table[aria-busy=false] tbody tr')"),'restored rows');
      for(const [name,win] of [['table',getTable()],['toolbar',getToolbar()]])
        fs.writeFileSync(path.join(out,'Chicago-'+name+'.png'),(await win.webContents.capturePage()).toPNG());
      for(const name of ['Map','Histogram','Scatter'])
        fs.copyFileSync(path.join(process.env.GEODA_CAPTURE,name+'-207.png'),path.join(out,'Chicago-'+name+'.png'));
      console.log('PASS Web to desktop and Chicago linked workspace');
      return;
    }
    openFile(source,undefined,true);
    await until(()=>check(()=>ready('k0')),'open second layer');
    assert.equal(await toolbar("[...document.querySelectorAll('#theme-x,#theme-y')].some(el=>el.getClientRects().length)"),false);
    await click('[data-edit-type=amount]');
    await until(()=>table("!!document.querySelector('#variable-type')"),'type picker');
    await table(`(()=>{const s=document.querySelector('#variable-type');s.value='integer';s.dispatchEvent(new Event('change',{bubbles:true}))})()`);
    await click('#variable-apply');
    await until(()=>table("!document.querySelector('#variable-dialog')&&document.querySelector('[data-edit-type=amount]')?.textContent==='123'"),'integer column');
    const beforeInvalid=getState().epoch;
    await table(`document.querySelector('tbody tr td[data-cell-index="'+document.querySelector('[data-column=amount]').closest('th').dataset.fieldIndex+'"]').dispatchEvent(new MouseEvent('dblclick',{bubbles:true}))`);
    await until(()=>table("!!document.querySelector('[data-edit-cell]')"),'integer editor');
    await table(`(()=>{const el=document.querySelector('[data-edit-cell]');el.value='3.5';el.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))})()`);
    await until(()=>table("!!document.querySelector('.cell-problem[role=alert]')"),'integer rejects fraction');
    await table(`document.querySelector('[data-edit-cell]').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))`);
    await until(()=>table("!document.querySelector('[data-edit-cell]')&&!!document.querySelector('tbody tr[data-key=k0] td[title=\"125\"]')"),'unchanged value');
    assert.equal(getState().epoch,beforeInvalid);
    await table(`document.querySelector('tbody tr td[data-cell-index="'+document.querySelector('[data-column=city]').closest('th').dataset.fieldIndex+'"]').dispatchEvent(new MouseEvent('dblclick',{bubbles:true}))`);
    await until(()=>table("!!document.querySelector('[data-edit-cell]')"),'cell editor');
    await table(`(()=>{const el=document.querySelector('[data-edit-cell]');el.value='Edited';el.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))})()`);
    await until(()=>table("!!document.querySelector('tbody tr[data-key=k0] td[title=Edited]')"),'cell value');
    for(const pair of pairs){
      await toolbar("document.querySelector('[data-tool=SCATTER]').click()");
      await until(()=>scatter().length===pairs.indexOf(pair)+1,'new scatter window');
      const win=scatter().at(-1).win;
      const js=src=>win.webContents.executeJavaScript(src);
      await until(()=>!win.webContents.isLoading()&&js("!!document.querySelector('[data-variables40=SCATTER][open]')"),'choose X and Y');
      if(!pairs.indexOf(pair)){
        await js('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))');
        const frame=await win.webContents.capturePage();
        fs.writeFileSync(path.join(out,'scatter-settings.png'),frame.resize({width:950}).toPNG());
      }
      for(const [i,name] of pair.entries())await js(`(()=>{const el=document.querySelector('select[data-variable="${i}"]');el.value='${name}';el.dispatchEvent(new Event('change',{bubbles:true}))})()`);
      await js("document.querySelector('[data-variable-ok]').click()");
      await until(()=>studies.snapshot().some(v=>v.fields.join()===pair.join()),'scatter fields');
    }
    for(const [kind,selector,field] of [
      ['mapView','.map-fields select','amount'],['mapView','.map-fields select','score'],
      ['HISTOGRAM','.d19-modal select','missing'],['box','.d19-modal select','score']]){
      if(kind==='mapView')require('electron').Menu.getApplicationMenu().getMenuItemById('new-map').click();
      else await toolbar("document.querySelector('[data-tool="+kind+"]').click()");
      await until(()=>[...studies.views.values()].at(-1)?.kind===kind,'open '+kind);
      const win=[...studies.views.values()].at(-1).win;
      const js=src=>win.webContents.executeJavaScript(src);
      await until(()=>!win.webContents.isLoading()&&js("!!document.querySelector('"+selector+"')"),'choose '+kind);
      await js(`(()=>{const el=document.querySelector('${selector}');el.value='${field}';el.dispatchEvent(new Event('change',{bubbles:true}))})()`);
      await js("document.querySelector('"+selector+"').form.requestSubmit()");
      await until(()=>studies.snapshot().some(v=>v.kind===kind&&v.fields[0]===field),kind+' variable');
    }
    await click('[data-column=amount]');
    await until(()=>ready('k124'),'sort');
    await click('#next-page');
    await until(()=>ready('k24'),'second page');
    await click('tbody tr');
    await until(()=>getState().selected===1,'linked row');
    await linked();
    dialog.showSaveDialog=async(_,opts)=>{
      assert.equal(opts.defaultPath,'Project.gda');
      return {canceled:false,filePath:savedFile};
    };
    await toolbar("document.querySelector('#SAVE').click()");
    await until(()=>check(()=>fs.existsSync(savedFile)),'database saved');
    fs.renameSync(savedFile,isolated);
    fs.renameSync(source,source+'.offline');
    assert.equal(fs.readFileSync(isolated).toString('ascii',8,12),'DUCK');
    openFile(path.resolve('assets/demo/Guerry.geojson'));
    await until(()=>getState().rows===85,'reset');
    dialog.showOpenDialog=async(_,opts)=>{
      assert(opts.filters[0].extensions.includes('gda'));
      return {canceled:false,filePaths:[isolated]};
    };
    await toolbar("document.querySelector('#OPEN').click()");
    await toolbar("document.querySelector('[data-source=File]').click()");
    await toolbar("document.querySelector('#connect-file').click()");
    await until(()=>check(async()=>getState().rows===125&&await ready('k24')),'restore project');
    await linked();
    const {project,selected}=getState();
    assert.equal(project.layers.length,2);
    assert.equal(project.tableView.start,100);
    assert.equal(selected,1);
    assert.equal(await table("document.querySelector('tbody tr').getAttribute('aria-selected')"),'true');
    assert.deepEqual(fs.readdirSync(path.dirname(isolated)),['moved.gda']);
    fs.copyFileSync(isolated,path.join(out,'desktop138.gda'));
    fs.writeFileSync(path.join(out,'table138.png'),(await getTable().webContents.capturePage()).toPNG());
    fs.writeFileSync(path.join(out,'native-visit138.json'),JSON.stringify({passed:true,layers:project.layers.map(l=>l.rows),first:'k24',selected}));
    console.log('PASS Desktop standalone DuckDB project');
  }finally{dialog.showOpenDialog=open;dialog.showSaveDialog=save}
};
