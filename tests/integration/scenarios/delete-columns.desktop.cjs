const {Menu}=require('electron');
const {visit109}=require('./delete-columns.cjs');
module.exports=require('../desktop-textbook.mts').default(109,h=>visit109({...h,
  async menu(){Menu.getApplicationMenu().getMenuItemById('table-dropVariable').click();}
}));
