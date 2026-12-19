// Put tested practice inputs directly in the offline guide. No application
// API, network permission, file path or running development server is needed.
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const path=require('node:path');
const fs=require('node:fs');
const items=require('../apps/shared/practice.json');
function verifiedInput(name,batch){
    assert(/^[a-zA-Z0-9_-]+\.(gdan|gpkg|csv|ods|xlsx|dbf|shp|prj|zip|geojson|gda|tsv)$/.test(name),name);
    const base=path.join(__dirname,'../docs/next/results/book'+batch);
    const source=JSON.parse(fs.readFileSync(path.join(base,'book'+batch+'.json')));
    const bytes=fs.readFileSync(path.join(base,name));
    const sha256=crypto.createHash('sha256').update(bytes).digest('hex');
    assert(source.passed&&source.evidence[name]===sha256,'Unverified exercise data '+name);
    return {bytes,source,sha256};
}
module.exports=function practice(lessons){
  const data={};
  for(const [name,batch,chapters,menu,notes,companion] of items){
    if(name.endsWith('.gda')){
      assert(Object.hasOwn(require('../apps/shared/samples.json'),companion),'Missing practice layer');
    }
    assert(/^[a-zA-Z0-9_-]+\.(gdan|gpkg|csv|ods|xlsx|dbf|shp|prj|zip|geojson|gda|tsv)$/.test(name)&&!data[name],name);
    const {bytes,source,sha256}=verifiedInput(name,batch);
    for(const key of chapters){
      const lesson=lessons.find(c=>c.volume+'/'+c.chapter===key);
      assert(lesson&&source.checks[key],'Unknown exercise chapter '+key);
      (lesson.practice??=[]).push({name,menu,notes,sha256,size:bytes.length});
    }
    data[name]=require('node:zlib').gzipSync(bytes,{level:9}).toString('base64');
  }
  return data;
};
// Publish the same byte-verified inputs that appear in the offline guide.
// Keep developer-only reports and arbitrary source paths out of the app.
module.exports.publish=function publish(base){
  const target=path.join(base,'practice');
  fs.mkdirSync(target,{recursive:true});
  return items.map(([name,batch])=>{
    const {bytes}=verifiedInput(name,batch);
    fs.writeFileSync(path.join(target,name),bytes);
    return 'practice/'+name;
  });
};
