import {oneOf,finite,safeInteger,isInteger} from './guards.ts';
import {regionKinds,regionOptions} from './regionalViews.ts';
import {partitions,partitionOptions} from './clusterViews.ts';
type Options = Record<string,unknown>;
// Restore only typed inputs to the local algorithms, never serialized
// results, arbitrary model names, output field writes or executable actions.
function analysisOptions(kind: string,fields: string[],o: Options){
  if(regionKinds.includes(kind))return regionOptions(kind,fields,o);
  if(partitions.includes(kind))return partitionOptions(kind,fields,o);
  const ward=kind==='ward',heat=kind==='heat30',hdb=kind==='hdbscan30';
  if(fields.length>128||new Set(fields).size!==fields.length)return null;
  if(!oneOf(o.transform,['zscore','mad','raw','range','adjust','demean'])||
     !oneOf(o.distance,['euclidean','manhattan']))return null;
  const settings: Options={transform:o.transform,distance:o.distance};
  const bool=(keys: string[])=>{for(const k of keys)if(typeof o[k]==='boolean')settings[k]=o[k]};
  if(ward){
    if(!fields.length||!isInteger(o.k)||o.k<2||o.k>20||
       !oneOf(o.linkage,['ward','single','complete','average'])||
       !oneOf(o.order,['source','size'])||(o.linkage==='ward'&&o.distance!=='euclidean'))return null;
    bool(['explain','legacy_ward','dissimilarity']);
    if(oneOf(o.treeOrientation,['right','top']))settings.treeOrientation=o.treeOrientation;
    if(oneOf(o.hierarchyPage,['tree','summary','map']))settings.hierarchyPage=o.hierarchyPage;
    if(oneOf(o.shape,['rectangle','circle','line']))settings.shape=o.shape;
    if(typeof o.background==='string'&&/^#[0-9a-f]{6}$/i.test(o.background))settings.background=o.background;
    return {...settings,linkage:o.linkage,order:o.order,k:o.k};
  }
  if(!oneOf(o.source,['fields','points'])&&!(hdb&&o.source==='mds'&&fields.length>=2))return null;
  if((o.source==='points')!==!fields.length)return null;
  if(!hdb&&o.radius!==''&&(!finite(o.radius)||o.radius<0))return null;
  settings.source=o.source;
  if(!hdb)settings.radius=o.radius;
  if(o.source==='points'&&o.epsg!=null){
    if(!isInteger(o.epsg)||!(o.epsg===3857||o.epsg>=32601&&o.epsg<=32660||o.epsg>=32701&&o.epsg<=32760))return null;
    settings.epsg=o.epsg;
  }
  if(!heat){
    if(!hdb&&!oneOf(o.method,['dbscan','star']))return null;
    for(const key of ['minPts','minSize']){
      if(!safeInteger(o[key])||o[key]<1||o[key]>2_000_000)return null;
      settings[key]=o[key];
    }
    if(hdb){
      if(!isInteger(o.minSize)||o.minSize<2||!oneOf(o.selection,['leaf','eom'])||
         !finite(o.alpha)||o.alpha<.0001||o.alpha>100)return null;
      Object.assign(settings,{selection:o.selection,alpha:o.alpha});
      bool(['allowSingle','legacyScores']);
      if(o.tieOrder!==undefined){
        if(!oneOf(o.tieOrder,['current','classic']))return null;
        settings.tieOrder=o.tieOrder;
      }
      if(o.mapSpace!==undefined){
        if(!oneOf(o.mapSpace,['input','geography']))return null;
        settings.mapSpace=o.layer==='core'?'input':o.mapSpace;
      }
      if(oneOf(o.layer,['cluster','membership','outlier','core']))settings.layer=o.layer;
      if(oneOf(o.shape,['rectangle','circle','line']))settings.shape=o.shape;
      if(typeof o.background==='string'&&/^#[0-9a-f]{6}$/i.test(o.background))settings.background=o.background;
      if(oneOf(o.panel,['all','tree','condensed','summary','map','inspect']))settings.panel=o.panel;
      if(o.heatRadius!=null){
        if(!finite(o.heatRadius)||o.heatRadius<0)return null;
        settings.heatRadius=o.heatRadius;
      }
    }else{
      bool(['roles','graph']);
      if(oneOf(o.mapSpace,['input','geography']))settings.mapSpace=o.mapSpace;
      if(oneOf(o.panel,['summary','map','inspect'])||o.panel==='tree'&&o.method==='star')settings.panel=o.panel;
      if(oneOf(o.shape,['rectangle','circle','line']))settings.shape=o.shape;
      if(typeof o.background==='string'&&/^#[0-9a-f]{6}$/i.test(o.background))settings.background=o.background;
      return {...settings,method:o.method};
    }
  }
  bool(['single','show','top']);
  for(const k of hdb?['coreField']:['group','coreField'])if(typeof o[k]==='string'&&o[k].length<=1024)settings[k]=o[k];
  for(const k of ['color','stroke'])if(typeof o[k]==='string'&&/^#[0-9a-f]{6}$/i.test(o[k]))settings[k]=o[k];
  if(finite(o.opacity)&&o.opacity>=0&&o.opacity<=1)settings.opacity=o.opacity;
  return settings;
}

export {analysisOptions};
