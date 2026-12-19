// One ordered index for the offline student guide and the engineering ledger.
// A reference means that the named exercise was checked. It says nothing
// about other controls, parameters, or claims in the same section.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p)));
const sampleNames=read('apps/shared/samples.json');
const chapters=read('tests/lessons/catalog.json');
const topics=read('tests/lessons/sections.json');
const guides=read('apps/shared/textbook.json');
const code=(v,c)=>v+'/'+c;
const dir=path.join(__dirname,'../docs/next/results');
const workbook='docs/next/textbook.md';
function compile(){
  const lookup={},index={};
  for(const c of chapters){
    const key=code(c.volume,c.chapter);
    assert(!index[key],key);
    index[key]={sections:[],exercises:[]};
  }
  assert.equal(Object.keys(index).length,33);
  for(const [id,url] of Object.entries(topics)){
    const chapter=id.split('.')[0];
    assert(/^[12]\/[1-9]\d*(\.\d+)*$/.test(id)&&index[chapter],id);
    assert(/^[\w-]+\.html(#[\w.-]+)?$/.test(url),url);
    const item={number:id.slice(2),url:'https://lanselin.github.io/introbook_vol'+id[0]+'/'+url,reports:[]};
    lookup[id]=item;
    index[chapter].sections.push(item);
  }
  for(const [volume,n] of [['1',489],['2',209]]){
    const urls=Object.entries(lookup).filter(([k])=>k.startsWith(volume+'/')).map(([,v])=>v.url);
    assert.equal(urls.length,n);assert.equal(new Set(urls).size,n);
  }
  for(const folder of fs.readdirSync(dir).filter(s=>/^book\d+$/.test(s)).sort((a,b)=>Number(a.slice(4))-Number(b.slice(4)))){
    const source=read('docs/next/results/'+folder+'/'+folder+'.json');
    assert(source.passed===true && Object.keys(source.checks).length,folder);
    for(const [key,{sections}] of Object.entries(source.checks)){
      assert(index[key] && sections.length>0 && new Set(sections).size===sections.length,key);
      for(const id of sections){
        assert(id.split('.')[0]===key && lookup[id],folder+' / '+key+' / '+id);
        lookup[id].reports.push(folder);
      }
    }
  }
  const inputs=new Set(read('apps/shared/practice.json').map(row=>row[0]));
  for(const [key,sample,title,menu,steps,answer,caveat,files=[],ref] of guides){
    assert(Array.isArray(files)&&files.every(file=>inputs.has(file)),key+' invalid classroom input');
    for(const [name] of (menu+' '+steps+' '+(caveat||'')).matchAll(/\b[A-Za-z]+\d+\.(?:gdan|gpkg|xlsx|ods|dbf|csv|zip|geojson|gda|tsv)\b/g))
      if(inputs.has(name))assert(files.includes(name),key+' exercise needs '+name);
    const chapter=index[key];
    assert(chapter&&sampleNames[sample]&&title&&menu&&steps&&answer,'Incomplete exercise '+key);
    assert(!chapter.exercises.some(e=>e.title===title),title);
    assert(Number.isInteger(ref?.batch)&&Array.isArray(ref.sections)&&ref.sections.length&&
      new Set(ref.sections).size===ref.sections.length,title+' must reference verified sections');
    const sources=ref.sections.map(number=>{
      const item=chapter.sections.find(x=>x.number===number);
      assert(item?.reports.includes('book'+ref.batch),title+' has no matching report for '+key+' §'+number);
      return {number,url:item.url};
    });
    chapter.exercises.push({sample:sampleNames[sample],title,menu,steps,answer,caveat,sources,batch:ref.batch});
  }
  return index;
}
function markdown(index){
  const parts=Object.values(index).flatMap(c=>c.sections);
  const total=parts.filter(i=>i.reports.length).length;
  const title='# 两卷教材逐节验收索引';
  const lines=[title,'','由 `node tools/textbook.cjs write` 根据教材目录和已归档的验收报告生成。','',
    '共 '+parts.length+' 个目录编号，含章标题、理论内容和操作小节。其中 '+total+' 个在本轮验收报告中被明确引用。每个编号只计一次。','',
    '“有案例”表示至少一项操作或计算已接受检查。它只适用于对应样本、参数和步骤。不同算法或版本的差异列在各章。无报告编号可能涉及理论讨论、既有功能或待补工作。','',
    'Desktop 从 **Help → Classroom Exercises** 打开，Web 从 **Sample Data → Classroom Exercises** 打开。课堂练习中可按编号、数据名和菜单名查找。','',
    '日常检查使用 `npm run test:book:replay` 重读报告。使用 `npm run test:book` 重新计算，无需窗口。这两项均不启动压力测试。','',
    '| 卷与章 | 课堂案例 | 有案例的编号 / 本章编号 | 报告 |','|---|---|---:|---|'];
  const detail=[];
  const link=report=>'['+report+'](results/'+report+'/'+report+'.json)';
  for(const c of chapters){
    const key=code(c.volume,c.chapter);
    const {sections,exercises}=index[key];
    const title=exercises[0]?.title||c.title;
    const tested=sections.filter(t=>t.reports.length);
    const reports=[...new Set(tested.flatMap(t=>t.reports))];
    const anchor='v'+c.volume+'-c'+c.chapter;
    lines.push('| '+key+' | ['+title+'](#'+anchor+') | '+tested.length+' / '+sections.length+' | '+(reports.map(link).join(' · ')||'—')+' |');
    detail.push('','<a id="'+anchor+'"></a>','','## '+key+'　'+title,'');
    for(const t of exercises){
      detail.push('**'+t.sample+'　·　'+t.menu+'**','',t.steps,'',t.answer,'');
      detail.push(t.sources.map(s=>`[§${s.number}](${s.url})`).join(' · ')+'　'+link('book'+t.batch),'');
      if(t.caveat)detail.push('> '+t.caveat,'');
    }
    detail.push('| 教材原文 | 有案例的报告 |','|---|---|');
    for(const t of sections)detail.push('| ['+t.number+']('+t.url+') | '+(t.reports.map(link).join(' · ')||'—')+' |');
  }
  return lines.concat(detail).join('\n')+'\n';
}
// Gate scripts and archived batches must agree. A missing directory must
// fail replay rather than silently removing all checks for that visit.
function batches(){
  const ids=names=>names.map(s=>Number(s.match(/\d+/)[0])).sort((a,b)=>a-b);
  const all=ids(fs.readdirSync(__dirname).filter(s=>/^book\d+_gate\.py$/.test(s))).filter(n=>n>=17);
  assert.deepEqual(all,read('tests/lessons/batches.json'),'Missing or unexpected textbook gate');
  const recorded=ids(fs.readdirSync(dir).filter(s=>/^book\d+$/.test(s)));
  assert.deepEqual(recorded,all,'Missing or unexpected textbook results');
  return all;
}
function replay(){
  const {execFileSync}=require('node:child_process');
  for(const n of batches()){
    const stem='book'+n;
    execFileSync('python3',['-B',path.join(__dirname,stem+'_gate.py'),path.join(dir,stem),'require'],{stdio:'inherit'});
  }
}
module.exports=compile;
if(require.main===module){
  if(process.argv[2]==='batches'){
    console.log(batches().join(' '));
    return;
  }
  const index=compile();
  const output=markdown(index);
  const file=path.join(__dirname,'..',workbook);
  if(process.argv[2]==='write')fs.writeFileSync(file,output);
  else {
    assert(['check','replay'].includes(process.argv[2]),'use write, check, replay or batches');
    assert(output===fs.readFileSync(file,'utf8'),'Run node tools/textbook.cjs write after updating evidence');
  }
  if(process.argv[2]==='replay')replay();
  const anchors=Array.from(output.matchAll(/^\| \[[\d.]+\]\((https:\/\/lanselin\.github\.io\/introbook_vol[12]\/[^)]+)\)/gm),m=>m[1]);
  assert.equal(anchors.length,698);
  assert.deepEqual(anchors,Object.values(index).flatMap(ch=>ch.sections.map(s=>s.url)));
  console.log('PASS',output.split('\n')[4]);
}
