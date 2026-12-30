const fs=require('node:fs');
const path=require('node:path');
const {Menu}=require('electron');
const {visit45}=require('./database-layers.cjs');
module.exports=require('../desktop-textbook.mts').default(45,h=>visit45({
  ...h,pkg:fs.readFileSync(path.join(process.env.GEODA_RESULTS,'Chicago45.gpkg'),'base64'),
  merge:()=>Menu.getApplicationMenu().getMenuItemById('table-merge').click(),
}));
