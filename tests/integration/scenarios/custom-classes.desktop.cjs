const textbook=require('../desktop-textbook.mts').default;
const {visitCustomClasses}=require('./custom-classes.cjs');
const {Menu}=require('electron');
const {popupTemplate}=require('../../../apps/shared/brush-menu.ts');
module.exports=args=>textbook(47,h=>visitCustomClasses({...h,
  // Build the same native menu without starting macOS's modal tracking loop.
  // The checkbox click dispatches the production 'map-options' IPC.
  async mapMenu(label){
    const mapStyle=args.getState().theme.mapStyle;
    const menu=Menu.buildFromTemplate(popupTemplate({map:true,mapStyle},id=>args.getToolbar().webContents.send('map-options',id)));
    const color=menu.items.find(item=>item.label==='Color').submenu;
    const item=[...menu.items,...color.items].find(item=>item.label===label);
    if(!item?.enabled)throw Error('Unavailable menu '+label);
    if(label==='Outlines Visible'&&color.getMenuItemById('map-boundary-option').enabled)
      throw Error('Boundary active with outlines');
    const old=String(item.checked);
    item.click();
    return old;
  }
}))(args);
