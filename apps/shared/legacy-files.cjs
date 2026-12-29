// Only the File tab's general and project pickers accept companion files.
const companions=['geojson','gal','gwt'];
const maxXmlBytes=2*1024*1024, maxGeoBytes=64*1024*1024, maxWeightsBytes=256*1024;
const isCompanion=name=>companions.includes(name.split('.').pop().toLowerCase());
function xmlHeader(bytes){
  // A DuckDB checksum can itself start with '<'.
  return String.fromCharCode(...bytes.subarray(8,12))!=='DUCK' &&
    /^\s*</.test(new TextDecoder().decode(bytes));
}
module.exports={companions,isCompanion,maxXmlBytes,maxGeoBytes,maxWeightsBytes,xmlHeader};
