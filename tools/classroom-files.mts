import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import rows from '../apps/shared/practice.json' with {type:'json'};
import SamplesData from '../apps/shared/samples.json' with {type:'json'};
import * as NodeZlib from 'node:zlib';
// Put tested practice inputs directly in the offline guide. No application
// API, network permission, file path or running development server is needed.
type PracticeFile=[string,number,string[],string,string,string?];
const items=rows as PracticeFile[];
type Lesson={volume:number;chapter:number;practice?:{name:string;menu:string;notes:string;sha256:string;size:number}[]};
function verifiedInput(name:string,batch:number){
    assert(/^[a-zA-Z0-9_-]+\.(gdan|gpkg|csv|ods|xlsx|dbf|shp|prj|zip|geojson|gda|tsv)$/.test(name),name);
    const base=path.join(import.meta.dirname,'../docs/next/results/book'+batch);
    const source=JSON.parse(fs.readFileSync(path.join(base,'book'+batch+'.json'),'utf8'));
    const bytes=fs.readFileSync(path.join(base,name));
    const sha256=crypto.createHash('sha256').update(bytes).digest('hex');
    assert(source.passed&&source.evidence[name]===sha256,'Unverified exercise data '+name);
    return {bytes,source,sha256};
}
export function practice(lessons:Lesson[]){
  const data:Record<string,string>={};
  for(const [name,batch,chapters,menu,notes,companion] of items){
    if(name.endsWith('.gda')){
      assert(companion&&Object.hasOwn(SamplesData,companion),'Missing practice layer');
    }
    assert(/^[a-zA-Z0-9_-]+\.(gdan|gpkg|csv|ods|xlsx|dbf|shp|prj|zip|geojson|gda|tsv)$/.test(name)&&!data[name],name);
    const {bytes,source,sha256}=verifiedInput(name,batch);
    for(const key of chapters){
      const lesson=lessons.find(c=>c.volume+'/'+c.chapter===key);
      assert(lesson&&source.checks[key],'Unknown exercise chapter '+key);
      (lesson.practice??=[]).push({name,menu,notes,sha256,size:bytes.length});
    }
    data[name]=NodeZlib.gzipSync(bytes,{level:9}).toString('base64');
  }
  return data;
};
// Publish the same byte-verified inputs that appear in the offline guide.
// Keep developer-only reports and arbitrary source paths out of the app.
export function publish(base:string){
  const target=path.join(base,'practice');
  fs.mkdirSync(target,{recursive:true});
  return items.map(([name,batch])=>{
    const {bytes}=verifiedInput(name,batch);
    fs.writeFileSync(path.join(target,name),bytes);
    return 'practice/'+name;
  });
};
