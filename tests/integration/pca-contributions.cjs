// Render the analysis components as HTML in memory. No DOM or desktop process.
const {exercise,x}=require('./italy-banks.cjs');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const {join}=require('node:path');
const {writeFileSync}=require('node:fs');
const {renderToStaticMarkup}=require('react-dom/server');
const {createElement}=require('react');
const specs={
  pca:{model:'cluster_tool',method:'pca',x,options:{}},
  mds:{model:'cluster_tool',method:'mds',x,options:{algorithm:'classic',dimensions:3,match:'dimensions'}},
  data:{model:'data',geometry:true}
};
const {native:{pca,mds,data}}=exercise(specs);
const {outputFiles}=buildSync({
  stdin:{contents:"export * from './apps/shared/PrincipalComponents.tsx'; export * from './apps/shared/MultidimensionalScaling.tsx';",
    resolveDir:process.cwd()},
  platform:'node',bundle:true,format:'cjs',write:false,external:['react']
});
const component={};
require('node:vm').runInNewContext(outputFiles[0].text,{require,module:component});
const {contributors,ContributionPlot,reverseVertical,project3D,MdsResults}=component.exports;
const {top,bottom,columns}=contributors(data,x,pca);
const ids=Array.from(bottom,i=>data.keys[i]);
// Generated independently via double-precision NumPy SVD of the 2013 fields.
assert.deepEqual(ids,'30 217 262 67 434 212 71 404 430 213 181 224 18 402 293 13 303 72 158 225 281 68 245 211 232 263'.split(' '));
const fields=Array.from(top,c=>c.name);
assert.deepEqual(fields,['INTR_13','EQLN_13','CAPRAT13']);
const means=Array.from(columns,c=>bottom.reduce((s,i)=>s+c[i],0)/bottom.length);
[1.14963276,-.66599552,-.64010127].forEach((v,j)=>assert(Math.abs(means[j]-v)<1e-8));
const panel=renderToStaticMarkup(createElement(ContributionPlot,{fields:x,data,result:pca,index:0,selected:new Set(bottom)}));
assert.equal((panel.match(/data-contributor-slot=/g)||[]).length,261);
assert.equal((panel.match(/#ff6313/g)||[]).length,26);
for (const [i,[horizontal,vertical]] of reverseVertical(pca.coordinates).entries()) {
  assert.equal(horizontal,pca.coordinates[i][0]);
  assert.equal(vertical,-pca.coordinates[i][1]);
}
const rotated=project3D(mds,[90,0]);
for (const [i,[a,b]] of rotated.entries()){
  assert(Math.abs(a+mds.mds.third[i])<1e-12);
  assert.equal(b,mds.coordinates[i][1]);
}
const mdsPanel=renderToStaticMarkup(createElement(MdsResults,{result:mds,data,labelFor:field=>field,axes:[0,1],angles:[0,0]}));
for(const label of ['Dimension pair','REGCODE','Rotate horizontally','Save Connectivity to Table','Save Intersection'])
  assert(mdsPanel.includes(label),label);
if(process.argv[2]) writeFileSync(join(process.argv[2],'contributions17.json'),
  JSON.stringify({passed:true,host:'React static markup',source:'https://lanselin.github.io/introbook_vol2/vizpca.html',ids,fields,means},null,2)+'\n');
console.log('PASS Volume 2, 26 low PC1 scores, three standardized contributors, sign reflection, 3D rotation and intersection controls');
