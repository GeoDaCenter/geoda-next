// Session-only revision of a local .gda. Do not send paths to renderers or tools.
import {plotText} from '../shared/translations.ts';
import fs from 'node:fs';
import path from 'node:path';
import {projectName} from '../shared/project-files.ts';
const conflict='Project changed, is in use or is not a regular GeoDa Next file. Save under a different name.';
export function revision(file: string){
  const info=fs.lstatSync(file,{bigint:true,throwIfNoEntry:false});
  if(fs.lstatSync(file+'.wal',{throwIfNoEntry:false})||info&&!info.isFile())throw Error(conflict);
  return info?[info.dev,info.ino,info.size,info.mtimeNs,info.ctimeNs].join(':'):null;
}
export function destination(file: string,opened?: {key: string; stamp: string|null}|null){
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
export function suggested(name?: string|null,current?: string|null){
  if(name==null&&current&&path.isAbsolute(current)&&/\.gda$/i.test(current))return current;
  return projectName(name)||projectName(current&&path.basename(current))||'Project.gda';
}
export function publish(tmp: string,target: string,expected: string|null){
  // tmp is a synced sibling of target. Re-check after the potentially long
  // DuckDB encode/readback. A new file must never replace a late arrival.
  if(revision(target)!==expected)throw Error(conflict);
  if(expected===null)fs.linkSync(tmp,target);
  else fs.renameSync(tmp,target);
}
export function explain(message: string,lang: string){
  return message===conflict?plotText(lang)(message):message;
}
