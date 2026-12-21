const {BrowserWindow}=require('electron');
function sourceWindow(){
  return BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('?dialog=connect'));
}
async function sourceReady(until){
  await until(()=>{
    const w=sourceWindow();
    return w?.isVisible()&&!w.webContents.isLoading()&&w.webContents.executeJavaScript('!!document.querySelector("#connect-source[open]")');
  },'Connect to Data Source window');
  return sourceWindow();
}
module.exports={sourceWindow,sourceReady};
