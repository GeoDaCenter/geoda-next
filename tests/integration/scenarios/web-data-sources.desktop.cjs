const fs=require('node:fs');
const {visit53}=require('./web-data-sources.cjs');
module.exports=require('../desktop-textbook.mts').default(53,h=>visit53({
  ...h,fixture:name=>fs.readFileSync('assets/demo/'+name+'.geojson','utf8'),
}));
