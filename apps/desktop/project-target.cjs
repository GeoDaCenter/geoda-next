// Session-only revision of a local .gda. Do not send paths to renderers or tools.
const fs=require('node:fs');
const path=require('node:path');
const {projectName}=require('../shared/project-files.cjs');
const conflict='Project changed, is in use or is not a regular GeoDa Next file. Save under a different name.';
function revision(file){
  const info=fs.lstatSync(file,{bigint:true,throwIfNoEntry:false});
  if(fs.lstatSync(file+'.wal',{throwIfNoEntry:false})||info&&!info.isFile())throw Error(conflict);
  return info?[info.dev,info.ino,info.size,info.mtimeNs,info.ctimeNs].join(':'):null;
}
function destination(file,opened){
  const stamp=revision(file);
  if(opened?.key===file&&opened.stamp!==stamp)throw Error(conflict);
  if(stamp){
    const handle=fs.openSync(file,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0));
    try{
      const bytes=Buffer.alloc(12);
      if(fs.readSync(handle,bytes)!==12||bytes.toString('ascii',8)!=='DUCK')throw Error(conflict);
    }finally{fs.closeSync(handle)}
  }
  return stamp;
}
function suggested(name,current){
  if(name==null&&current&&path.isAbsolute(current)&&/\.gda$/i.test(current))return current;
  return projectName(name)||projectName(current&&path.basename(current))||'Project.gda';
}
function publish(tmp,target,expected){
  // tmp is a synced sibling of target. Re-check after the potentially long
  // DuckDB encode/readback. A new file must never replace a late arrival.
  if(revision(target)!==expected)throw Error(conflict);
  if(expected===null)fs.linkSync(tmp,target);
  else fs.renameSync(tmp,target);
}
function explain(message,lang){
  return lang==='zh'&&message===conflict?'项目已更改、正在使用或不是常规 GeoDa Next 项目文件。请换一个文件名保存。':message;
}
module.exports={revision,destination,suggested,publish,explain};
