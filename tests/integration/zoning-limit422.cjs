const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const {createElement:h}=require('react');
const {renderToStaticMarkup:html}=require('react-dom/server');
const component={};
const {outputFiles}=buildSync({entryPoints:['apps/shared/Advanced.jsx'],
  platform:'node',bundle:true,format:'cjs',write:false,external:['react']});
require('node:vm').runInNewContext(outputFiles[0].text,{module:component,require});
const bound=1176.2192886896507;
const table=html(h(component.exports.RegionAudit,{
  result:{metrics:{sizes:[2],lowerSums:[1176.219]},groups:[{slots:[0,1]}]},
  params:{minSize:1,boundField:'p_PJOB10',bound},selected:new Set(),
  labelFor:()=> 'p_PJOB (2010)'
}));
assert(table.includes('≥ 1176.22')&&table.includes('title="'+bound+'"'));
assert(table.includes('data-pass="false"'));
assert.equal(require('../../apps/shared/plots.zh.json').Members,'成员数');
console.log('PASS bound display and full-precision check');
