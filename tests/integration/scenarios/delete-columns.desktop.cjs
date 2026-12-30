const {Menu}=require('electron');
const {visitDeleteColumns}=require('./delete-columns.cjs');
module.exports=require('../desktop-textbook.mts').default(109,h=>visitDeleteColumns({...h,
  async menu(){Menu.getApplicationMenu().getMenuItemById('table-dropVariable').click();}
}));
