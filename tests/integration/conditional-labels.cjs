// Only built-in box theme labels are localized. User-authored text is data.
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const output=buildSync({entryPoints:['apps/shared/BubbleSettings.tsx'],bundle:true,write:false,platform:'node',format:'cjs'}).outputFiles[0].text;
const entry={exports:{}};
new Function('module','exports','require',output)(entry,entry.exports,require);
const {legendSpec,formattedLabel}=entry.exports;
const zh=require('../../apps/shared/plots.zh.json');
const t=s=>zh[s]??s;
for(const [method,raw,expected] of [['box15','Lower outlier < -1.25','下侧离群点 < -1.25'],
  ['box30','Upper outlier > 2.75','上侧离群点 > 2.75'],['custom:test','Lower outlier','Lower outlier']]){
  const spec=legendSpec({theme:{method,legend:[{label:raw}]}},{displayDigits:2},'#ffffff',t);
  assert.equal(formattedLabel(spec,spec.theme.legend[0].label),expected);
}
import('../../apps/shared/multivariate-scenes.ts').then(({conditionTicks})=>{
  const axis={vertical:{theme:{legend:[{label:'A'},{label:'B'}]}},rows:[1,0]};
  assert.deepEqual(conditionTicks(axis,'vertical'),[{at:.5,label:'B'},{at:1.5,label:'A'}]);
  assert.deepEqual(conditionTicks({...axis,verticalDividers:[null]},'vertical'),[]);
  assert.deepEqual(conditionTicks({...axis,verticalDividers:[12.5]},'vertical'),[{at:1,label:'12.500'}]);
  console.log('PASS conditional labels, unique axis, gap and noninteger precision');
});
