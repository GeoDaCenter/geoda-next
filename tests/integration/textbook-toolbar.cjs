// Overview variables moved to their own desktop dialog. Open it using the
// same map command as the user and wait for the workspace to accept both axes.
module.exports=({js,until,getToolbar,mapPanel,getState})=>async(fn,...args)=>{
  if(fn!==require('./scenarios/thematic-maps.cjs').selectMapAxes)return js(getToolbar(),fn,...args);
  mapPanel('overviewVariables');
  const win=await until(()=>require('electron').BrowserWindow.getAllWindows().find(w=>
    w.webContents.getURL().endsWith('?dialog=overview')&&w.isVisible()&&!w.webContents.isLoading()),'Overview variables');
  await until(()=>js(win,()=>!!document.querySelector('#theme-x')),'Overview axes');
  await js(win,fn,...args);
  const [x='sanitation',y='infra']=args;
  await until(()=>getState().theme.x===x&&getState().theme.y===y,'Overview axes '+x+' / '+y);
  win.close();
  await until(()=>win.isDestroyed(),'Close overview variables');
};
