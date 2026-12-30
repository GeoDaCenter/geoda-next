import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {allTools,registerWebMaps} from '../apps/shared/mapCommands.ts';
import {styles} from '../apps/shared/view-state.ts';
import {plotZh} from '../apps/shared/translations.ts';
import {createHash} from 'node:crypto';
import Textbook from './textbook.mts';
// Check the coverage index against current entry points. This tests routing
// and evidence references, not the accuracy or visual parity of the analyses.
const read=(file:string)=>fs.readFileSync(path.join(import.meta.dirname,'..',file),'utf8');
const audit=read('docs/next/classic-ui-audit.md');
const plan=read('docs/next/cheatsheet-plan.md').split('## 图标链接索引')[1]!;
const chapters=Textbook();
function toolbar(title:string,labels:string[],count:number){
  const body=audit.split('## '+title)[1]!.split('\n## ')[0]!;
  const entries=[...body.matchAll(/^\|(\d+)\|([^|]+)\|(.+)\|$/gm)];
  assert.equal(entries.length,count,title);
  assert.equal(labels.length,count,title);
  entries.forEach(([,n,label,notes],i)=>{
    assert(n&&label&&notes);
    assert.equal(+n,i+1);
    assert.equal(label.split(' / ')[0],labels[i]);
    assert(notes.trim(),label);
    assert.match(plotZh(labels[i]!),/\p{Script=Han}/u,'Missing Chinese tooltip for '+labels[i]);
  });
}
toolbar('主工具栏',[...read('apps/shared/ToolbarIcons.tsx').matchAll(/^ {2}\['[^']+','([^']+)',\w+Icon/gm)].map(m=>m[1]!),25);
toolbar('地图窗口工具栏',[...read('apps/shared/MapToolbar.tsx').matchAll(/\{(?:tool|mode)\('[^']+',\w+,'([^']+)'/g)].map(m=>m[1]!),10);
for(const [group,n] of [[19,19],[22,9]] as const){
  const positions=[...audit.matchAll(/^### (\d+)\.(\d+)\s/gm)].filter(m=>+m[1]! === group).map(m=>+m[2]!);
  assert.deepEqual(positions,Array.from({length:n},(_,i)=>i+1));
}

const tools=new Map<string,typeof allTools[number]["inputSchema"]>(allTools.map(t=>[t.name,t.inputSchema]));
assert.equal(tools.size,allTools.length);
const web=new Map<string,{required?:readonly string[]}>();
const unregister=registerWebMaps(()=>{throw Error('catalog only')},{
  registerTool:t=>{web.set(t.name,t.inputSchema)},unregisterTool:key=>web.delete(key)
});
for(const [name,schema] of tools)assert.deepEqual(web.get(name),schema,name);
assert.deepEqual([...web.keys()].filter(k=>!tools.has(k)),['geoda_map_window']);
// Keep the international reference synchronized with the actual registered tools.
const mapGuide=read('docs/next/map-tools.en.md');
const documented=[...mapGuide.matchAll(/^\| `(geoda_\w+)` \| ([^|]+) \|/gm)];
assert.deepEqual(documented.map(m=>m[1]!).sort(),[...web.keys()].sort(),'English tool list');
for(const [,name,cell] of documented){
  assert(name&&cell);
  const required=[...cell.matchAll(/`(\w+)`/g)].map(m=>m[1]!);
  assert.deepEqual(required.sort(),[...(web.get(name)!.required||[])].sort(),name+' required arguments');
}
const registered=web.size;
assert(unregister);
unregister();
assert.equal(web.size,0);

const props=tools.get('geoda_view_open')!.properties;
assert('kind' in props&&'facet' in props&&'method' in props&&'style' in props);
const view=props;
const kind=(name:string)=>assert(view.kind.enum.some(value=>value===name),'No view for '+name);
function route(id:string){
  if(styles.some(value=>value===id)){kind('mapView');assert(view.style);return}
  if(id==='timeEditor'){
    for(const action of ['group','period','seek','step'])assert(tools.has('geoda_time_'+action));
    return;
  }
  if(id==='map-conditional'||id.startsWith('conditional-')){
    kind('conditional');
    assert((view.facet.enum as readonly string[]).includes(id==='map-conditional'?'map':id.slice('conditional-'.length)),id);
    return;
  }
  if(id==='joins')return ['joinLocal','joinBi','joinCo'].forEach(kind);
  if(id==='constrained')return ['scmeans','makespatial'].forEach(kind);
  if(id==='dbscan30')assert(view.method.enum.includes('star'));
  kind(id);
}
const workbook=plan.split('\n').filter(line=>line.startsWith('| ['));
assert.equal(workbook.length,61);
for(const line of workbook){
  const ids=[...line.split('|')[2]!.matchAll(/`([^`]+)`/g)];
  assert(ids.length,line);
  ids.forEach(([,id])=>route(id!));
}
// Use the same verified report-to-section mapping as the classroom guide.
const linked=new Set<string>(),unlinked:string[]=[],topics:string[]=[],parents:string[]=[];
let exercises=0;
for(const [chapter,{sections,exercises:lessons}] of Object.entries(chapters)){
  const volume=chapter.split('/')[0];
  exercises+=lessons.length;
  for(const {number,reports,url} of sections){
    const id=volume+'/'+number;
    if(reports.length)linked.add(id);
    else {
      unlinked.push(id);
      if(url.includes('/topics-covered'))topics.push(id);
      else if(sections.some(s=>s.number.startsWith(number+'.')&&s.reports.length))parents.push(id);
    }
  }
}
const missing=unlinked.filter(id=>!topics.includes(id)&&!parents.includes(id));
assert.deepEqual(missing,[],'Unreferenced textbook sections without examples below them');
if(process.argv[2]){
  const file=(name:string)=>JSON.parse(fs.readFileSync(path.join(process.argv[2]!,name),'utf8'));
  const manifest=file('preview.json');
  assert.equal(manifest.chapters,Object.keys(chapters).length);
  assert.equal(manifest.exercises,exercises);
  const site=path.join(process.argv[2]!,'Web');
  const [build,assets]=fs.readFileSync(path.join(site,'offline.js'),'utf8').split('\n');
  assert.equal(build,'const BUILD_ID="'+manifest.webBuild+'";');
  const resources=JSON.parse(assets!.match(/^const ASSETS=(.+);$/)![1]!);
  const files=fs.readdirSync(site,{recursive:true,encoding:'utf8'}).filter(f=>fs.lstatSync(path.join(site,f)).isFile()&&f!=='offline.js');
  assert.equal(files.length,manifest.offlineResources);
  assert.deepEqual(files.sort(),Object.keys(resources).sort());
  for(const f of files)assert.equal(createHash('sha256').update(fs.readFileSync(path.join(site,f))).digest('hex'),resources[f],f);
  assert.deepEqual(file('tools.json'),JSON.parse(JSON.stringify(allTools)),'Packaged MCP catalog differs from checkout');
  const projects=fs.readdirSync(process.argv[2]).filter(f=>f.endsWith('.gda'));
  assert.equal(projects.length,18);
  const digests=projects.map(f=>createHash('sha256').update(fs.readFileSync(path.join(process.argv[2]!,f))).digest('hex'));
  const expected=Object.keys(manifest).filter(k=>k.endsWith('SHA256')).map(k=>manifest[k]);
  assert.deepEqual(digests.sort(),expected.sort(),'Project files do not match the release manifest');
  for(const filename of ['README.md','README.en.md']){
    const shipped=fs.readFileSync(path.join(process.argv[2]!,filename),'utf8');
    for(const name of projects)assert(shipped.includes(name),filename+' omits '+name);
  }
}
console.log(JSON.stringify({toolbar:25,map:10,clusters:19,localGroups:9,workbook:workbook.length,
  sharedTools:tools.size,webTools:registered,exercises,sections:linked.size+unlinked.length,cited:linked.size,
  overview:topics.length,parentsWithExamples:parents.length,missing},null,2));
