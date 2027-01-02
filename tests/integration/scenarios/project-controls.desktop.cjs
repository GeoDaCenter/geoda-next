// Run with Electron as a standalone test entry, using a private profile and socket.
const {app,BrowserWindow,Menu,dialog}=require('electron');
const path=require('node:path'),fs=require('node:fs'),net=require('node:net');
const {controls}=require('./project-controls.cjs');
const tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'gda143-'));
app.setPath('userData',tmp);
process.env.GEODA_MAP_DIR=tmp;
process.argv.push('--map-mcp');
dialog.showErrorBox=(title,error)=>{throw Error(title+' '+error)};
// Run --phase525 --probe-layers with a window-probe build to inject winit
// right-clicks into this test's own renderer, without desktop-wide input.
let rightClickLayer;
if(process.argv.includes('--phase525')&&process.argv.includes('--probe-layers')){
  const cp=require('node:child_process'),spawn=cp.spawn;
  cp.spawn=(bin,...args)=>{
    const child=spawn(bin,...args);
    if(path.basename(bin).startsWith('geoda-winit'))rightClickLayer=which=>which==='CLOSED'
      ? !BrowserWindow.getAllWindows().some(w=>w.webContents.getURL().endsWith('?dialog=layerSettings'))
      : child.stdin.write('TEST_LAYERS_'+which+'\n');
    return child;
  };
}
require('../../../dist/desktop/main.cjs');
const call=(name,args)=>new Promise((resolve,reject)=>{
  const socket=net.connect(path.join(tmp,'map-'+process.pid+'.sock'));
  let text='';
  socket.setEncoding('utf8').on('error',reject).on('data',d=>text+=d).on('end',()=>{
    const {result,error}=JSON.parse(text);
    if(error)reject(Error(error));else resolve(result);
  });
  socket.write(JSON.stringify({name,args})+'\n');
});
const windowFor=page=>BrowserWindow.getAllWindows().find(w=>(w.webContents.getURL().endsWith('/'+page+'.html')||page==='table'&&w.webContents.getURL().endsWith('/table.html?dialog=grid')));
const csvWindow=()=>BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('?dialog=csv'));
const js=(w,fn)=>w.webContents.executeJavaScript('('+fn.toString()+')()');
async function run(){
  await app.whenReady();
  const cycles=process.argv.includes('--phase510')?require('../lesson-session.mts').cycles(process.env.GEODA_LESSON_CYCLES):0;
  const timeout=setTimeout(()=>{console.error('Controls timeout');app.exit(1)},55000+40000*cycles);
  const project=path.join(tmp,'project.gda');
  const roundTrip=process.argv.includes('--save-restore');
  const scenarios={'--rates':'rates','--spatial-tools':'spatial','--legend':'legend','--menus':'visit'};
  const scenario=scenarios[process.argv.find(arg=>Object.hasOwn(scenarios,arg))];
  const stage=process.argv.find(a=>/^--phase\d+$/.test(a));
  const special=stage==='--phase525'?require('./layer-tree.cjs').layerTree:
    stage==='--phase524'?require('./regression-isolates.cjs').regressionIsolates:
    stage==='--phase523'?require('./regional-islands.cjs').regionalIslands:
    stage==='--phase522'?require('./lisa-isolates.cjs').lisaIsolates:
    stage==='--phase521'?require('./moran-isolates.cjs').moranIsolates:
    stage==='--phase520'?require('./band-isolates.cjs').bandIsolates:
    stage==='--phase519'?require('./window-menu.cjs').windowMenu:
    stage==='--phase518'?require('./screen-layout.cjs').screenLayout:
    stage==='--phase517'?require('./bank-units.cjs').bankUnits:
    stage==='--phase516'?require('./coincident-density.cjs').coincidentDensity:
    stage==='--phase515'?require('./time-gaps-export.cjs').timeGapsExport:
    stage==='--phase514'?require('./merge-periods.cjs').mergePeriods:
    stage==='--phase513'?require('./cart-frame.cjs').cartFrame:
    stage==='--phase512'?require('./linked-scatter-style.cjs').linkedScatterStyle:
    stage==='--phase511'?require('./restore-connectivity.cjs').restoreConnectivity:
    stage==='--phase510'?h=>require('./switch-replay.cjs').switchReplay(h,cycles):
    stage==='--phase508'?require('./plot-opacity.cjs').plotOpacity:
    stage==='--phase507'?require('./transparency-profile.cjs').transparencyProfile:
    stage==='--phase506'?require('./independent-colors.cjs').independentColors:
    stage==='--phase505'?require('./map-heat.cjs').mapHeat:
    stage==='--phase504'?require('./map-shapes.cjs').mapShapes:
    stage==='--phase503'?require('./map-overlap.cjs').mapOverlap:
    stage==='--phase502'?require('./map-status.cjs').mapStatus:
    stage==='--phase501'?require('./chicago-map-brush.cjs').mapBrush:
    stage==='--phase500'?require('./nav-map.cjs').navMap:
    stage==='--phase499'?require('./map-layout.cjs').mapLayout:
    stage==='--phase498'?require('./cart-layout.cjs').cartLayout:
    stage==='--phase497'?require('./independent-alpha.cjs').independentAlpha:
    stage==='--phase496'?require('./map-alpha.cjs').mapAlpha:
    stage==='--phase495'?require('./connect-panel.cjs').connectPanel:
    stage==='--phase494'?require('./merge-csv.cjs').mergeCsv:
    stage==='--phase493'?require('./metadata-pg.cjs').metadataPg:
    stage==='--phase492'?require('./auto-stop.cjs').autoStop:
    stage==='--phase491'?require('./mixed-dates.cjs').mixedDates:
    stage==='--phase490'?require('./date-prefs.cjs').datePrefs:
    stage==='--phase489'?require('./sqlite-metadata.cjs').sqliteMetadata:
    stage==='--phase488'?require('./source-timeout.cjs').sourceTimeout:
    stage==='--phase486'?require('./sample-catalog.cjs').sampleCatalog:
    stage==='--phase480'?require('./csv-types.cjs').csvTypes:
    stage==='--phase479'?require('./table-defaults.cjs').tableDefaults:
    stage==='--phase478'?require('./menu-language.cjs').menuLanguage:
    stage==='--phase477'?require('./export-names.cjs').exportNames:
    stage==='--phase476'?require('./arrow-polygons.cjs').arrowPolygons:
    stage==='--phase475'?require('./overlay-folder.cjs').overlayFolder:
    stage==='--phase474'?require('./layer-version.cjs').layerVersion:
    stage==='--phase473'?require('./regression-lists.cjs').regressionLists:
    stage==='--phase472'?require('./average-periods.cjs').averagePeriods:
    stage==='--phase471'?require('./time-pair.cjs').timePair:
    stage==='--phase470'?require('./neighbor-match-output-options.cjs').matchOutputs:
    stage==='--phase469'?require('./sparse-join.cjs').sparseJoin:
    stage==='--phase468'?require('./join-inference.cjs').joinInference:
    stage==='--phase467'?require('./result-fields.cjs').resultFields:
    stage==='--phase466'?require('./inference-settings.cjs').inferenceSettings:
    stage==='--phase465'?require('./significance-bands.cjs').significanceBands:
    stage==='--phase464'?require('./distance-slider.cjs').distanceSlider:
    stage==='--phase463'?require('./moran-reference-distribution.cjs').reference:
    stage==='--phase462'?require('./cluster-window.cjs').clusterWindow:
    stage==='--phase461'?require('./zoning-report.cjs').zoningReport:
    stage==='--phase460'?require('./region-text.cjs').regionText:
    stage==='--phase459'?require('./repair-report.cjs').repairReport:
    stage==='--phase458'?require('./density-text.cjs').densityText:
    stage==='--phase457'?require('./tree-text.cjs').treeText:
    stage==='--phase456'?require('./summary-text.cjs').summaryText:
    stage==='--phase455'?require('./partition-report.cjs').partitionReport:
    stage==='--phase453'?require('./sne-log.cjs').sneLog:
    stage==='--phase452'?require('./mds-cube.cjs').mdsCube:
    stage==='--phase450'?require('./facet-image.cjs').facetImage:
    stage==='--phase449'?require('./plot-layout.cjs').plotLayout:
    stage==='--phase448'?require('./matrix-bitmap.cjs').matrixBitmap:
    stage==='--phase447'?require('./plot-size.cjs').plotSize:
    stage==='--phase446'?require('./category-image.cjs').categoryImage:
    stage==='--phase445'?require('./category-brush.cjs').categoryBrush:
    stage==='--phase444'?require('./category-frequency.cjs').frequency:
    stage==='--phase443'?require('./movie-ties.cjs').movieTies:
    stage==='--phase442'?require('./cart-clock.cjs').cartClock:
    stage==='--phase441'?env=>require('./rate-clock.cjs').rateClock(env,process.argv.includes('--menu-only')):
    stage==='--phase440'?require('./rate-periods.cjs').ratePeriods:
    stage==='--phase439'?require('./weight-periods.cjs').weightPeriods:
    stage==='--phase438'?require('./join-folder.cjs').joinFolder:
    stage==='--phase437'?require('./kml-grid.cjs').kmlGrid:
    stage==='--phase436'?require('./merge-package.cjs').mergePackage:
    stage==='--phase435'?require('./attribute-stack.cjs').attributeStack:
    stage==='--phase434'?require('./attribute-package.cjs').attributePackage:
    stage==='--phase433'?require('./package-tables.cjs').packageTables:
    stage==='--phase432'?require('./gdb-table.cjs').gdbTable:
    stage==='--phase431'?require('./regression-periods.cjs').regressionPeriods:
    stage==='--phase430'?require('./average-scale.cjs').averageScale:
    stage==='--phase429'?require('./correlation-clock.cjs').correlationClock:
    stage==='--phase428'?require('./match-periods.cjs').matchPeriods:
    stage==='--phase427'?require('./binary-periods.cjs').binaryPeriods:
    stage==='--phase426'?require('./sparse-lisa.cjs').sparseLisa:
    stage==='--phase425'?require('./distance-periods.cjs').distancePeriods:
    stage==='--phase424'?require('./moran-clock.cjs').moranClock:
    stage==='--phase423'?require('./indicator-periods.cjs').indicatorPeriods:
    stage==='--phase422'?require('./fractional-limits.cjs').fractionalLimits:
    stage==='--phase421'?require('./region-periods.cjs').regionPeriods:
    stage==='--phase420'?require('./density-time.cjs').densityTime:
    stage==='--phase419'?require('./weighted-hierarchy.cjs').weightedHierarchy:
    stage==='--phase418'?require('./centroid-setup.cjs').centroidSetup:
    stage==='--phase417'?require('./cluster-time.cjs').clusterTime:
    stage==='--phase416'?require('./sne-names.cjs').sneNames:
    stage==='--phase415'?require('./mds-names.cjs').mdsNames:
    stage==='--phase414'?require('./mds-scale.cjs').mdsScale:
    stage==='--phase413'?require('./mds-time.cjs').mdsTime:
    stage==='--phase412'?require('./pca-time.cjs').pcaTime:
    stage==='--phase411'?require('./condition-time.cjs').conditionTime:
    stage==='--phase410'?require('./parallel-time.cjs').parallelTime:
    stage==='--phase409'?require('./cube-time.cjs').cubeTime:
    stage==='--phase408'?require('./bubble-time.cjs').bubbleTime:
    stage==='--phase407'?require('./matrix-time.cjs').matrixTime:
    stage==='--phase406'?require('./sparse-axes.cjs').sparseAxes:
    stage==='--phase405'?require('./temporal-plots.cjs').temporalPlots:
    stage==='--phase404'?require('./sparse-breaks.cjs').sparseBreaks:
    stage==='--phase403'?require('./movie-gaps.cjs').movieGaps:
    stage==='--phase402'?require('./save-cart-selection.cjs').saveCartSelection:
    stage==='--phase401'?require('./reference-network.cjs').referenceNetwork:
    stage==='--phase400'?require('./reference-save.cjs').referenceSave:
    stage==='--phase399'?require('./rate-network.cjs').rateNetwork:
    stage==='--phase398'?require('./network-map.cjs').networkMap:
    stage==='--phase397'?require('./co-setup.cjs').coSetup:
    stage==='--phase396'?require('./smooth-text.cjs').smoothText:
    stage==='--phase395'?require('./rate-co.cjs').rateCo:
    stage==='--phase394'?require('./rate-custom.cjs').rateCustom:
    stage==='--phase393'?require('./polygon-tolerance.cjs').polygonTolerance:
    stage==='--phase392'?require('./block-weights.cjs').blockWeights:
    stage==='--phase391'?require('./add-weights-id.cjs').addWeightsId:
    stage==='--phase390'?require('./reference-grid.cjs').referenceGrid:
    stage==='--phase389'?require('./stack-save.cjs').stackSave:
    stage==='--phase388'?require('./merge-sqlite.cjs').mergeSqlite:
    stage==='--phase387'?require('./number-format.cjs').numberFormat:
    stage==='--phase386'?require('./asian-text.cjs').asianText:
    stage==='--phase385'?require('./lag-periods.cjs').lagPeriods:
    stage==='--phase384'?require('./replace-periods.cjs').replacePeriods:
    stage==='--phase383'?require('./classic-random.cjs').classicRandom:
    stage==='--phase382'?require('./series-special.cjs').seriesSpecial:
    stage==='--phase381'?require('./resave-project.cjs').resaveProject:
    stage==='--phase380'?require('./table-formats.cjs').tableFormats:
    stage==='--phase379'?require('./save-workspace.cjs').saveWorkspace:
    stage==='--phase378'?require('./project-details.cjs').projectDetails:
    stage==='--phase377'?require('./open-arrow.cjs').openArrow:
    stage==='--phase376'?require('./open-parquet.cjs').openParquet:
    stage==='--phase375'?require('./sqlite-tables.cjs').sqliteTables:
    stage==='--phase374'?require('./folder-kml.cjs').folderKml:
    stage==='--phase373'?require('./average-database.cjs').averageDatabase:
    stage==='--phase372'?require('./time-database.cjs').timeDatabase:
    stage==='--phase371'?require('./univariate-local-plot.cjs').localUniPlot:
    stage==='--phase370'?require('./maxp-candidates.cjs').maxpCandidates:
    stage==='--phase369'?require('./hundred-cells.cjs').hundredCells:
    stage==='--phase368'?require('./many-axes.cjs').manyAxes:
    stage==='--phase367'?require('./cube-camera.cjs').cubeCamera:
    stage==='--phase365'?require('./bubble-hits.cjs').bubbleHits:
    stage==='--phase364'?require('./bubble-scale.cjs').bubbleScale:
    stage==='--phase363'?require('./scatter-scale.cjs').scatterScale:
    stage==='--phase362'?require('./box-axes.cjs').boxAxes:
    stage==='--phase361'?require('./hist-axes.cjs').histAxes:
    stage==='--phase360'?require('./one-category.cjs').oneCategory:
    stage==='--phase359'?require('./category-slider.cjs').categorySlider:
    stage==='--phase358'?require('./category-natural.cjs').categoryNatural:
    stage==='--phase357'?require('./movie-control.cjs').movieControl:
    stage==='--phase356'?require('./cart-pair.cjs').cartPair:
    stage==='--phase355'?require('./cart-breaks.cjs').cartBreaks:
    stage==='--phase354'?require('./rate-variable.cjs').rateVariable:
    stage==='--phase353'?require('./revise-rate.cjs').reviseRate:
    stage==='--phase352'?require('./rate-breaks.cjs').rateBreaks:
    stage==='--phase351'?require('./primary-edges.cjs').primaryEdges:
    stage==='--phase350'?require('./natural-map.cjs').naturalMap:
    stage==='--phase349'?require('./class-outline.cjs').classOutline:
    stage==='--phase348'?require('./degree-save.cjs').degreeSave:
    stage==='--phase347'?require('./degree-image.cjs').degreeImage:
    stage==='--phase346'?require('./nav-weights.cjs').navWeights:
    stage==='--phase345'?require('./graph-styles.cjs').graphStyles:
    stage==='--phase344'?require('./connectivity-windows.cjs').connectivityWindows:
    stage==='--phase343'?require('./degrees.cjs').degrees:
    stage==='--phase342'?require('./aggregate-files.cjs').aggregateFiles:
    stage==='--phase341'?require('./dissolve-files.cjs').dissolveFiles:
    stage==='--phase339'?require('./empty-grid.cjs').emptyGrid:
    stage==='--phase338'?require('./generated-files.cjs').generatedFiles:
    stage==='--phase337'?require('./import-widths.cjs').importWidths:
    stage==='--phase336'?require('./dbf-widths.cjs').dbfWidths:
    stage==='--phase335'?require('./merge-web.cjs').mergeWeb:
    stage==='--phase334'?require('./merge-postgis.cjs').mergePostgis:
    stage==='--phase333'?require('./save-postgis.cjs').savePostgis:
    stage==='--phase332'?require('./postgis.cjs').postgis:
    stage==='--phase331'?require('./regression-report.cjs').runRegressionReport:
    stage==='--phase330'?require('./average-files.cjs').averageFiles:
    stage==='--phase329'?require('./averages-text.cjs').averagesText:
    stage==='--phase328'?require('./time-binary.cjs').timeBinary:
    stage==='--phase327'?require('./time-page.cjs').timePage:
    stage==='--phase326'?require('./time-blanks.cjs').timeBlanks:
    stage==='--phase325'?require('./time-gaps.cjs').timeGaps:
    stage==='--phase324'?require('./match-export.cjs').matchExport:
    stage==='--phase323'?require('./match-heat.cjs').matchHeat:
    stage==='--phase322'?require('./match-tree.cjs').matchTree:
    stage==='--phase321'?require('./match-outputs.cjs').matchOutputs:
    stage==='--phase320'?require('./match-shapes.cjs').matchShapes:
    stage==='--phase319'?require('./match-detail.cjs').matchDetail:
    stage==='--phase318'?require('./match-nav.cjs').matchNav:
    stage==='--phase317'?require('./quantile-grid.cjs').quantileGrid:
    stage==='--phase316'?require('./binary-lists.cjs').binaryLists:
    stage==='--phase315'?require('./multi-dates.cjs').multiDates:
    stage==='--phase314'?require('./timed-bi.cjs').timedBi:
    stage==='--phase313'?require('./cross-bi.cjs').crossBi:
    stage==='--phase312'?require('./timed-gi.cjs').timedGi:
    stage==='--phase311'?require('./timed-geary.cjs').timedGeary:
    stage==='--phase310'?require('./eb-lisa.cjs').ebLisa:
    stage==='--phase309'?require('./solo-diff.cjs').soloDiff:
    stage==='--phase308'?require('./linked-diff.cjs').linkedDiff:
    stage==='--phase307'?require('./diff-lisa.cjs').diffLisa:
    stage==='--phase306'?require('./timed-lisa.cjs').timedLisa:
    stage==='--phase305'?require('./text-lisa.cjs').textLisa:
    stage==='--phase304'?require('./custom-lisa.cjs').customLisa:
    stage==='--phase303'?require('./vertical-lisa.cjs').verticalLisa:
    stage==='--phase302'?require('./conditional-lisa-bins.cjs').conditionalBins:
    stage==='--phase301'?require('./conditional-lisa.cjs').conditionalLisa:
    stage==='--phase300'?require('./lisa-layout.cjs').lisaLayout:
    stage==='--phase299'?require('./lisa-appearance.cjs').lisaAppearance:
    stage==='--phase298'?require('./lisa-graph.cjs').lisaGraph:
    stage==='--phase297'?require('./transparent-map.cjs').transparentMap:
    stage==='--phase296'?require('./lisa-styles.cjs').lisaStyles:
    stage==='--phase295'?require('./lisa-layers.cjs').lisaLayers:
    stage==='--phase294'?require('./lisa-online.cjs').lisaOnline:
    stage==='--phase293'?require('./lisa-base.cjs').lisaBase:
    stage==='--phase292'?require('./lisa-nav.cjs').lisaNav:
    stage==='--phase291'?require('./lisa-adjust.cjs').lisaAdjust:
    stage==='--phase290'?require('./lisa-save.cjs').lisaSave:
    stage==='--phase289'?require('./lisa-scope.cjs').lisaScope:
    stage==='--phase288'?require('./linked-lisa.cjs').linkedLisa:
    stage==='--phase287'?require('./pair-image.cjs').pairImage:
    stage==='--phase286'?require('./pair-report.cjs').pairReport:
    stage==='--phase285'?require('./moran-labels.cjs').moranLabels:
    stage==='--phase284'?require('./moran-image.cjs').moranImage:
    stage==='--phase283'?require('./moran-save.cjs').moranSave:
    stage==='--phase282'?require('./cluster-validation-export.cjs').validationExport:
    stage==='--phase281'?require('./cluster-validation-log.cjs').validationLog:
    stage==='--phase280'?require('./repair-map.cjs').repairMap:
    stage==='--phase279'?require('./match-maps.cjs').matchMaps:
    stage==='--phase277'?require('./zone-maps.cjs').zoneMaps:
    stage==='--phase273'?require('./regional-maps.cjs').regionalMaps:
    stage==='--phase270'?require('./density-map.cjs').densityMap:
    stage==='--phase269'?require('./ward-map.cjs').wardMap:
    stage==='--phase267'?require('./medoid-maps.cjs').medoidMaps:
    stage==='--phase265'?require('./cluster-maps.cjs').clusterMap:
    stage==='--phase264'?require('./tsne-seed.cjs').tsneSeed:
    stage==='--phase263'?require('./tsne-interrupt.cjs').tsneInterrupt:
    stage==='--phase262'?require('./mds-neighbors.cjs').mdsNeighbors:
    stage==='--phase261'?require('./mds-image.cjs').mdsImage:
    stage==='--phase260'?require('./mds-selection.cjs').mdsSelection:
    stage==='--phase259'?require('./mds-kernel.cjs').mdsKernel:
    stage==='--phase258'?require('./mds-band.cjs').mdsBand:
    stage==='--phase257'?require('./pca-log.cjs').pcaLog:
    stage==='--phase256'?require('./eigen-score.cjs').eigenScore:
    stage==='--phase255'?require('./conditional-brush.cjs').conditionalBrush:
    stage==='--phase254'?require('./map-legend.cjs').mapLegend:
    stage==='--phase253'?require('./pcp-drag.cjs').pcpDrag:
    stage==='--phase252'?require('./switch-weights.cjs').switchWeights:
    stage==='--phase251'?require('./cube-links.cjs').cubeLinks:
    stage==='--phase250'?require('./trackball.cjs').trackball:
    stage==='--phase249'?require('./bubble-image.cjs').bubbleImage:
    stage==='--phase248'?require('./matrix-colors.cjs').matrixColors:
    stage==='--phase247'?require('./refresh-map.cjs').refreshMap:
    stage==='--phase246'?require('./base-options.cjs').baseOptions:
    stage==='--phase245'?require('./map-nav.cjs').mapNav:
    stage==='--phase244'?require('./layer-dialog.cjs').layerDialog:
    stage==='--phase243'?require('./add-layer.cjs').addLayer:
    stage==='--phase242'?require('./oaxaca-map-brush.cjs').mapBrush:
    stage==='--phase241'?require('./lag-axes.cjs').lagAxes:
    stage==='--phase240'?require('./time-boxes.cjs').timeBoxes:
    stage==='--phase239'?require('./text-bars.cjs').textBars:
    stage==='--phase238'?require('./hist-click.cjs').histClick:
    stage==='--phase237'?require('./category-time.cjs').categoryTime:
    stage==='--phase236'?require('./movie-time.cjs').movieTime:
    stage==='--phase235'?require('./cart-improve.cjs').cartImprove:
    stage==='--phase234'?require('./cart-brush.cjs').cartBrush:
    stage==='--phase233'?require('./text-groups.cjs').textGroups:
    stage==='--phase232'?require('./conditional-map.cjs').conditionalMap:
    stage==='--phase231'?require('./remove-weights.cjs').removeWeights:
    stage==='--phase230'?require('./weight-ops.cjs').weightOps:
    stage==='--phase229'?require('./kernel-weights.cjs').kernelWeights:
    stage==='--phase228'?require('./dissolve.cjs').dissolve:
    stage==='--phase227'?require('./spatial-join.cjs').spatialJoin:
    stage==='--phase226'?require('./shape-files.cjs').shapeFiles:
    stage==='--phase225'?require('./table-properties.cjs').tableProperties:
    stage==='--phase224'?require('./table-merge.cjs').tableMerge:
    stage==='--phase223'?require('./table-aggregate.cjs').tableAggregate:
    stage==='--phase222'?require('./table-encode.cjs').tableEncode:
    stage==='--phase221'?require('./date-parts.cjs').dateParts:
    stage==='--phase220'?require('./table-rates.cjs').tableRates:
    stage==='--phase219'?require('./calculate-spatial-lag.cjs').spatialLag:
    stage==='--phase218'?require('./pair-calculations.cjs').pair:
    stage==='--phase217'?require('./unary-calculations.cjs').unary:
    stage==='--phase216'?require('./special-calculations.cjs').special:
    stage==='--phase215'?require('./selection-save.cjs').selectionSave:
    stage==='--phase214'?require('./selection-tool.cjs').selectionTool:
    stage==='--phase213'?require('./vector-export.cjs').vectorExport:
    stage==='--phase212'?require('./documents.cjs').documents:
    stage==='--phase211'?require('./columnar.cjs').columnar:
    stage==='--phase210'?require('./save-selected.cjs').saveSelected:
    stage==='--phase209'?require('./gdb-open.cjs').gdbOpen:
    stage==='--phase208'?require('./map-info-open.cjs').mapInfoOpen:
    stage==='--phase207'?require('./sqlite-open.cjs').sqliteOpen:
    stage==='--phase206'?require('./excel-open.cjs').excelOpen:
    stage==='--phase205'?require('./kml-open.cjs').kmlOpen:
    stage==='--phase204'?require('./public-sources.cjs').publicSources:
    stage==='--phase203'?require('./classic-regression.cjs').classicFit:
    stage==='--phase202'?require('./averages-chart.cjs').averagesChart:
    stage==='--phase201'?require('./time-groups.cjs').timeGroups:
    stage==='--phase200'?require('./time-player.cjs').player:
    stage==='--phase199'?require('./neighbor-maps.cjs').neighborMaps:
    stage==='--phase198'?require('./quantile-maps.cjs').quantileMaps:
    stage==='--phase197'?require('./join-count-maps.cjs').joinMaps:
    stage==='--phase196'?require('./multivariate-geary.cjs').multiGeary:
    stage==='--phase195'?require('./bivariate-lisa.cjs').biLisa:
    stage==='--phase194'?require('./getis-maps.cjs').getisMaps:
    stage==='--phase193'?require('./geary.cjs').geary:
    stage==='--phase192'?require('./local-variants.cjs').localVariants:
    stage==='--phase191'?require('./textbook-lisa.cjs').bookLISA:
    stage==='--phase190'?require('./local-moran.cjs').localMoran:
    stage==='--phase189'?require('./distance-plot.cjs').distplot:
    stage==='--phase188'?require('./correlogram.cjs').correlogram:
    stage==='--phase187'?require('./moran.cjs').moran:
    stage==='--phase186'?require('./cluster-validation.cjs').runClusterValidation:
    stage==='--phase185'?require('./make-spatial.cjs').makespatial:
    stage==='--phase184'?require('./cluster-match.cjs').runClusterMatch:
    stage==='--phase183'?require('./maxp.cjs').maxp:
    stage==='--phase182'?require('./azp.cjs').azp:
    stage==='--phase181'?require('./redcap.cjs').redcap:
    stage==='--phase180'?require('./skater.cjs').skater:
    stage==='--phase179'?require('./spatial-hierarchy.cjs').schc:
    stage==='--phase178'?require('./spatial-kmeans.cjs').scmeans:
    stage==='--phase177'?require('./hdbscan.cjs').hdb:
    stage==='--phase176'?require('./density-clustering.cjs').density:
    stage==='--phase175'?require('./ward-clustering.cjs').ward:
    stage==='--phase174'?require('./spectral.cjs').spectral:
    stage==='--phase173'?require('./pam.cjs').pam:
    stage==='--phase172'?require('./kmedians.cjs').medians:
    stage==='--phase171'?require('./kmeans.cjs').means:
    stage==='--phase170'?require('./tsne.cjs').tsne:
    stage==='--phase169'?require('./mds.cjs').mds:
    stage==='--phase168'?require('./pca.cjs').pca:
    stage==='--phase167'?require('./conditional-plots.cjs').conditional:
    stage==='--phase166'?require('./parallel-coordinates-plot.cjs').pcp:
    stage==='--phase165'?require('./scatter-plot-3d.cjs').cube:
    stage==='--phase164'?require('./bubble-chart.cjs').bubble:
    stage==='--phase163'?require('./scatter-plot-matrix.cjs').matrix:
    process.argv.includes('--appearance')?require('./appearance.cjs').appearance:
    process.argv.includes('--toolbar-hd')?require('../desktop-toolbar-hd.cjs').desktopToolbar:
    process.argv.includes('--classic-plots')?require('./classic-plots.cjs').plots:
    process.argv.includes('--map-locale')?require('./map-locale.cjs').mapLocale:
    process.argv.includes('--cartogram-output')?require('./cartogram-output.cjs').cartOutput:
    process.argv.includes('--cartogram-editor')?require('./cartogram-editor.cjs').cartEditor:
    process.argv.includes('--categories')?require('./category-editor.cjs').categories:
    process.argv.includes('--animation')?require('./map-animation.cjs').animation:null;
  const visit=special??(scenario?require('./classic-menus.cjs')[scenario]:roundTrip?require('./project-round-trip.cjs').roundTrip:controls);
  const output=path.join(tmp,stage==='--phase448'?'matrix.bmp':'cartogram.png');
  const plots=stage==='--phase450'||stage==='--phase449'||stage==='--phase448'||stage==='--phase447'||stage==='--phase446'||stage==='--phase347'||stage==='--phase324'||stage==='--phase300'||stage==='--phase287'||stage==='--phase285'||stage==='--phase261'||stage==='--phase238'||stage==='--phase181'||stage==='--phase171'||stage==='--phase169'||stage==='--phase167'||stage==='--phase166'||stage==='--phase165'||stage==='--phase164'||stage==='--phase163'||process.argv.includes('--classic-plots');
  if(plots||process.argv.includes('--cartogram-output'))dialog.showSaveDialog=async()=>({canceled:false,filePath:output});
  const result=await visit({call,
    ...(process.argv.includes('--probe-layers')?{rightClickLayer:which=>rightClickLayer(which)}:{}),
    ...(stage==='--phase286'?{pairFile:require('../pair-export.cjs')}:{}),
    menuItems(ids){
      const menu=Menu.getApplicationMenu();
      return ids.map(id=>{
        const item=menu.getMenuItemById(id);
        return [id,item?.label,item?.enabled];
      });
    },
    menu(_,id){Menu.getApplicationMenu().getMenuItemById(id).click()},
    async studyById(id,fn,args,size){
      const win=BrowserWindow.getAllWindows().find(w=>w.webContents.id===Number(id.split('/').at(-1)));
      if(!win?.isVisible()||!win.webContents.getURL().endsWith('/study.html'))throw Error('Missing study '+id);
      if(size)win.setContentSize(...size);
      return win.webContents.executeJavaScript('('+fn.toString()+')('+JSON.stringify(args)+')');
    },
    async clipboardProbe(copy,expected=2){
      const clipboard=require('electron').clipboard, original=clipboard.writeImage;
      const images=[],win=windowFor('study');
      try{
        clipboard.writeImage=image=>{
          const {width,height}=image.getSize();
          if(image.isEmpty()||image.toPNG().length<1024)throw Error('Empty native PNG');
          images.push([width,height]);
        };
        win.focus();
        await copy();
        for(let i=0;i<180&&images.length<expected;i++)await new Promise(r=>setTimeout(r,20));
        if(images.length!==expected)throw Error('Clipboard '+images.length+' '+await js(win,()=>document.querySelector('[role=alert]')?.textContent));
        return images;
      }finally{clipboard.writeImage=original}
    },
    async drive(page,fn,step){
      // With no project open the grid lives in the standalone tools window.
      if(stage==='--phase437'&&page==='table')
        return windowFor('table').webContents.executeJavaScript('('+fn.toString()+')('+JSON.stringify(step)+')');
      for(let i=0;i<250;i++){
        // A separately rendered reference map may be newer than its source.
        if(step==='smoothText396:local'||step==='lisaIsolates522'){
          const selector=step==='lisaIsolates522'?'[data-lisa-neighborless="6"]':'[data-study=spatialrate] [data-pair124]';
          for(const win of BrowserWindow.getAllWindows()){
            if(win.webContents.getURL().endsWith('/study.html')&&!win.webContents.isLoading()&&
              await win.webContents.executeJavaScript('!!document.querySelector('+JSON.stringify(selector)+')'))
              return js(win,fn);
          }
          await new Promise(r=>setTimeout(r,20));
          continue;
        }
        const w=BrowserWindow.getAllWindows().filter(w=>w.webContents.getURL().endsWith(['basemap','layerSettings','layers','image','preferences'].includes(page)?'?dialog='+page:'/'+page+'.html')).sort((a,b)=>b.id-a.id)[0];
        if(w&&!w.webContents.isLoading()&&(page==='table'||await w.webContents.executeJavaScript("!!document.querySelector("+JSON.stringify(({centers525:'.geometry-view',bubble164:'.m20[data-explore=bubble]',cube165:'.m20[data-explore="3d"]',pcp166:'.m20[data-explore=pcp]',conditional167:'.m20[data-explore=conditional]',pca168:'.atool[data-chapter="2.02"]',mds169:'.atool [data-mds-method]',tsne170:'[data-study=tsne] .atool',means171:'.gdn-models',medians172:'.gdn-models',pam173:'[data-study=pam] .atool',spectral174:'[data-study=spectral] .atool',ward175:'.gdn-models',density176:'[data-study=dbscan30]',hdb177:'[data-study=hdbscan30]',scmeans178:'[data-study=scmeans]',schc179:'[data-study=schc]',skater180:'[data-study=skater]',redcap181:'[data-study=redcap]',azp182:'[data-study=azp]',maxp183:'[data-study=maxp]',match22184:'[data-study=match22]',makespatial185:'[data-study=makespatial]',validity22186:'[data-study=validity22]',moran187:'[data-study=moran]',correlogram188:'[data-study=spatialCorrelogram]',distplot189:'[data-study=distanceScatter]',localMoran190:'[data-study=lisa26]',bookLISA191:'[data-study=lisa26]',localVariants192:'[data-study=medianLocal]',geary193:'[data-study=gearyLocal]',getisMaps194:'[data-study=getis]',biLisa195:'[data-study=localBi]',parallel196:'[data-linked-parallel]',multiGeary196:'[data-study=gearyMulti]',joinMaps197:'[data-study=joinLocal]',quantileMaps198:'[data-study=quantileMulti]',neighborMaps199:'[data-study=neighborMatch]',player200:'[data-study=timePlayer]',timeGroups201:'[data-study=timeEditor]',averagesChart202:'[data-study=averages]',classicFit203:'[data-study=regression]',publicSources204:'[data-study=connect]',kmlOpen205:'[data-study=connect]',excelOpen206:'#workbook65',sqliteOpen207:'#database45-layer',mapInfoOpen208:'#connect-source',gdbOpen209:'#database209-folder',saveSelected210:'#export-dialog',columnar211:'#export-dialog',documents212:'#export-dialog',vectorExport213:'#export-dialog',selectionTool214:'[data-study=table]',selectionSave215:'[data-study=table]',special216:'[data-study=table]',unary217:'[data-study=table]',pair218:'[data-study=table]',spatialLag219:'[data-study=table]',tableRates220:'[data-study=table]',dateParts221:'[data-study=table]',tableEncode222:'[data-study=table]',tableAggregate223:'[data-study=table]',tableMerge224:'[data-study=table]',tableProperties225:'[data-study=table]',shapeFiles226:'[data-study=table]',spatialJoin227:'[data-study=table]',dissolve228:'[data-study=table]',kernelWeights229:'[data-study=weights22]',weightOps230:'[data-study=weights22]',removeWeights231:'[data-study=weights22]',conditionalMap232:'[data-study=conditional]',textGroups233:'[data-study=conditional]',cartBrush234:'[data-study=cartogram]',cartImprove235:'[data-study=cartogram]',movieTime236:'[data-study=movie]',categoryTime237:'[data-study=categories]',histClick238:'.d19[data-explore=HISTOGRAM]',textBars239:'.d19[data-explore=HISTOGRAM]',timeBoxes240:'.d19[data-explore=box]',lagAxes241:'.s19',mapBrush242:'[data-study=map]',addLayer243:'#layer-settings-dialog',layerDialog244:'#layer-settings-dialog',mapNav245:'[data-study=mapView]',baseOptions246:'#base36[open]',refreshMap247:'#layer-refresh',matrixColors248:'.mx19',bubbleImage249:'.m20[data-explore=bubble]',trackball250:'.m20[data-explore="3d"]',cubeLinks251:'.m20[data-explore="3d"]',switchWeights252:'.m20[data-explore="3d"]',pcpDrag253:'.m20[data-explore=pcp]',mapLegend254:'.m20[data-explore=conditional]',conditionalBrush255:'.m20[data-explore=conditional]',eigenScore256:'[data-study=pca]',pcaLog257:'[data-study=pca]',mdsBand258:'[data-study=mds]',mdsKernel259:'[data-study=mds]',mdsSelection260:'[data-study=mds]',mdsImage261:'[data-study=mds]',mdsNeighbors262:'[data-study=mds]',tsneInterrupt263:'[data-study=tsne]',tsneSeed264:'[data-study=tsne]',clusterMap265:'[data-study=kmeans]',medoidMaps267:'.atool',wardMap269:'[data-study=ward]',densityMap270:'.region21',regionalMaps273:'.region21 [data-region-field]',zoneMaps277:'[data-study=azp]',matchMaps279:'.region21 [data-match-publish]',repairMap280:'.region21 [data-region-publish]',validationLog281:'[data-study=validity22]',validationExport282:'[data-study=validity22]',moranSave283:'.mor-root',moranImage284:'.mor-root',moranLabels285:'.mor-root',pairReport286:'.pairs23',pairImage287:'.pairs23',linkedLisa288:'[data-linked-lisa]',lisaScope289:'[data-linked-lisa]',lisaSave290:'[data-linked-lisa]',lisaAdjust291:'[data-linked-lisa]',lisaNav292:'[data-linked-lisa]',lisaBase293:'[data-linked-lisa]',lisaOnline294:'[data-linked-lisa]',lisaLayers295:'[data-linked-lisa]',lisaStyles296:'[data-linked-lisa]',transparentMap297:'.plot.map',lisaGraph298:'[data-linked-lisa]',lisaAppearance299:'[data-linked-lisa]',lisaLayout300:'[data-linked-lisa]',conditionalLisa301:'[data-conditional-lisa]',conditionalBins302:'[data-conditional-lisa]',verticalLisa303:'[data-lisa-results]',customLisa304:'[data-conditional-lisa]',textLisa305:'[data-lisa-results]',timedLisa306:'[data-lisa-results]',diffLisa307:'[data-study="diffLocal"]',linkedDiff308:'.mor-root',soloDiff309:'[data-study="diffLocal"]',ebLisa310:'[data-study="ebLocal"]',timedGeary311:'[data-study="gearyLocal"]',timedGi312:'[data-study="getis"]',crossBi313:'[data-study="localBi"]',timedBi314:'[data-linked-lisa]',multiDates315:'[data-study=gearyMulti]',binaryLists316:'[data-study='+step.split(':')[1]+']',quantileGrid317:'[data-study=quantileMulti]',matchNav318:'[data-study=neighborMatch] .nm-canvas',matchDetail319:'[data-study=neighborMatch] .nm-canvas',matchShapes320:'[data-study=neighborMatch] .nm-canvas',matchOutputs321:'[data-study=neighborMatch] .nm-canvas',matchTree322:'[data-study=neighborMatch] .nm-canvas',matchHeat323:'[data-study=neighborMatch] .nm-canvas',matchExport324:'[data-study=neighborMatch] .nm-canvas',timeGaps325:'[data-study=timeEditor]',timeBlanks326:'[data-study=timeEditor]',timePage327:'[data-study=timeEditor]',timeBinary328:'[data-study=timeEditor]',averagesText329:'[data-averages-report]',averageFiles330:'[data-study=averages]',reg331:'[data-study=regression]',report331331:'[data-regression-report]',dbfWidths336:'#variable-dialog',importWidths337:'#variable-dialog',degrees343:'.wm22',connectivityWindows344:'.wm22 [data-open-connectivity]',neighborStyles345:'[data-standalone=map] path[data-slot]',graphStyles345:'[data-standalone=graph]',navWeights346:'[data-standalone=map] .cart-tools',degreeImage347:'.wm22 .wm-chart',degreeSave348:'[data-standalone=histogram] .wm-chart',classOutline349:'[data-study=mapView] .stat-legend [data-bin]',naturalMap350:'[data-study=mapView] .stat-legend [data-bin]',primaryEdges351:'#map-image-art',rateBreaks352:'[data-study=rate] [data-rate-theme]',reviseRate353:'[data-study=rate] [data-rate-map]',rateVariable354:'[data-study=rate] [data-rate-map]',cartBreaks355:'[data-study=cartogram] [data-panel]',cartPair356:'[data-cart-outline] [data-panel]',movieControl357:'.animation #movie-play',categoryNatural358:'[data-study=cartogram] [data-panel]',categorySlider359:'[data-study=cartogram] #cartogram-custom:enabled',oneCategory360:'[data-study=categories] #category-k',histAxes361:'.d19[data-explore=HISTOGRAM]',boxAxes362:'.d19 [data-box-stat]',scatterScale363:'.s19 [data-regime=All]',bubbleScale364:'.m20 [data-multi-class="5"]',bubbleHits365:'.m20 canvas[data-layer=fallback]',cubeCamera367:'.m20[data-explore="3d"]',manyAxes368:'.m20 [data-variables40]',hundredCells369:'.m20[data-explore=conditional]',maxpCandidates370:'[data-study=maxp]',localUniPlot371:'.mor-root',timeDatabase372:'[data-study=timeEditor]',averageDatabase373:'[data-study=averages]',folderKml374:'#connect-source',sqliteTables375:'#connect-source',openParquet376:'#connect-source',openArrow377:'#connect-source',projectDetails378:'#project-information',saveWorkspace379:'#save-project',tableFormats380:'#export-dialog',seriesSpecial382:'#calculator-toggle',classicRandom383:'#calculator-toggle',replacePeriods384:'#calculator-toggle',lagPeriods385:'#calculator-toggle',asianText386:'#encode-from',numberFormat387:'#table-separators',mergeSqlite388:'#database45-layer',stackSave389:'#stack-save',referenceGrid390:'#shape-ref',addWeightsId391:'.wm22',blockWeights392:'.wm22',polygonTolerance393:'.wm22',rateCustom394:'[data-study=rate] [data-rate-map]',rateCo395:'[data-study=rate] [data-rate-map]',smoothText396:'[data-rate-map]',coSetup397:'[data-study=colocation]',networkMap398:'[data-study=colocation]',rateNetwork399:'[data-study=spatialrate]',referenceSave400:'[data-study=mapOutput] [data-rate-map]',referenceNetwork401:'[data-study=mapOutput] [data-rate-map]',saveCartSelection402:'svg[data-panel]',movieGaps403:'.animation',sparseBreaks404:'.category-editor',temporalPlots405:'.d19[data-explore=HISTOGRAM]',temporalBoxes405:'.d19[data-explore=box]',sparseAxes406:'.s19',matrixTime407:'.mx19',bubbleTime408:'.m20',cubeTime409:'[data-explore="3d"]',parallelTime410:'.m20',conditionTime411:'.m20',pcaTime412:'.atool',mdsTime413:'.atool',mdsScale414:'.atool',mdsNames415:'.atool',sneNames416:'.atool',clusterTime417:'.gdn-models',centroidSetup418:'.atool,.region21',weightedHierarchy419:'.gdn-models',densityTime420:'.region21',regionPeriods421:'.region21',fractionalLimits422:'.atool',indicatorPeriods423:'.region21',moranClock424:'.mor-root',distancePeriods425:'.pairs23',sparseLisa426:'[data-linked-lisa]',binaryPeriods427:'.lisa-root',matchPeriods428:'.nm-root',correlationClock429:'.pairs23',averageScale430:'.avg20',regressionPeriods431:'.md-regression',gdbTable432:'#database209-folder',packageTables433:'#database45-layer',attributePackage434:'#export-format',attributeStack435:'#merge-source',mergePackage436:'#merge-source',kmlGrid437:'#shape-ref',joinFolder438:'#join-source',weightPeriods439:'.wm22',ratePeriods440:'[data-study=rate]',rateClock441:'[data-study=rate]',cartClock442:'[data-study=cartogram]',movieTies443:'.animation',frequency444:'.category-editor',categoryBrush445:'.category-editor',categoryImage446:'.category-editor',plotSize447:'.xp-root',matrixBitmap448:'.mx19',plotLayout449:'.m20',facetImage450:'.m20[data-explore=conditional]',mdsCube452:'.atool,.m20[data-explore="3d"]',sneLog453:'.atool',partitionReport455:'.gdn-models',summaryText456:'.atool',treeText457:'.gdn-models',densityText458:'.region21',repairReport459:'.region21',regionText460:'.region21',zoningReport461:'.atool',clusterWindow462:'.region21, [data-validation-window]',reference463:'.mor-root',distanceSlider464:'.pairs23',significanceBands465:'[data-linked-lisa]',inferenceSettings466:'.lisa-root, [data-linked-lisa]',resultFields467:'.lisa-root',joinInference468:'.lisa-root',sparseJoin469:'.lisa-root',matchOutputs470:'.nm-root',timePair471:'.time20',averagePeriods472:'.avg20',regressionLists473:'.md-regression',overlayFolder475:'#layer-settings-dialog',menuLanguage478:'[data-study=preferences]',tableDefaults479:'[data-study=preferences]',csvTypes480:'[data-study=preferences]',sampleCatalog486:'#connect-source',sourceTimeout488:'.pref128',sqliteMetadata489:'.pref128',datePrefs490:'.pref128',mixedDates491:'.variable-preview',autoStop492:'.pref128',metadataPg493:'#postgis-layer',mergeCsv494:'#merge-csv',connectPanel495:'.pref128',mapAlpha496:'#layer-styles,[data-legend-item],#map-image-art',independentAlpha497:'[data-study=mapView] svg[data-panel],[data-study=cartogram] svg[data-panel]',cartLayout498:'[data-study=cartogram]',mapLayout499:'[data-study=mapView]',navMap500:'[data-study=mapView]',mapBrush501:'[data-study=mapView]',mapStatus502:'[data-study=mapView]',mapOverlap503:'[data-study=mapView]',mapShapes504:'[data-study=mapView]',mapHeat505:'[data-study=mapView]',independentColors506:'[data-study=mapView]',transparencyProfile507:'.profile-transparency',plotOpacity508:'.plot-profile,.s19',switchReplay510:'[data-study=mapView]',restoreConnectivity511:'.wm22',linkedScatterStyle512:'.mor-root',cartFrame513:'[data-cart-outline]',mergePeriods514:'#tools-ready',timeGapsExport515:'[data-study=timeEditor]',coincidentDensity516:'.region21',bankUnits517:'.region21',screenLayout518:'.floating',windowMenu519:'.pref128',bandIsolates520:'.wm22',moranIsolates521:'.mor-root',regionalIslands523:'.region21',regressionIsolates524:'[data-study=regression]',matrix163:'.mx19',pref162:'.pref128',hist161:'.d19[data-explore=HISTOGRAM]',box161:'.d19[data-explore=box]',scatter161:'.s19',category:'.category-editor',animation:'.animation',map:'.stat-view',legend:'.stat-view',rate:'.rate-setup',missing:'.missing-weights'})[step.split(':')[0]]||(step.startsWith('rate-')?'.rate-setup':'.wm22'))+")")))
          return w.webContents.executeJavaScript('('+fn.toString()+')('+JSON.stringify(step)+')');
        await new Promise(r=>setTimeout(r,20));
      }
      throw Error('Missing '+page+' for '+step);
    },
    async exportFormat(name,wait,aggregate=false){
      const file=path.join(tmp,path.basename(name));
      dialog.showSaveDialog=async(_,options)=>{
        if(options.defaultPath!==name)throw Error('Unexpected export '+options.defaultPath);
        return {canceled:false,filePath:file};
      };
      const w=aggregate==='report'?BrowserWindow.getAllWindows().filter(w=>w.webContents.getURL().endsWith('/study.html')).sort((a,b)=>b.id-a.id)[0]:windowFor(['time','dummy'].includes(aggregate)?'study':'table');
      await js(w,aggregate==='dummy'?()=>document.querySelector('[data-panel116] button[type=submit]').click():aggregate==='report'?()=>document.querySelector('[data-save-report]').click():aggregate==='time'?(name.endsWith('.gal')?()=>document.querySelector('#time-gal').click():()=>document.querySelector('#time-save').click()):aggregate?()=>document.querySelector('#agg-save').click():()=>document.querySelector('#export-save').click());
      await wait(()=>js(w,()=>{
        const msg=document.querySelector('.tool-error,[data-panel116] [role=alert]');
        if(msg)throw Error(msg.textContent);
        return (!!document.querySelector('[data-study=averages]')&&!document.querySelector('[data-panel116]'))||document.querySelector('[data-averages-report] [role=status],[data-regression-report] [role=status],[data-pca-saved],[data-text-log] [role=status]')?.textContent.endsWith('.txt')||!!document.querySelector('#export-result,#agg-saved')?.textContent||
          /\.(csv|gal|parquet|arrow|zip|sqlite|dbf|ods)$/.test(document.querySelector('#time-status')?.textContent);
      }),'Save '+name);
      const bytes=fs.readFileSync(file);
      if(bytes.length>(/^(?:Areas341_|Stacked[.]geojson|Keys389[.]geojson)/.test(name)?4:1)*1024*1024)throw Error('Use a smaller fixture');
      return bytes.toString('base64');
    },
    async exportPair(wait,file='November.gpkg',signature='SQLite'){
      const output=path.join(tmp,path.basename(file));
      dialog.showSaveDialog=async(_,options)=>{
        if(![file,file.replace(/\.[^.]+$/,'.gda')].includes(options.defaultPath))throw Error(options.defaultPath);
        return {canceled:false,filePath:options.defaultPath===file?output:project};
      };
      const w=windowFor('table');
      await js(w,()=>document.querySelector('#export-save').click());
      await wait(()=>js(w,()=>{
        const error=document.querySelector('.tool-error');
        if(error)throw Error(error.textContent);
        return !!document.querySelector('#export-result')?.textContent.includes('.gda');
      }),'Write both files');
      if(fs.readFileSync(project).subarray(8,12).toString()!=='DUCK'||!fs.readFileSync(output).subarray(0,signature.length).equals(Buffer.from(signature)))throw Error('Format');
      fs.copyFileSync(output,path.join(path.dirname(process.argv[2]),path.basename(file)));
    },
    async checkResave(wait){
      const prior=fs.statSync(project).ino;
      let suggested,warning;
      dialog.showSaveDialog=async(_,options)=>{
        suggested=options.defaultPath;
        return {canceled:false,filePath:project};
      };
      const click=()=>js(windowFor('index'),()=>document.querySelector('[data-tool=SAVE]').click());
      await click();
      await wait(()=>fs.statSync(project).ino!==prior,'replace checked project');
      if(suggested!==project)throw Error('Quick save lost opened path');
      await wait(()=>js(windowFor('index'),()=>!!document.querySelector('[data-tool=SAVE]:enabled [role=status]')),'save complete');
      const changed=Buffer.concat([fs.readFileSync(project),Buffer.from('external edit')]);
      fs.writeFileSync(project,changed);
      const error=dialog.showErrorBox;
      try{
        dialog.showErrorBox=(_,msg)=>{warning=msg};
        await click();
        await wait(()=>warning,'external edit not detected');
        if(!/different name|换一个文件名/.test(warning)||!fs.readFileSync(project).equals(changed))throw Error(warning);
      }finally{dialog.showErrorBox=error}
      return warning;
    },
    async save(wait,prompt){
      if(plots)await wait(()=>fs.existsSync(output)&&fs.statSync(output).size>1000,'Finish PNG export before switching dialogs');
      dialog.showSaveDialog=async(_,options)=>{
        if(prompt&&options.defaultPath!==prompt)throw Error('Filename mismatch');
        return {canceled:false,filePath:project};
      };
      if(prompt)await js(BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('?dialog=saveProject')),()=>document.querySelector('#save-project [type=submit]').click());
      else await js(windowFor('index'),()=>document.querySelector('[data-tool=SAVE]').click());
      await wait(()=>fs.existsSync(project)&&js(windowFor('index'),()=>!!document.querySelector('[data-tool=SAVE]:enabled [role=status]')),'DuckDB save');
      if(fs.readFileSync(project).subarray(8,12).toString()!=='DUCK')throw Error('Not a DuckDB file');
    },
    async reopen(){
      if(windowFor('table'))throw Error('Prior table leaked');
      dialog.showOpenDialog=async()=>({canceled:false,filePaths:[project]});
      Menu.getApplicationMenu().getMenuItemById('file-project').click();
    },
    prompt(fn){
      const w=BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('?dialog=saveProject'));
      return w&&!w.webContents.isLoading()&&js(w,fn);
    },
    information(fn){
      const w=BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('?dialog=information'));
      return w&&!w.webContents.isLoading()&&js(w,fn);
    },
    csv(fn){
      const w=csvWindow();
      return w&&!w.webContents.isLoading()&&js(w,fn);
    },
    async capture(label,selector){
      let w=label==='saveProject'?BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('?dialog=saveProject')):label==='information'?BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('?dialog=information')):label==='csv'?csvWindow():label==='connect'?require('../source-window.mts').sourceWindow():windowFor(label==='table'?'table':'study');
      if(selector){
        w=null;
        for(const candidate of BrowserWindow.getAllWindows()){
          if(!candidate.webContents.getURL().endsWith(label==='image'?'?dialog=image':label==='basemap'?'?dialog=basemap':label==='association'?'?dialog=layerSettings':'/study.html'))continue;
          if(await candidate.webContents.executeJavaScript('!!document.querySelector('+JSON.stringify(selector)+')')){
            w=candidate;break;
          }
        }
        if(!w)throw Error('No visible study matched '+selector);
        await js(w,()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))));
      }
      if(['saveProject','information','connect','csv'].includes(label)){
        if(!w.isVisible())await new Promise(resolve=>w.once('show',resolve));
        await js(w,()=>document.fonts.ready.then(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))));
      }
      const img=await w.webContents.capturePage();
      if((selector||label==='connect'||label==='csv')&&new Set(new Uint32Array(img.resize({width:96}).toBitmap().buffer)).size<8)throw Error('Empty capture: '+label);
      fs.writeFileSync(path.join(path.dirname(process.argv[2]),label+'.png'),img.resize({width:850}).toPNG());
    },
    captureOnly:process.argv.includes('--capture-only'),
    folderFiles(fn){
      const json=fs.readFileSync(path.join(path.dirname(process.argv[2]),'folder209.json'),'utf8');
      const w=require('../source-window.mts').sourceWindow();
      return w.webContents.executeJavaScript('('+fn.toString()+')('+json+')');
    },
    async gridDatabase(name){
      if(!['towns207.sqlite','Grid390.gpkg'].includes(name))throw Error(name);
      const encoded=fs.readFileSync(path.join(path.dirname(process.argv[2]),name),'base64');
      return windowFor('table').webContents.executeJavaScript('('+require('./reference-grid.cjs').attach.toString()+')('+JSON.stringify(name)+','+JSON.stringify(encoded)+')');
    },
    mergeDatabase(name){
      if(!['Mixed375.sqlite','Records375.sqlite','Mixed433.gpkg'].includes(name))throw Error(name);
      return fs.readFileSync(path.join(path.dirname(process.argv[2]),name),'base64');
    },
    fixture(name){
      const file=path.join(path.dirname(process.argv[2]),path.basename(name));
      if(!fs.existsSync(file))throw Error('Generate the test fixture first');
      dialog.showOpenDialog=async()=>({canceled:false,filePaths:[file]});
    },
    fileChoice(name,bytes){
      const f=path.join(tmp,path.basename(name));
      fs.writeFileSync(f,Buffer.from(bytes));
      dialog.showOpenDialog=async()=>({canceled:false,filePaths:[f]});
    },
    source(fn){
      const w=require('../source-window.mts').sourceWindow();
      return w&&!w.webContents.isLoading()&&js(w,fn);
    },
    toolbar:fn=>windowFor('index')&&js(windowFor('index'),fn),
    async table(fn){
      for(let i=0;i<250;i++){
        const w=windowFor('table');
        if(w&&!w.webContents.isLoading())return js(w,fn);
        await new Promise(r=>setTimeout(r,20));
      }
      throw Error('No table');
    },
    info(){Menu.getApplicationMenu().getMenuItemById('file-info').click()}
  });
  if(!roundTrip&&!scenario&&!special&&!BrowserWindow.getAllWindows().some(w=>w!==windowFor('index')))throw Error('MCP missed the new table');
  if(plots||process.argv.includes('--cartogram-output')){
    for(let i=0;i<250&&(!fs.existsSync(output)||fs.statSync(output).size<1000);i++)
      await new Promise(r=>setTimeout(r,20));
    if(stage==='--phase448'){
      const bytes=fs.readFileSync(output);
      if(bytes.toString('ascii',0,2)!=='BM'||bytes.length!==result.length||bytes.readUInt32LE(18)!==result.w||
         bytes.readUInt32LE(22)!==result.h)throw Error('Incomplete desktop bitmap');
    }else{
    const png=require('electron').nativeImage.createFromPath(output);
    if(png.isEmpty()||png.getSize().width<=(plots?200:1240))throw Error('Missing or incomplete PNG');
    result.width=png.getSize().width;
    }
  }
  clearTimeout(timeout);
  fs.writeFileSync(process.argv[2],JSON.stringify(result));
  console.log('PASS desktop controls',result);
  windowFor('index').close();
}
run().catch(e=>{console.error(e);app.exit(1)});
