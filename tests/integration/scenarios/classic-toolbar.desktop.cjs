const {dialog,Menu}=require('electron');
const {visitClassicToolbar}=require('./classic-toolbar.cjs');
module.exports=async env=>require('../desktop-textbook.mts').default(31,async h=>{
  h.checkFileDialogs=async()=>{
    const menu=Menu.getApplicationMenu();
    const original=[dialog.showOpenDialog,dialog.showSaveDialog];
    const epoch=env.getState().epoch;
    let picker,save;
    try{
      dialog.showOpenDialog=async(_,opts)=>{picker=opts;return {canceled:true}};
      dialog.showSaveDialog=async(_,opts)=>{save=opts;return {canceled:true}};
      menu.getMenuItemById('file-project').click();
      await env.until(()=>picker,'project picker');
      if(picker.filters.length!==1||picker.filters[0].extensions.join()!=='gda,gdan')throw Error('Wrong project filter');
      await h.toolbar(()=>document.querySelector('[data-tool=SAVE]').click());
      await env.until(()=>save,'Save Project');
      if(!save.defaultPath.endsWith('.gda')||epoch!==env.getState().epoch)throw Error('Save or cancel changed the project');
    }finally{[dialog.showOpenDialog,dialog.showSaveDialog]=original}
  };
  h.sampleReady=async()=>{
    await env.until(()=>env.getState().rows===77,'sample');
    if(env.getTable())throw Error('Spatial sample opened Table');
  };
  h.checkTable=async()=>{
    await env.until(()=>env.getTable()?.isVisible()&&!env.getTable().webContents.isLoading(),'show table');
    env.getTable().close();
    await env.until(()=>!env.getTable(),'close table');
    await h.toolbar(()=>document.querySelector('[data-tool=TABLE]').click());
    await env.until(()=>env.getTable()?.isVisible()&&!env.getTable().webContents.isLoading(),'reopen table');
    await env.until(()=>h.table(()=>!!document.querySelector('tr[data-key="35"]')),'table ready');
  };
  return visitClassicToolbar(h);
})(env);
