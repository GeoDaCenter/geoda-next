import {BrowserWindow} from 'electron';
function sourceWindow(){
  return BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('?dialog=connect'));
}
async function sourceReady(until:typeof import('../../tools/link.mts').until){
  await until(()=>{
    const w=sourceWindow();
    return w?.isVisible()&&!w.webContents.isLoading()&&w.webContents.executeJavaScript('!!document.querySelector("#connect-source[open]")');
  },'Connect to Data Source window');
  const source=sourceWindow();
  if(!source)throw Error('Connect window closed');
  return source;
}
export {sourceWindow,sourceReady};
