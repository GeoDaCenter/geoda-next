const {app}=require('electron');
const path=require('node:path');
const run=require('../desktop-textbook.mts').default(128,require('./seed-preferences.cjs').visitSeedPreferences);
module.exports=async function(args){
  const dir=path.dirname(app.getPath('userData'));
  if(app.isPackaged||!process.argv.includes('--link-test')||
     !(dir===process.env.GEODA_TRIAL||path.basename(dir).startsWith('geoda-next-')))
    throw Error('Preferences lesson requires an isolated test profile.');
  return run(args);
};
