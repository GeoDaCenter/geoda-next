// Check transactional original project import, bundled data and .gdan recovery.
const assert=require('node:assert/strict');
const {join}=require('node:path');
const fs=require('node:fs');
const ref=require('../reference/legacy-classifications.json');
const {localAnalysis}=require('./local-analysis.cjs');
const out=process.argv[2],api=localAnalysis(out,'Ceara',ref);
const doc=fs.readFileSync('assets/demo/Ceara.geojson');
const field='sanitation',title='IBEU & Services';
const def={title,labels:['Very low','Low','Moderate','High','Very high'],
  colors:ref.colors.sequential[5],breaks:[.4,.6,.8,.9],boundary:'mixed'};
const classic={name:'Ceara',field,profiles:[def],active:0};
const open=opts=>api.send({op:'open',format:'geojson',name:'Web Features',sizes:[doc.length,0,0,0],classic:opts},doc);
open(classic);
api.send({op:'brush',brush:{owner:102,base:api.rev,mode:'replace',phase:'select',slots:[0,1]}});
const snapshot=api.send({op:'save'}).text;
const rejects=[{field:'unknown'},{name:'../data'},{active:1},{profiles:[]},{profiles:[def,def]},
  {profiles:[{...def,breaks:[.4,.4,.5,.8]}]},{profiles:[{...def,boundary:'upper'}]}];
for(const bad of rejects){
  assert.throws(()=>open({...classic,...bad}));
  assert.equal(api.send({op:'save'}).text,snapshot,'Invalid import replaced the current project');
}
api.open(Buffer.from(snapshot),'project');
const cases=api.check('project102',Object.fromEntries([field,'infra'].map(key=>[key,{
  model:'category_preview',options:{field:key,k:5,method:'custom:'+title,definition:def}
}])));
const classes=Object.fromEntries(Object.entries(cases).map(([key,v])=>[key,v.classes]));
fs.writeFileSync(join(out,'Ceara102.gda'),ref.xml);
api.write('project102',{fixture:ref.fixture,classes,rejected:rejects.length,title,
  chapter:'https://lanselin.github.io/introbook_vol1/customclassification.html#customprojectfile'});
