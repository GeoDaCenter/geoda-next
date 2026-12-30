const fs=require('node:fs');
const {visitWebDataSources}=require('./web-data-sources.cjs');
module.exports=require('../desktop-textbook.mts').default(53,h=>visitWebDataSources({
  ...h,fixture:name=>fs.readFileSync('assets/demo/'+name+'.geojson','utf8'),
}));
