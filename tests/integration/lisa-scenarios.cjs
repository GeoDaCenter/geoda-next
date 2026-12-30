const {lisaExercise,conditionalExercise,scopeExercise}=require('./lisa-map.cjs');
const {pairedExercise,ratesExercise,directionsExercise}=require('./lisa-pair.cjs');
async function coSetup(h,invoke){
  await h.load('Ceara',184);
  await h.open('colocation','Map');
  const result=await h.study(require('./unique-values-ui.cjs').driveUniqueValues,'match');
  const live=await invoke('geoda_workspace_state',{});
  const view=live.windows.find(w=>w.kind==='colocation'&&w.ready);
  if(view?.options.coOrder.join()!=='1,0,Others'||view.options.coColors.join()!=='#f0f0f0,#a6cee3,#1f78b4')
    throw Error('Legend swap not reflected in the saved view '+JSON.stringify(view));
  return result;
}
const lessons={chapterProjects:require('./chapter-means.cjs').projects,chapterMeans:require('./chapter-means.cjs').means,chapterRates:require('./chapter-means.cjs').rates,binHover:require('./rates-bins.cjs').hover,chapters67:require('./rates-bins.cjs').restore,ratesBins:require('./rates-bins.cjs').rates,histogramBins:require('./rates-bins.cjs').histogram,cartUnique:require('./cartogram-map.cjs').unique,cartRestore:require('./cartogram-map.cjs').restore,cartogram:require('./cartogram-map.cjs'),coSetup,coSources:require('./co-sources.cjs'),coLegend:require('./co-legend.cjs'),movieSeek:require('./movie-seek.cjs'),classicEdges:require('./classic-edges.cjs'),ratesNew:require('./rate-windows.cjs'),analyses:require('./study-analyses.cjs'),flow:require('./flow-study.cjs'),moreMenus:(h,invoke)=>require('./result-menus.cjs')(h,invoke,true),menus:require('./result-menus.cjs'),windows:require('./map-windows.cjs'),reference:require('./match-reference.cjs'),cores:require('./lisa-multi.cjs').cores,multi:require('./lisa-multi.cjs'),1:lisaExercise,conditional:conditionalExercise,scope:scopeExercise,
  pair:pairedExercise,rates:ratesExercise,directions:directionsExercise};
module.exports=name=>{
  if(!name||name==='0')return null;
  if(!Object.hasOwn(lessons,name))throw Error('Unknown LISA scenario '+name);
  return lessons[name];
};
