const assert=require('node:assert/strict');
const {localAnalysis}=require('./local-analysis.cjs');
const fixture='d22fafa06bcae23a08272cb20a2d5a06d75f6b86b54b05f78323757205a2ec6c';
const {run,check,write,rows}=localAnalysis(process.argv[2],'Ceara',{fixture});
const compare=(style,secondStyle)=>({model:'statmap',method:'compare',x:['housing','housing'],options:{style,secondStyle}});
const specs={equal:compare('geoquantile','geoequal'),natural:compare('geojenks','geoequal'),
  mixed:compare('box15','octiles'),old:compare('geoquantile'),
  histogram:{model:'distribution',options:{field:'housing',method:'histogram',bins:5}}};
const data=check('classification73',specs);
const {equal,natural,mixed,histogram,old}=data;
const counts=p=>p.legend.map(r=>r.count);
assert.deepEqual(counts(equal.left),[37,36,38,37,36]);
assert.deepEqual(counts(natural.left),[9,36,66,67,6]);
assert.deepEqual(old.left,old.right);
assert.deepEqual(equal.right,natural.right);
assert.equal(mixed.cells.length,6);
assert.equal(mixed.cells[0].length,8);
const grid={};
for(const [name,d] of Object.entries({equal,natural,mixed})){
  const matrix=d.cells.map(row=>row.map(cell=>cell.length));
  d.cells.forEach((row,i)=>row.forEach((cell,j)=>{
    const slots=rows.flatMap((_,slot)=>d.left.classes[slot]===i&&d.right.classes[slot]===j?[slot]:[]);
    assert.deepEqual(cell,slots);
  }));
  grid[name]={matrix,first:counts(d.left),second:counts(d.right)};
}
for(const [i,bin] of histogram.bins.entries()){
  const slots=rows.flatMap((_,s)=>equal.right.classes[s]===i?[s]:[]);
  assert.deepEqual(bin.slots.slice().sort((a,b)=>a-b),slots);
}
for(const v of ['',1,'other',false])assert.throws(()=>run(compare('geoquantile',v)),/classification/);
write('classification73',{fixture,grid,high:histogram.bins[4].slots.slice().sort((a,b)=>a-b)});
