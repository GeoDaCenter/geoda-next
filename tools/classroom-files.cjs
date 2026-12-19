// Put tested practice inputs directly in the offline guide. No application
// API, network permission, file path or running development server is needed.
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const path=require('node:path');
const fs=require('node:fs');
const items=[
  ['Join61.gdan',61,['1/3'],'File → Open','77 个社区和劫车记录。隐藏的测试层与缺失日期用于检查重复匹配和缺失值处理。'],
  ['Valid63.gdan',63,['2/12'],'File → Open','184 个市镇和八种分区结果，可用于分区对照和匹配。'],
  ['Chicago45.gpkg',45,['1/2','1/3'],'File → Open → Database','同一数据库内含两张空间表，分别有 33 和 44 个社区。'],
  ['Table57.gdan',57,['1/2','1/3'],'File → Open','1,412 条劫车记录、77 个社区，包含日期练习列、指示列和图层关联。'],
];
module.exports=function practice(lessons){
  const data={};
  for(const [name,batch,chapters,menu,notes] of items){
    assert(/^[a-zA-Z0-9_-]+\.(gdan|gpkg)$/.test(name)&&!data[name],name);
    const base=path.join(__dirname,'../docs/next/results/book'+batch);
    const source=JSON.parse(fs.readFileSync(path.join(base,'book'+batch+'.json')));
    const bytes=fs.readFileSync(path.join(base,name));
    const sha256=crypto.createHash('sha256').update(bytes).digest('hex');
    assert(source.passed&&source.evidence[name]===sha256,'Unverified exercise data '+name);
    for(const key of chapters){
      const lesson=lessons.find(c=>c.volume+'/'+c.chapter===key);
      assert(lesson&&source.checks[key],'Unknown exercise chapter '+key);
      (lesson.practice??=[]).push({name,menu,notes,sha256,size:bytes.length});
    }
    data[name]=require('node:zlib').gzipSync(bytes,{level:9}).toString('base64');
  }
  return data;
};
