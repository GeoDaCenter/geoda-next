import {contextBridge, ipcRenderer as ipc, webUtils} from 'electron';
const bridge = {
  action:(name,epoch,base)=>ipc.send('action',name,epoch,base),
  theme:(epoch,settings)=>ipc.send('theme',epoch,settings),
  openStudy:()=>ipc.send('legend-action','categories'),
  onColors:callback=>ipc.on('neighbor-colors',()=>callback()),
  onSelection:callback=>ipc.on('stats',(_,state)=>callback(state)),
  projectInfo:epoch=>ipc.invoke('project-information',epoch),
  runAnalysis:(epoch,config)=>ipc.invoke('run-analysis',epoch,config),
  onProgress:callback=>ipc.on('analysis-progress',(_,v)=>callback(v)),
  onAnalysis:callback=>ipc.on('analysis',(_,report)=>callback(report)),
  spatial:(epoch,op)=>ipc.send('spatial',epoch,op),
  saveImage:options=>ipc.invoke('map-export',options),
  init:()=>ipc.invoke('dialog-init'),
  rememberLesson:index=>ipc.send('remember-lesson',index),
  resumeLesson:()=>ipc.invoke('resume-lesson'),
  close:()=>ipc.send('dialog-close'),
  browse:(epoch,type,pending)=>ipc.invoke('connect-browse',epoch,type,pending),
  file:(epoch,type,layer)=>ipc.send('action','OPEN',epoch,layer,type),
  drop:(file,epoch)=>ipc.send('open-drop',webUtils.getPathForFile(file),epoch),
  sample:(name,epoch)=>ipc.send('open-sample',name,epoch),
  practice:(name,epoch)=>/\.(?:gpkg|gda)$/.test(name)?
    ipc.invoke('practice-database',name,epoch):ipc.send('open-practice',name,epoch),
  recent:(epoch,action,id)=>ipc.invoke('recent-file',epoch,action,id),
  packageFile:(epoch,bytes,layer,kind)=>ipc.invoke('package45',epoch,bytes,layer,kind),
  readDatabase:(epoch,input)=>ipc.invoke('database-read',epoch,input),
  postgisTable:(epoch,bytes)=>ipc.invoke('web53',epoch,bytes,undefined,'postgisTable'),
  webFile:(epoch,bytes,classic)=>ipc.invoke('web53',epoch,bytes,classic),
  readSheet:sheet=>ipc.invoke('csv-sheet',sheet),
  confirmCsv:options=>ipc.send('csv-confirm',options),
  layer:(epoch,edit)=>ipc.send('layer',epoch,edit),
  copyImage:bytes=>ipc.invoke('copy-map-image',bytes),
  legendAction:(action,rank)=>ipc.send('legend-action',action,rank)
} satisfies Required<Pick<Window['geo'],
  'action' | 'theme' | 'openStudy' | 'onColors' | 'onSelection' |
  'projectInfo' | 'runAnalysis' | 'onProgress' | 'onAnalysis' | 'spatial' |
  'saveImage' | 'init' | 'rememberLesson' | 'resumeLesson' | 'close' |
  'browse' | 'file' | 'drop' | 'sample' | 'practice' |
  'recent' | 'packageFile' | 'readDatabase' | 'postgisTable' | 'webFile' |
  'readSheet' | 'confirmCsv' | 'layer' | 'copyImage' | 'legendAction'
>>;
contextBridge.exposeInMainWorld('geo', bridge);
