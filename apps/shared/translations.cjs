// Only static UI strings belong here. Project fields, custom profiles and
// sample names pass through untouched, even if they match a dictionary key.
const maps=require('./maps.zh.json');
const plots=require('./plots.zh.json');

function plotZh(label){
  return Object.hasOwn(plots,label)?plots[label]:Object.hasOwn(maps,label)?maps[label]:label;
}
function menuText(t,id,label){
  if(id?.startsWith('map-profile-')||id?.startsWith('sample-'))return label;
  if(id==='file-new'&&t===plotZh)return t('File New');
  return t(label);
}
module.exports={plotZh,menuText};
