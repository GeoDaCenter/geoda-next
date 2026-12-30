const {Menu}=require('electron');
const fs=require('node:fs'),path=require('node:path');
const {visitGridExtent}=require('./grid-extent.cjs');
module.exports=require('../desktop-textbook.mts').default(77,h=>visitGridExtent({
  ...h,async grid(){Menu.getApplicationMenu().getMenuItemById('table-grid').click();},
  files:Object.fromEntries(['shp','prj'].map(ext=>[ext,
    fs.readFileSync(path.join(process.env.GEODA_RESULTS,'Chicago77.'+ext)).toString('base64')])),
}));
