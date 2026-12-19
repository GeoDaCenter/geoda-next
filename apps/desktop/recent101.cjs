const fs=require('node:fs'),path=require('node:path');

// Keep only regular files selected by the local picker/drop. Changes to
// inode, dates or Shapefile companions require a new explicit file choice.
async function localSource(file){
  if(!path.isAbsolute(file))return;
  const stamp=[];
  async function add(name,required=true){
    try{
      const info=await fs.promises.lstat(name,{bigint:true});
      if(!info.isFile())return false;
      stamp.push([info.dev,info.ino,info.size,info.mtimeNs,info.ctimeNs].join(':'));
      return true;
    }catch(e){
      if(!required&&e.code==='ENOENT'){stamp.push('');return true;}
      return false;
    }
  }
  if(!await add(file))return;
  if(/\.shp$/i.test(file)){
    const stem=file.slice(0,-3);
    for(const ext of ['dbf','prj','cpg'])for(const suffix of [ext,ext.toUpperCase()])
      if(!await add(stem+suffix,false))return;
  }
  return {key:file,name:path.basename(file),stamp:stamp.join(';')};
}
async function checkSource(source){
  const now=await localSource(source.key);
  if(!now||now.stamp!==source.stamp)
    throw Error('File unavailable or changed. Choose it again from File.');
  return now;
}
module.exports={localSource,checkSource};
