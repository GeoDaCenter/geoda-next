// Run with Electron as a standalone test entry, using a private profile and socket.
const {app,BrowserWindow,Menu,dialog}=require('electron');
const path=require('node:path'),fs=require('node:fs'),net=require('node:net');
const {controls}=require('./visit143.cjs');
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
require('../../apps/desktop/main.cjs');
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
  const cycles=process.argv.includes('--phase510')?require('./lesson-session.cjs').cycles(process.env.GEODA_LESSON_CYCLES):0;
  const timeout=setTimeout(()=>{console.error('Controls timeout');app.exit(1)},55000+40000*cycles);
  const project=path.join(tmp,'project.gda');
  const roundTrip=process.argv.includes('--save-restore');
  const scenarios={'--rates':'rates','--spatial-tools':'spatial','--legend':'legend','--menus':'visit'};
  const scenario=scenarios[process.argv.find(arg=>Object.hasOwn(scenarios,arg))];
  const stage=process.argv.find(a=>/^--phase\d+$/.test(a));
  const special=stage==='--phase525'?require('./visit525.cjs').layerTree:
    stage==='--phase524'?require('./visit524.cjs').regressionIsolates:
    stage==='--phase523'?require('./visit523.cjs').regionalIslands:
    stage==='--phase522'?require('./visit522.cjs').lisaIsolates:
    stage==='--phase521'?require('./visit521.cjs').moranIsolates:
    stage==='--phase520'?require('./visit520.cjs').bandIsolates:
    stage==='--phase519'?require('./visit519.cjs').windowMenu:
    stage==='--phase518'?require('./visit518.cjs').screenLayout:
    stage==='--phase517'?require('./visit517.cjs').bankUnits:
    stage==='--phase516'?require('./visit516.cjs').coincidentDensity:
    stage==='--phase515'?require('./visit515.cjs').timeGapsExport:
    stage==='--phase514'?require('./visit514.cjs').mergePeriods:
    stage==='--phase513'?require('./visit513.cjs').cartFrame:
    stage==='--phase512'?require('./visit512.cjs').linkedScatterStyle:
    stage==='--phase511'?require('./visit511.cjs').restoreConnectivity:
    stage==='--phase510'?h=>require('./visit510.cjs').switchReplay(h,cycles):
    stage==='--phase508'?require('./visit508.cjs').plotOpacity:
    stage==='--phase507'?require('./visit507.cjs').transparencyProfile:
    stage==='--phase506'?require('./visit506.cjs').independentColors:
    stage==='--phase505'?require('./visit505.cjs').mapHeat:
    stage==='--phase504'?require('./visit504.cjs').mapShapes:
    stage==='--phase503'?require('./visit503.cjs').mapOverlap:
    stage==='--phase502'?require('./visit502.cjs').mapStatus:
    stage==='--phase501'?require('./visit501.cjs').mapBrush:
    stage==='--phase500'?require('./visit500.cjs').navMap:
    stage==='--phase499'?require('./visit499.cjs').mapLayout:
    stage==='--phase498'?require('./visit498.cjs').cartLayout:
    stage==='--phase497'?require('./visit497.cjs').independentAlpha:
    stage==='--phase496'?require('./visit496.cjs').mapAlpha:
    stage==='--phase495'?require('./visit495.cjs').connectPanel:
    stage==='--phase494'?require('./visit494.cjs').mergeCsv:
    stage==='--phase493'?require('./visit493.cjs').metadataPg:
    stage==='--phase492'?require('./visit492.cjs').autoStop:
    stage==='--phase491'?require('./visit491.cjs').mixedDates:
    stage==='--phase490'?require('./visit490.cjs').datePrefs:
    stage==='--phase489'?require('./visit489.cjs').sqliteMetadata:
    stage==='--phase488'?require('./visit488.cjs').sourceTimeout:
    stage==='--phase486'?require('./visit486.cjs').sampleCatalog:
    stage==='--phase480'?require('./visit480.cjs').csvTypes:
    stage==='--phase479'?require('./visit479.cjs').tableDefaults:
    stage==='--phase478'?require('./visit478.cjs').menuLanguage:
    stage==='--phase477'?require('./visit477.cjs').exportNames:
    stage==='--phase476'?require('./visit476.cjs').arrowPolygons:
    stage==='--phase475'?require('./visit475.cjs').overlayFolder:
    stage==='--phase474'?require('./visit474.cjs').layerVersion:
    stage==='--phase473'?require('./visit473.cjs').regressionLists:
    stage==='--phase472'?require('./visit472.cjs').averagePeriods:
    stage==='--phase471'?require('./visit471.cjs').timePair:
    stage==='--phase470'?require('./visit470.cjs').matchOutputs:
    stage==='--phase469'?require('./visit469.cjs').sparseJoin:
    stage==='--phase468'?require('./visit468.cjs').joinInference:
    stage==='--phase467'?require('./visit467.cjs').resultFields:
    stage==='--phase466'?require('./visit466.cjs').inferenceSettings:
    stage==='--phase465'?require('./visit465.cjs').significanceBands:
    stage==='--phase464'?require('./visit464.cjs').distanceSlider:
    stage==='--phase463'?require('./visit463.cjs').reference:
    stage==='--phase462'?require('./visit462.cjs').clusterWindow:
    stage==='--phase461'?require('./visit461.cjs').zoningReport:
    stage==='--phase460'?require('./visit460.cjs').regionText:
    stage==='--phase459'?require('./visit459.cjs').repairReport:
    stage==='--phase458'?require('./visit458.cjs').densityText:
    stage==='--phase457'?require('./visit457.cjs').treeText:
    stage==='--phase456'?require('./visit456.cjs').summaryText:
    stage==='--phase455'?require('./visit455.cjs').partitionReport:
    stage==='--phase453'?require('./visit453.cjs').sneLog:
    stage==='--phase452'?require('./visit452.cjs').mdsCube:
    stage==='--phase450'?require('./visit450.cjs').facetImage:
    stage==='--phase449'?require('./visit449.cjs').plotLayout:
    stage==='--phase448'?require('./visit448.cjs').matrixBitmap:
    stage==='--phase447'?require('./visit447.cjs').plotSize:
    stage==='--phase446'?require('./visit446.cjs').categoryImage:
    stage==='--phase445'?require('./visit445.cjs').categoryBrush:
    stage==='--phase444'?require('./visit444.cjs').frequency:
    stage==='--phase443'?require('./visit443.cjs').movieTies:
    stage==='--phase442'?require('./visit442.cjs').cartClock:
    stage==='--phase441'?env=>require('./visit441.cjs').rateClock(env,process.argv.includes('--menu-only')):
    stage==='--phase440'?require('./visit440.cjs').ratePeriods:
    stage==='--phase439'?require('./visit439.cjs').weightPeriods:
    stage==='--phase438'?require('./visit438.cjs').joinFolder:
    stage==='--phase437'?require('./visit437.cjs').kmlGrid:
    stage==='--phase436'?require('./visit436.cjs').mergePackage:
    stage==='--phase435'?require('./visit435.cjs').attributeStack:
    stage==='--phase434'?require('./visit434.cjs').attributePackage:
    stage==='--phase433'?require('./visit433.cjs').packageTables:
    stage==='--phase432'?require('./visit432.cjs').gdbTable:
    stage==='--phase431'?require('./visit431.cjs').regressionPeriods:
    stage==='--phase430'?require('./visit430.cjs').averageScale:
    stage==='--phase429'?require('./visit429.cjs').correlationClock:
    stage==='--phase428'?require('./visit428.cjs').matchPeriods:
    stage==='--phase427'?require('./visit427.cjs').binaryPeriods:
    stage==='--phase426'?require('./visit426.cjs').sparseLisa:
    stage==='--phase425'?require('./visit425.cjs').distancePeriods:
    stage==='--phase424'?require('./visit424.cjs').moranClock:
    stage==='--phase423'?require('./visit423.cjs').indicatorPeriods:
    stage==='--phase422'?require('./visit422.cjs').fractionalLimits:
    stage==='--phase421'?require('./visit421.cjs').regionPeriods:
    stage==='--phase420'?require('./visit420.cjs').densityTime:
    stage==='--phase419'?require('./visit419.cjs').weightedHierarchy:
    stage==='--phase418'?require('./visit418.cjs').centroidSetup:
    stage==='--phase417'?require('./visit417.cjs').clusterTime:
    stage==='--phase416'?require('./visit416.cjs').sneNames:
    stage==='--phase415'?require('./visit415.cjs').mdsNames:
    stage==='--phase414'?require('./visit414.cjs').mdsScale:
    stage==='--phase413'?require('./visit413.cjs').mdsTime:
    stage==='--phase412'?require('./visit412.cjs').pcaTime:
    stage==='--phase411'?require('./visit411.cjs').conditionTime:
    stage==='--phase410'?require('./visit410.cjs').parallelTime:
    stage==='--phase409'?require('./visit409.cjs').cubeTime:
    stage==='--phase408'?require('./visit408.cjs').bubbleTime:
    stage==='--phase407'?require('./visit407.cjs').matrixTime:
    stage==='--phase406'?require('./visit406.cjs').sparseAxes:
    stage==='--phase405'?require('./visit405.cjs').temporalPlots:
    stage==='--phase404'?require('./visit404.cjs').sparseBreaks:
    stage==='--phase403'?require('./visit403.cjs').movieGaps:
    stage==='--phase402'?require('./visit402.cjs').saveCartSelection:
    stage==='--phase401'?require('./visit401.cjs').referenceNetwork:
    stage==='--phase400'?require('./visit400.cjs').referenceSave:
    stage==='--phase399'?require('./visit399.cjs').rateNetwork:
    stage==='--phase398'?require('./visit398.cjs').networkMap:
    stage==='--phase397'?require('./visit397.cjs').coSetup:
    stage==='--phase396'?require('./visit396.cjs').smoothText:
    stage==='--phase395'?require('./visit395.cjs').rateCo:
    stage==='--phase394'?require('./visit394.cjs').rateCustom:
    stage==='--phase393'?require('./visit393.cjs').polygonTolerance:
    stage==='--phase392'?require('./visit392.cjs').blockWeights:
    stage==='--phase391'?require('./visit391.cjs').addWeightsId:
    stage==='--phase390'?require('./visit390.cjs').referenceGrid:
    stage==='--phase389'?require('./visit389.cjs').stackSave:
    stage==='--phase388'?require('./visit388.cjs').mergeSqlite:
    stage==='--phase387'?require('./visit387.cjs').numberFormat:
    stage==='--phase386'?require('./visit386.cjs').asianText:
    stage==='--phase385'?require('./visit385.cjs').lagPeriods:
    stage==='--phase384'?require('./visit384.cjs').replacePeriods:
    stage==='--phase383'?require('./visit383.cjs').classicRandom:
    stage==='--phase382'?require('./visit382.cjs').seriesSpecial:
    stage==='--phase381'?require('./visit381.cjs').resaveProject:
    stage==='--phase380'?require('./visit380.cjs').tableFormats:
    stage==='--phase379'?require('./visit379.cjs').saveWorkspace:
    stage==='--phase378'?require('./visit378.cjs').projectDetails:
    stage==='--phase377'?require('./visit377.cjs').openArrow:
    stage==='--phase376'?require('./visit376.cjs').openParquet:
    stage==='--phase375'?require('./visit375.cjs').sqliteTables:
    stage==='--phase374'?require('./visit374.cjs').folderKml:
    stage==='--phase373'?require('./visit373.cjs').averageDatabase:
    stage==='--phase372'?require('./visit372.cjs').timeDatabase:
    stage==='--phase371'?require('./visit371.cjs').localUniPlot:
    stage==='--phase370'?require('./visit370.cjs').maxpCandidates:
    stage==='--phase369'?require('./visit369.cjs').hundredCells:
    stage==='--phase368'?require('./visit368.cjs').manyAxes:
    stage==='--phase367'?require('./visit367.cjs').cubeCamera:
    stage==='--phase365'?require('./visit365.cjs').bubbleHits:
    stage==='--phase364'?require('./visit364.cjs').bubbleScale:
    stage==='--phase363'?require('./visit363.cjs').scatterScale:
    stage==='--phase362'?require('./visit362.cjs').boxAxes:
    stage==='--phase361'?require('./visit361.cjs').histAxes:
    stage==='--phase360'?require('./visit360.cjs').oneCategory:
    stage==='--phase359'?require('./visit359.cjs').categorySlider:
    stage==='--phase358'?require('./visit358.cjs').categoryNatural:
    stage==='--phase357'?require('./visit357.cjs').movieControl:
    stage==='--phase356'?require('./visit356.cjs').cartPair:
    stage==='--phase355'?require('./visit355.cjs').cartBreaks:
    stage==='--phase354'?require('./visit354.cjs').rateVariable:
    stage==='--phase353'?require('./visit353.cjs').reviseRate:
    stage==='--phase352'?require('./visit352.cjs').rateBreaks:
    stage==='--phase351'?require('./visit351.cjs').primaryEdges:
    stage==='--phase350'?require('./visit350.cjs').naturalMap:
    stage==='--phase349'?require('./visit349.cjs').classOutline:
    stage==='--phase348'?require('./visit348.cjs').degreeSave:
    stage==='--phase347'?require('./visit347.cjs').degreeImage:
    stage==='--phase346'?require('./visit346.cjs').navWeights:
    stage==='--phase345'?require('./visit345.cjs').graphStyles:
    stage==='--phase344'?require('./visit344.cjs').connectivityWindows:
    stage==='--phase343'?require('./visit343.cjs').degrees:
    stage==='--phase342'?require('./visit342.cjs').aggregateFiles:
    stage==='--phase341'?require('./visit341.cjs').dissolveFiles:
    stage==='--phase339'?require('./visit339.cjs').emptyGrid:
    stage==='--phase338'?require('./visit338.cjs').generatedFiles:
    stage==='--phase337'?require('./visit337.cjs').importWidths:
    stage==='--phase336'?require('./visit336.cjs').dbfWidths:
    stage==='--phase335'?require('./visit335.cjs').mergeWeb:
    stage==='--phase334'?require('./visit334.cjs').mergePostgis:
    stage==='--phase333'?require('./visit333.cjs').savePostgis:
    stage==='--phase332'?require('./visit332.cjs').postgis:
    stage==='--phase331'?require('./visit331.cjs').report331:
    stage==='--phase330'?require('./visit330.cjs').averageFiles:
    stage==='--phase329'?require('./visit329.cjs').averagesText:
    stage==='--phase328'?require('./visit328.cjs').timeBinary:
    stage==='--phase327'?require('./visit327.cjs').timePage:
    stage==='--phase326'?require('./visit326.cjs').timeBlanks:
    stage==='--phase325'?require('./visit325.cjs').timeGaps:
    stage==='--phase324'?require('./visit324.cjs').matchExport:
    stage==='--phase323'?require('./visit323.cjs').matchHeat:
    stage==='--phase322'?require('./visit322.cjs').matchTree:
    stage==='--phase321'?require('./visit321.cjs').matchOutputs:
    stage==='--phase320'?require('./visit320.cjs').matchShapes:
    stage==='--phase319'?require('./visit319.cjs').matchDetail:
    stage==='--phase318'?require('./visit318.cjs').matchNav:
    stage==='--phase317'?require('./visit317.cjs').quantileGrid:
    stage==='--phase316'?require('./visit316.cjs').binaryLists:
    stage==='--phase315'?require('./visit315.cjs').multiDates:
    stage==='--phase314'?require('./visit314.cjs').timedBi:
    stage==='--phase313'?require('./visit313.cjs').crossBi:
    stage==='--phase312'?require('./visit312.cjs').timedGi:
    stage==='--phase311'?require('./visit311.cjs').timedGeary:
    stage==='--phase310'?require('./visit310.cjs').ebLisa:
    stage==='--phase309'?require('./visit309.cjs').soloDiff:
    stage==='--phase308'?require('./visit308.cjs').linkedDiff:
    stage==='--phase307'?require('./visit307.cjs').diffLisa:
    stage==='--phase306'?require('./visit306.cjs').timedLisa:
    stage==='--phase305'?require('./visit305.cjs').textLisa:
    stage==='--phase304'?require('./visit304.cjs').customLisa:
    stage==='--phase303'?require('./visit303.cjs').verticalLisa:
    stage==='--phase302'?require('./visit302.cjs').conditionalBins:
    stage==='--phase301'?require('./visit301.cjs').conditionalLisa:
    stage==='--phase300'?require('./visit300.cjs').lisaLayout:
    stage==='--phase299'?require('./visit299.cjs').lisaAppearance:
    stage==='--phase298'?require('./visit298.cjs').lisaGraph:
    stage==='--phase297'?require('./visit297.cjs').transparentMap:
    stage==='--phase296'?require('./visit296.cjs').lisaStyles:
    stage==='--phase295'?require('./visit295.cjs').lisaLayers:
    stage==='--phase294'?require('./visit294.cjs').lisaOnline:
    stage==='--phase293'?require('./visit293.cjs').lisaBase:
    stage==='--phase292'?require('./visit292.cjs').lisaNav:
    stage==='--phase291'?require('./visit291.cjs').lisaAdjust:
    stage==='--phase290'?require('./visit290.cjs').lisaSave:
    stage==='--phase289'?require('./visit289.cjs').lisaScope:
    stage==='--phase288'?require('./visit288.cjs').linkedLisa:
    stage==='--phase287'?require('./visit287.cjs').pairImage:
    stage==='--phase286'?require('./visit286.cjs').pairReport:
    stage==='--phase285'?require('./visit285.cjs').moranLabels:
    stage==='--phase284'?require('./visit284.cjs').moranImage:
    stage==='--phase283'?require('./visit283.cjs').moranSave:
    stage==='--phase282'?require('./visit282.cjs').validationExport:
    stage==='--phase281'?require('./visit281.cjs').validationLog:
    stage==='--phase280'?require('./visit280.cjs').repairMap:
    stage==='--phase279'?require('./visit279.cjs').matchMaps:
    stage==='--phase277'?require('./visit277.cjs').zoneMaps:
    stage==='--phase273'?require('./visit273.cjs').regionalMaps:
    stage==='--phase270'?require('./visit270.cjs').densityMap:
    stage==='--phase269'?require('./visit269.cjs').wardMap:
    stage==='--phase267'?require('./visit267.cjs').medoidMaps:
    stage==='--phase265'?require('./visit265.cjs').clusterMap:
    stage==='--phase264'?require('./visit264.cjs').tsneSeed:
    stage==='--phase263'?require('./visit263.cjs').tsneInterrupt:
    stage==='--phase262'?require('./visit262.cjs').mdsNeighbors:
    stage==='--phase261'?require('./visit261.cjs').mdsImage:
    stage==='--phase260'?require('./visit260.cjs').mdsSelection:
    stage==='--phase259'?require('./visit259.cjs').mdsKernel:
    stage==='--phase258'?require('./visit258.cjs').mdsBand:
    stage==='--phase257'?require('./visit257.cjs').pcaLog:
    stage==='--phase256'?require('./visit256.cjs').eigenScore:
    stage==='--phase255'?require('./visit255.cjs').conditionalBrush:
    stage==='--phase254'?require('./visit254.cjs').mapLegend:
    stage==='--phase253'?require('./visit253.cjs').pcpDrag:
    stage==='--phase252'?require('./visit252.cjs').switchWeights:
    stage==='--phase251'?require('./visit251.cjs').cubeLinks:
    stage==='--phase250'?require('./visit250.cjs').trackball:
    stage==='--phase249'?require('./visit249.cjs').bubbleImage:
    stage==='--phase248'?require('./visit248.cjs').matrixColors:
    stage==='--phase247'?require('./visit247.cjs').refreshMap:
    stage==='--phase246'?require('./visit246.cjs').baseOptions:
    stage==='--phase245'?require('./visit245.cjs').mapNav:
    stage==='--phase244'?require('./visit244.cjs').layerDialog:
    stage==='--phase243'?require('./visit243.cjs').addLayer:
    stage==='--phase242'?require('./visit242.cjs').mapBrush:
    stage==='--phase241'?require('./visit241.cjs').lagAxes:
    stage==='--phase240'?require('./visit240.cjs').timeBoxes:
    stage==='--phase239'?require('./visit239.cjs').textBars:
    stage==='--phase238'?require('./visit238.cjs').histClick:
    stage==='--phase237'?require('./visit237.cjs').categoryTime:
    stage==='--phase236'?require('./visit236.cjs').movieTime:
    stage==='--phase235'?require('./visit235.cjs').cartImprove:
    stage==='--phase234'?require('./visit234.cjs').cartBrush:
    stage==='--phase233'?require('./visit233.cjs').textGroups:
    stage==='--phase232'?require('./visit232.cjs').conditionalMap:
    stage==='--phase231'?require('./visit231.cjs').removeWeights:
    stage==='--phase230'?require('./visit230.cjs').weightOps:
    stage==='--phase229'?require('./visit229.cjs').kernelWeights:
    stage==='--phase228'?require('./visit228.cjs').dissolve:
    stage==='--phase227'?require('./visit227.cjs').spatialJoin:
    stage==='--phase226'?require('./visit226.cjs').shapeFiles:
    stage==='--phase225'?require('./visit225.cjs').tableProperties:
    stage==='--phase224'?require('./visit224.cjs').tableMerge:
    stage==='--phase223'?require('./visit223.cjs').tableAggregate:
    stage==='--phase222'?require('./visit222.cjs').tableEncode:
    stage==='--phase221'?require('./visit221.cjs').dateParts:
    stage==='--phase220'?require('./visit220.cjs').tableRates:
    stage==='--phase219'?require('./visit219.cjs').spatialLag:
    stage==='--phase218'?require('./visit218.cjs').pair:
    stage==='--phase217'?require('./visit217.cjs').unary:
    stage==='--phase216'?require('./visit216.cjs').special:
    stage==='--phase215'?require('./visit215.cjs').selectionSave:
    stage==='--phase214'?require('./visit214.cjs').selectionTool:
    stage==='--phase213'?require('./visit213.cjs').vectorExport:
    stage==='--phase212'?require('./visit212.cjs').documents:
    stage==='--phase211'?require('./visit211.cjs').columnar:
    stage==='--phase210'?require('./visit210.cjs').saveSelected:
    stage==='--phase209'?require('./visit209.cjs').gdbOpen:
    stage==='--phase208'?require('./visit208.cjs').mapInfoOpen:
    stage==='--phase207'?require('./visit207.cjs').sqliteOpen:
    stage==='--phase206'?require('./visit206.cjs').excelOpen:
    stage==='--phase205'?require('./visit205.cjs').kmlOpen:
    stage==='--phase204'?require('./visit204.cjs').publicSources:
    stage==='--phase203'?require('./visit203.cjs').classicFit:
    stage==='--phase202'?require('./visit202.cjs').averagesChart:
    stage==='--phase201'?require('./visit201.cjs').timeGroups:
    stage==='--phase200'?require('./visit200.cjs').player:
    stage==='--phase199'?require('./visit199.cjs').neighborMaps:
    stage==='--phase198'?require('./visit198.cjs').quantileMaps:
    stage==='--phase197'?require('./visit197.cjs').joinMaps:
    stage==='--phase196'?require('./visit196.cjs').multiGeary:
    stage==='--phase195'?require('./visit195.cjs').biLisa:
    stage==='--phase194'?require('./visit194.cjs').getisMaps:
    stage==='--phase193'?require('./visit193.cjs').geary:
    stage==='--phase192'?require('./visit192.cjs').localVariants:
    stage==='--phase191'?require('./visit191.cjs').bookLISA:
    stage==='--phase190'?require('./visit190.cjs').localMoran:
    stage==='--phase189'?require('./visit189.cjs').distplot:
    stage==='--phase188'?require('./visit188.cjs').correlogram:
    stage==='--phase187'?require('./visit187.cjs').moran:
    stage==='--phase186'?require('./visit186.cjs').validity22:
    stage==='--phase185'?require('./visit185.cjs').makespatial:
    stage==='--phase184'?require('./visit184.cjs').match22:
    stage==='--phase183'?require('./visit183.cjs').maxp:
    stage==='--phase182'?require('./visit182.cjs').azp:
    stage==='--phase181'?require('./visit181.cjs').redcap:
    stage==='--phase180'?require('./visit180.cjs').skater:
    stage==='--phase179'?require('./visit179.cjs').schc:
    stage==='--phase178'?require('./visit178.cjs').scmeans:
    stage==='--phase177'?require('./visit177.cjs').hdb:
    stage==='--phase176'?require('./visit176.cjs').density:
    stage==='--phase175'?require('./visit175.cjs').ward:
    stage==='--phase174'?require('./visit174.cjs').spectral:
    stage==='--phase173'?require('./visit173.cjs').pam:
    stage==='--phase172'?require('./visit172.cjs').medians:
    stage==='--phase171'?require('./visit171.cjs').means:
    stage==='--phase170'?require('./visit170.cjs').tsne:
    stage==='--phase169'?require('./visit169.cjs').mds:
    stage==='--phase168'?require('./visit168.cjs').pca:
    stage==='--phase167'?require('./visit167.cjs').conditional:
    stage==='--phase166'?require('./visit166.cjs').pcp:
    stage==='--phase165'?require('./visit165.cjs').cube:
    stage==='--phase164'?require('./visit164.cjs').bubble:
    stage==='--phase163'?require('./visit163.cjs').matrix:
    process.argv.includes('--appearance')?require('./visit162.cjs').appearance:
    process.argv.includes('--toolbar-hd')?require('./desktop-toolbar-hd.cjs').desktopToolbar:
    process.argv.includes('--classic-plots')?require('./visit161.cjs').plots:
    process.argv.includes('--map-locale')?require('./visit160.cjs').mapLocale:
    process.argv.includes('--cartogram-output')?require('./visit158.cjs').cartOutput:
    process.argv.includes('--cartogram-editor')?require('./visit156.cjs').cartEditor:
    process.argv.includes('--categories')?require('./visit157.cjs').categories:
    process.argv.includes('--animation')?require('./visit155.cjs').animation:null;
  const visit=special??(scenario?require('./visit145.cjs')[scenario]:roundTrip?require('./visit144.cjs').roundTrip:controls);
  const output=path.join(tmp,stage==='--phase448'?'matrix.bmp':'cartogram.png');
  const plots=stage==='--phase450'||stage==='--phase449'||stage==='--phase448'||stage==='--phase447'||stage==='--phase446'||stage==='--phase347'||stage==='--phase324'||stage==='--phase300'||stage==='--phase287'||stage==='--phase285'||stage==='--phase261'||stage==='--phase238'||stage==='--phase181'||stage==='--phase171'||stage==='--phase169'||stage==='--phase167'||stage==='--phase166'||stage==='--phase165'||stage==='--phase164'||stage==='--phase163'||process.argv.includes('--classic-plots');
  if(plots||process.argv.includes('--cartogram-output'))dialog.showSaveDialog=async()=>({canceled:false,filePath:output});
  const result=await visit({call,
    ...(process.argv.includes('--probe-layers')?{rightClickLayer:which=>rightClickLayer(which)}:{}),
    ...(stage==='--phase286'?{pairFile:require('./pair-export.cjs')}:{}),
    menuItems(ids){
      const menu=Menu.getApplicationMenu();
      return ids.map(id=>{
        const item=menu.getMenuItemById(id);
        return [id,item?.label,item?.enabled];
      });
    },
    menu(_,id){Menu.getApplicationMenu().getMenuItemById(id).click()},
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
        const w=BrowserWindow.getAllWindows().filter(w=>w.webContents.getURL().endsWith(['basemap','layerSettings','layers','image'].includes(page)?'?dialog='+page:'/'+page+'.html')).sort((a,b)=>b.id-a.id)[0];
        if(w&&!w.webContents.isLoading()&&(page==='table'||await w.webContents.executeJavaScript("!!document.querySelector("+JSON.stringify(({centers525:'.geometry-view',bubble164:'.m20[data-explore=bubble]',cube165:'.m20[data-explore="3d"]',pcp166:'.m20[data-explore=pcp]',conditional167:'.m20[data-explore=conditional]',pca168:'.atool[data-chapter="2.02"]',mds169:'.atool [data-mds-method]',tsne170:'[data-study=tsne] .atool',means171:'.gdn-models',medians172:'.gdn-models',pam173:'[data-study=pam] .atool',spectral174:'[data-study=spectral] .atool',ward175:'.gdn-models',density176:'[data-study=dbscan30]',hdb177:'[data-study=hdbscan30]',scmeans178:'[data-study=scmeans]',schc179:'[data-study=schc]',skater180:'[data-study=skater]',redcap181:'[data-study=redcap]',azp182:'[data-study=azp]',maxp183:'[data-study=maxp]',match22184:'[data-study=match22]',makespatial185:'[data-study=makespatial]',validity22186:'[data-study=validity22]',moran187:'[data-study=moran]',correlogram188:'[data-study=spatialCorrelogram]',distplot189:'[data-study=distanceScatter]',localMoran190:'[data-study=lisa26]',bookLISA191:'[data-study=lisa26]',localVariants192:'[data-study=medianLocal]',geary193:'[data-study=gearyLocal]',getisMaps194:'[data-study=getis]',biLisa195:'[data-study=localBi]',parallel196:'[data-linked-parallel]',multiGeary196:'[data-study=gearyMulti]',joinMaps197:'[data-study=joinLocal]',quantileMaps198:'[data-study=quantileMulti]',neighborMaps199:'[data-study=neighborMatch]',player200:'[data-study=timePlayer]',timeGroups201:'[data-study=timeEditor]',averagesChart202:'[data-study=averages]',classicFit203:'[data-study=regression]',publicSources204:'[data-study=connect]',kmlOpen205:'[data-study=connect]',excelOpen206:'#workbook65',sqliteOpen207:'#database45-layer',mapInfoOpen208:'#connect-source',gdbOpen209:'#database209-folder',saveSelected210:'#export-dialog',columnar211:'#export-dialog',documents212:'#export-dialog',vectorExport213:'#export-dialog',selectionTool214:'[data-study=table]',selectionSave215:'[data-study=table]',special216:'[data-study=table]',unary217:'[data-study=table]',pair218:'[data-study=table]',spatialLag219:'[data-study=table]',tableRates220:'[data-study=table]',dateParts221:'[data-study=table]',tableEncode222:'[data-study=table]',tableAggregate223:'[data-study=table]',tableMerge224:'[data-study=table]',tableProperties225:'[data-study=table]',shapeFiles226:'[data-study=table]',spatialJoin227:'[data-study=table]',dissolve228:'[data-study=table]',kernelWeights229:'[data-study=weights22]',weightOps230:'[data-study=weights22]',removeWeights231:'[data-study=weights22]',conditionalMap232:'[data-study=conditional]',textGroups233:'[data-study=conditional]',cartBrush234:'[data-study=cartogram]',cartImprove235:'[data-study=cartogram]',movieTime236:'[data-study=movie]',categoryTime237:'[data-study=categories]',histClick238:'.d19[data-explore=HISTOGRAM]',textBars239:'.d19[data-explore=HISTOGRAM]',timeBoxes240:'.d19[data-explore=box]',lagAxes241:'.s19',mapBrush242:'[data-study=map]',addLayer243:'#layer-settings-dialog',layerDialog244:'#layer-settings-dialog',mapNav245:'[data-study=mapView]',baseOptions246:'#base36[open]',refreshMap247:'#layer-refresh',matrixColors248:'.mx19',bubbleImage249:'.m20[data-explore=bubble]',trackball250:'.m20[data-explore="3d"]',cubeLinks251:'.m20[data-explore="3d"]',switchWeights252:'.m20[data-explore="3d"]',pcpDrag253:'.m20[data-explore=pcp]',mapLegend254:'.m20[data-explore=conditional]',conditionalBrush255:'.m20[data-explore=conditional]',eigenScore256:'[data-study=pca]',pcaLog257:'[data-study=pca]',mdsBand258:'[data-study=mds]',mdsKernel259:'[data-study=mds]',mdsSelection260:'[data-study=mds]',mdsImage261:'[data-study=mds]',mdsNeighbors262:'[data-study=mds]',tsneInterrupt263:'[data-study=tsne]',tsneSeed264:'[data-study=tsne]',clusterMap265:'[data-study=kmeans]',medoidMaps267:'.atool',wardMap269:'[data-study=ward]',densityMap270:'.region21',regionalMaps273:'.region21 [data-region-field]',zoneMaps277:'[data-study=azp]',matchMaps279:'.region21 [data-match-publish]',repairMap280:'.region21 [data-region-publish]',validationLog281:'[data-study=validity22]',validationExport282:'[data-study=validity22]',moranSave283:'.mor-root',moranImage284:'.mor-root',moranLabels285:'.mor-root',pairReport286:'.pairs23',pairImage287:'.pairs23',linkedLisa288:'[data-linked-lisa]',lisaScope289:'[data-linked-lisa]',lisaSave290:'[data-linked-lisa]',lisaAdjust291:'[data-linked-lisa]',lisaNav292:'[data-linked-lisa]',lisaBase293:'[data-linked-lisa]',lisaOnline294:'[data-linked-lisa]',lisaLayers295:'[data-linked-lisa]',lisaStyles296:'[data-linked-lisa]',transparentMap297:'.plot.map',lisaGraph298:'[data-linked-lisa]',lisaAppearance299:'[data-linked-lisa]',lisaLayout300:'[data-linked-lisa]',conditionalLisa301:'[data-conditional-lisa]',conditionalBins302:'[data-conditional-lisa]',verticalLisa303:'[data-lisa-results]',customLisa304:'[data-conditional-lisa]',textLisa305:'[data-lisa-results]',timedLisa306:'[data-lisa-results]',diffLisa307:'[data-study="diffLocal"]',linkedDiff308:'.mor-root',soloDiff309:'[data-study="diffLocal"]',ebLisa310:'[data-study="ebLocal"]',timedGeary311:'[data-study="gearyLocal"]',timedGi312:'[data-study="getis"]',crossBi313:'[data-study="localBi"]',timedBi314:'[data-linked-lisa]',multiDates315:'[data-study=gearyMulti]',binaryLists316:'[data-study='+step.split(':')[1]+']',quantileGrid317:'[data-study=quantileMulti]',matchNav318:'[data-study=neighborMatch] .nm-canvas',matchDetail319:'[data-study=neighborMatch] .nm-canvas',matchShapes320:'[data-study=neighborMatch] .nm-canvas',matchOutputs321:'[data-study=neighborMatch] .nm-canvas',matchTree322:'[data-study=neighborMatch] .nm-canvas',matchHeat323:'[data-study=neighborMatch] .nm-canvas',matchExport324:'[data-study=neighborMatch] .nm-canvas',timeGaps325:'[data-study=timeEditor]',timeBlanks326:'[data-study=timeEditor]',timePage327:'[data-study=timeEditor]',timeBinary328:'[data-study=timeEditor]',averagesText329:'[data-averages-report]',averageFiles330:'[data-study=averages]',reg331:'[data-study=regression]',report331331:'[data-regression-report]',dbfWidths336:'#variable-dialog',importWidths337:'#variable-dialog',degrees343:'.wm22',connectivityWindows344:'.wm22 [data-open-connectivity]',neighborStyles345:'[data-standalone=map] path[data-slot]',graphStyles345:'[data-standalone=graph]',navWeights346:'[data-standalone=map] .cart-tools',degreeImage347:'.wm22 .wm-chart',degreeSave348:'[data-standalone=histogram] .wm-chart',classOutline349:'[data-study=mapView] .stat-legend [data-bin]',naturalMap350:'[data-study=mapView] .stat-legend [data-bin]',primaryEdges351:'#map-image-art',rateBreaks352:'[data-study=rate] [data-rate-theme]',reviseRate353:'[data-study=rate] [data-rate-map]',rateVariable354:'[data-study=rate] [data-rate-map]',cartBreaks355:'[data-study=cartogram] [data-panel]',cartPair356:'[data-cart-outline] [data-panel]',movieControl357:'.animation #movie-play',categoryNatural358:'[data-study=cartogram] [data-panel]',categorySlider359:'[data-study=cartogram] #cartogram-custom:enabled',oneCategory360:'[data-study=categories] #category-k',histAxes361:'.d19[data-explore=HISTOGRAM]',boxAxes362:'.d19 [data-box-stat]',scatterScale363:'.s19 [data-regime=All]',bubbleScale364:'.m20 [data-multi-class="5"]',bubbleHits365:'.m20 canvas[data-layer=fallback]',cubeCamera367:'.m20[data-explore="3d"]',manyAxes368:'.m20 [data-variables40]',hundredCells369:'.m20[data-explore=conditional]',maxpCandidates370:'[data-study=maxp]',localUniPlot371:'.mor-root',timeDatabase372:'[data-study=timeEditor]',averageDatabase373:'[data-study=averages]',folderKml374:'#connect-source',sqliteTables375:'#connect-source',openParquet376:'#connect-source',openArrow377:'#connect-source',projectDetails378:'#project-information',saveWorkspace379:'#save-project',tableFormats380:'#export-dialog',seriesSpecial382:'#calculator-toggle',classicRandom383:'#calculator-toggle',replacePeriods384:'#calculator-toggle',lagPeriods385:'#calculator-toggle',asianText386:'#encode-from',numberFormat387:'#table-separators',mergeSqlite388:'#database45-layer',stackSave389:'#stack-save',referenceGrid390:'#shape-ref',addWeightsId391:'.wm22',blockWeights392:'.wm22',polygonTolerance393:'.wm22',rateCustom394:'[data-study=rate] [data-rate-map]',rateCo395:'[data-study=rate] [data-rate-map]',smoothText396:'[data-rate-map]',coSetup397:'[data-study=colocation]',networkMap398:'[data-study=colocation]',rateNetwork399:'[data-study=spatialrate]',referenceSave400:'[data-study=mapOutput] [data-rate-map]',referenceNetwork401:'[data-study=mapOutput] [data-rate-map]',saveCartSelection402:'svg[data-panel]',movieGaps403:'.animation',sparseBreaks404:'.category-editor',temporalPlots405:'.d19[data-explore=HISTOGRAM]',temporalBoxes405:'.d19[data-explore=box]',sparseAxes406:'.s19',matrixTime407:'.mx19',bubbleTime408:'.m20',cubeTime409:'[data-explore="3d"]',parallelTime410:'.m20',conditionTime411:'.m20',pcaTime412:'.atool',mdsTime413:'.atool',mdsScale414:'.atool',mdsNames415:'.atool',sneNames416:'.atool',clusterTime417:'.gdn-models',centroidSetup418:'.atool,.region21',weightedHierarchy419:'.gdn-models',densityTime420:'.region21',regionPeriods421:'.region21',fractionalLimits422:'.atool',indicatorPeriods423:'.region21',moranClock424:'.mor-root',distancePeriods425:'.pairs23',sparseLisa426:'[data-linked-lisa]',binaryPeriods427:'.lisa-root',matchPeriods428:'.nm-root',correlationClock429:'.pairs23',averageScale430:'.avg20',regressionPeriods431:'.reg-classic',gdbTable432:'#database209-folder',packageTables433:'#database45-layer',attributePackage434:'#export-format',attributeStack435:'#merge-source',mergePackage436:'#merge-source',kmlGrid437:'#shape-ref',joinFolder438:'#join-source',weightPeriods439:'.wm22',ratePeriods440:'[data-study=rate]',rateClock441:'[data-study=rate]',cartClock442:'[data-study=cartogram]',movieTies443:'.animation',frequency444:'.category-editor',categoryBrush445:'.category-editor',categoryImage446:'.category-editor',plotSize447:'.xp-root',matrixBitmap448:'.mx19',plotLayout449:'.m20',facetImage450:'.m20[data-explore=conditional]',mdsCube452:'.atool,.m20[data-explore="3d"]',sneLog453:'.atool',partitionReport455:'.gdn-models',summaryText456:'.atool',treeText457:'.gdn-models',densityText458:'.region21',repairReport459:'.region21',regionText460:'.region21',zoningReport461:'.atool',clusterWindow462:'.region21, [data-validation-window]',reference463:'.mor-root',distanceSlider464:'.pairs23',significanceBands465:'[data-linked-lisa]',inferenceSettings466:'.lisa-root, [data-linked-lisa]',resultFields467:'.lisa-root',joinInference468:'.lisa-root',sparseJoin469:'.lisa-root',matchOutputs470:'.nm-root',timePair471:'.time20',averagePeriods472:'.avg20',regressionLists473:'.reg-classic',overlayFolder475:'#layer-settings-dialog',menuLanguage478:'[data-study=preferences]',tableDefaults479:'[data-study=preferences]',csvTypes480:'[data-study=preferences]',sampleCatalog486:'#connect-source',sourceTimeout488:'.pref128',sqliteMetadata489:'.pref128',datePrefs490:'.pref128',mixedDates491:'.variable-preview',autoStop492:'.pref128',metadataPg493:'#postgis-layer',mergeCsv494:'#merge-csv',connectPanel495:'.pref128',mapAlpha496:'#layer-styles,[data-legend-item],#map-image-art',independentAlpha497:'[data-study=mapView] svg[data-panel],[data-study=cartogram] svg[data-panel]',cartLayout498:'[data-study=cartogram]',mapLayout499:'[data-study=mapView]',navMap500:'[data-study=mapView]',mapBrush501:'[data-study=mapView]',mapStatus502:'[data-study=mapView]',mapOverlap503:'[data-study=mapView]',mapShapes504:'[data-study=mapView]',mapHeat505:'[data-study=mapView]',independentColors506:'[data-study=mapView]',transparencyProfile507:'.profile-transparency',plotOpacity508:'.plot-profile,.s19',switchReplay510:'[data-study=mapView]',restoreConnectivity511:'.wm22',linkedScatterStyle512:'.mor-root',cartFrame513:'[data-cart-outline]',mergePeriods514:'#tools-ready',timeGapsExport515:'[data-study=timeEditor]',coincidentDensity516:'.region21',bankUnits517:'.region21',screenLayout518:'.floating',windowMenu519:'.pref128',bandIsolates520:'.wm22',moranIsolates521:'.mor-root',regionalIslands523:'.region21',regressionIsolates524:'[data-study=regression]',matrix163:'.mx19',pref162:'.pref128',hist161:'.d19[data-explore=HISTOGRAM]',box161:'.d19[data-explore=box]',scatter161:'.s19',category:'.category-editor',animation:'.animation',map:'.stat-view',legend:'.stat-view',rate:'.rate-setup',missing:'.missing-weights'})[step.split(':')[0]]||(step.startsWith('rate-')?'.rate-setup':'.wm22'))+")")))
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
      let w=label==='saveProject'?BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('?dialog=saveProject')):label==='information'?BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('?dialog=information')):label==='csv'?csvWindow():label==='connect'?require('./source-window.cjs').sourceWindow():windowFor(label==='table'?'table':'study');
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
      const w=require('./source-window.cjs').sourceWindow();
      return w.webContents.executeJavaScript('('+fn.toString()+')('+json+')');
    },
    async gridDatabase(name){
      if(!['towns207.sqlite','Grid390.gpkg'].includes(name))throw Error(name);
      const encoded=fs.readFileSync(path.join(path.dirname(process.argv[2]),name),'base64');
      return windowFor('table').webContents.executeJavaScript('('+require('./visit390.cjs').attach.toString()+')('+JSON.stringify(name)+','+JSON.stringify(encoded)+')');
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
      const w=require('./source-window.cjs').sourceWindow();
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
