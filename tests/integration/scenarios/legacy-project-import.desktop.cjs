const {visitLegacyProjectImport}=require('./legacy-project-import.cjs');
const fs=require('node:fs'),zlib=require('node:zlib');
module.exports=require('../desktop-textbook.mts').default(102,h=>visitLegacyProjectImport(h,
  zlib.gzipSync(fs.readFileSync(require('node:path').join(__dirname,'../../../assets/demo/Ceara.geojson'))).toString('base64')));
