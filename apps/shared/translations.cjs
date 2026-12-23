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
// Output captions are composed by the originating analysis. Translate only
// static labels here so fields named "Map" or "Time" remain identifiable.
function studyTitle(item,labels,t){
  if(item.output?.title)return item.output.title;
  const view=item.settings??item.savedView;
  const kind=view?.kind??item.kind;
  const fields=view?.fields;
  const name=kind==='mapView'?'Map':kind==='movie'&&fields?.length!==2?'Animation':labels[kind];
  if(kind==='weights22'){
    const {weightsName,connectivity}=view?.options??{};
    const type={map:'Connectivity Map',graph:'Connectivity Graph',histogram:'Connectivity Histogram'}[connectivity];
    return weightsName&&type?t(type)+' · '+weightsName:t(name);
  }
  const axes=['mds','tsne'].includes(kind)&&item.summary?.axisLabels;
  const caption=(axes||fields||[]).join(' × ')||(view?.options?.source==='points'?t('Point coordinates'):'');
  return caption?t(name)+' · '+caption:t(name);
}
module.exports={plotZh,menuText,studyTitle};
