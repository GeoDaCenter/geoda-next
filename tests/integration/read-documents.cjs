const fs=require('node:fs'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {readTable}=require('../../apps/sql/import-tabular.ts');
const {kml}=require('../../apps/sql/import-kml.ts');
const {kml:serialize}=require('../../apps/shared/export-documents.ts');
async function check(folder){
  for(const host of ['desktop','web']){
    const {files,keys}=JSON.parse(fs.readFileSync(folder+'/'+host+'.json'));
    for(const name of ['Export212.kml','Export212.ods']){
      const bytes=Buffer.from(files[name],'base64'),file=folder+'/'+host+'-'+name;
      fs.writeFileSync(file,bytes);
      const info=JSON.parse(execFileSync('ogrinfo',['-al','-ro','-so','-json',file]));
      assert.equal(info.layers[0].featureCount,2);
      if(name.endsWith('kml')){
        const {features}=JSON.parse(kml(bytes).geojson);
        assert.deepEqual(features.map(f=>f.id),keys);
        assert.deepEqual(features.map(f=>[f.properties.Name,f.properties.count,f.properties.code]),
          [['A & B',7,'001'],['市中心',8,'002']]);
        assert.equal(features[0].geometry.coordinates[0],-87.65);
      }else{
        const table=await readTable([{name,bytes}],'Data');
        assert.equal(table.rows,2);
        assert.equal(table.types.code,'string');
        assert.match(table.csv,/"001"/);
        assert.match(table.csv,/市中心/);
        assert.match(table.csv,/A & B/);
      }
      console.log('PASS',host,name,info.driverShortName);
    }
  }
  const polygon={type:'MultiPolygon',coordinates:[[[[0,0],[3,0],[3,3],[0,0]],[[1,0.2],[2,0.4],[2,0.2],[1,0.2]]]]};
  const doc=serialize([{name:'key'},{name:'id'},{name:'x"&'}],[['键','001','sample']],[polygon]);
  const [f]=JSON.parse(kml(doc).geojson).features;
  assert.deepEqual(f,{type:'Feature',id:'键',properties:{id:'001','x"&':'sample'},geometry:polygon});
}
check(process.argv[2]).catch(error=>{console.error(error);process.exitCode=1});
