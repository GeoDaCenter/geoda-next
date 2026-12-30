import fs from 'node:fs';
import path from 'node:path';

import mapInfo from '../shared/mapinfo208.ts';
export async function companions(file: string){
  const dir=path.dirname(file),base=path.parse(file).name.toLowerCase();
  const expected=mapInfo.required(mapInfo.suffix(file));
  const entries=(await fs.promises.readdir(dir,{withFileTypes:true})).filter(e=>
    e.isFile()&&path.parse(e.name).name.toLowerCase()===base&&expected.includes(mapInfo.suffix(e.name)));
  const files=mapInfo.group(entries);
  return files.map(e=>path.join(dir,e.name));
}

// Keep only regular files selected by the local picker/drop. Changes to
// inode, dates or Shapefile companions require a new explicit file choice.
export async function localSource(file: string){
  if(!path.isAbsolute(file))return;
  const stamp: string[]=[];
  async function add(name: string,required=true){
    try{
      const info=await fs.promises.lstat(name,{bigint:true});
      if(!info.isFile())return false;
      stamp.push([info.dev,info.ino,info.size,info.mtimeNs,info.ctimeNs].join(':'));
      return true;
    }catch(e){
      if(!required&&e instanceof Error&&'code' in e&&e.code==='ENOENT'){stamp.push('');return true;}
      return false;
    }
  }
  if(!await add(file))return;
  if(/\.shp$/i.test(file)){
    const stem=file.slice(0,-3);
    for(const ext of ['dbf','prj','cpg'])for(const suffix of [ext,ext.toUpperCase()])
      if(!await add(stem+suffix,false))return;
  }
  if(/\.(mif|mid|tab)$/i.test(file)){
    for(const name of await companions(file))if(name!==file&&!await add(name))return;
  }
  return {key:file,name:path.basename(file),stamp:stamp.join(';')};
}
export async function checkSource(source: {key: string; stamp: string}){
  const now=await localSource(source.key);
  if(!now||now.stamp!==source.stamp)
    throw Error('File unavailable or changed. Choose it again from File.');
  return now;
}
