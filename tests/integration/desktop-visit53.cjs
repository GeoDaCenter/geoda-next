const fs=require('node:fs');
const {visit53}=require('./visit53.cjs');
module.exports=require('./desktop-textbook.cjs')(53,h=>visit53({
  ...h,fixture:name=>fs.readFileSync('assets/demo/'+name+'.geojson','utf8'),
}));
