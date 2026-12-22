// File → Open. The native chooser accepts a primary file. In a browser
// users also grant access to the individual sidecars of a Shapefile.
const formats=[
  ['shp','ESRI Shapefile',['shp','zip'],['shx','dbf','prj','cpg']],
  ['gdb','ESRI File Geodatabase',['gdb']],
  ['json','GeoJSON',['geojson','json']],
  ['gpkg','GeoPackage',['gpkg']],
  ['parquet','GeoParquet',['parquet']],
  ['arrow','GeoArrow',['arrow']],
  ['sqlite','SQLite/SpatiaLite',['sqlite']],
  ['gml','Geography Markup Language',['gml']],
  ['kml','Keyhole Markup Language',['kml']],
  ['mapinfo','MapInfo',['tab','mif','mid'],['dat','map','id','ind']],
  ['fgb','FlatGeobuf',['fgb']],
  ['csv','Delimited text',['csv','tsv']],
  ['dbf','dBASE table',['dbf']],
  ['workbook','Excel or OpenDocument',['xlsx','ods','xls']],
  ['project','GeoDa Next project',['gda','gdan']],
];
const extensions=(add=false)=>formats.filter(([id])=>id!=='gdb'&&(!add||id!=='project')).flatMap(([, ,list])=>list);
const filter=id=>formats.find(item=>item[0]===id);
function accept(id){
  const selected=filter(id);
  const list=selected?[selected]:formats.filter(([id])=>id!=='gdb');
  return [...new Set(list.flatMap(([, ,primary,extra=[]])=>[...primary,...extra]))].map(s=>'.'+s).join(',');
}
const tabular=/\.(xlsx|ods|dbf|xls)$/i;
const legacy='Legacy Excel .xls expects a binary workbook. Save other spreadsheets as .xlsx, .ods or CSV.';
module.exports={tabular,legacy,formats,filter,extensions,accept};
