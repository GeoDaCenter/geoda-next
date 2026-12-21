const {contextBridge,ipcRenderer:ipc,webUtils}=require('electron');
contextBridge.exposeInMainWorld('geo',{
  init:()=>ipc.invoke('dialog-init'),
  close:()=>ipc.send('dialog-close'),
  file:(epoch,type)=>ipc.send('action','OPEN',epoch,null,type),
  drop:(file,epoch)=>ipc.send('open-drop',webUtils.getPathForFile(file),epoch),
  sample:(name,epoch)=>ipc.send('open-sample',name,epoch),
  practice:(name,epoch)=>/\.(?:gpkg|gda)$/.test(name)?
    ipc.invoke('practice-database',name,epoch):ipc.send('open-practice',name,epoch),
  recent:(epoch,action,id)=>ipc.invoke('recent-file',epoch,action,id),
  packageFile:(epoch,bytes,layer)=>ipc.invoke('package45',epoch,bytes,layer),
  webFile:(epoch,bytes,classic)=>ipc.invoke('web53',epoch,bytes,classic),
  readSheet:sheet=>ipc.invoke('csv-sheet',sheet),
  confirmCsv:options=>ipc.send('csv-confirm',options),
  layer:(epoch,edit)=>ipc.send('layer',epoch,edit),
  copyImage:bytes=>ipc.invoke('copy-map-image',bytes),
  legendAction:(action,rank)=>ipc.send('legend-action',action,rank)
});
