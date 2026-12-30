// Only the File tab's general and project pickers accept companion files.
export const companions=['geojson','gal','gwt'];
export const maxXmlBytes=2*1024*1024, maxGeoBytes=64*1024*1024, maxWeightsBytes=256*1024;
export const isCompanion=(name: string)=>companions.includes(name.slice(name.lastIndexOf('.')+1).toLowerCase());
export function xmlHeader(bytes: Uint8Array){
  // A DuckDB checksum can itself start with '<'.
  return String.fromCharCode(...bytes.subarray(8,12))!=='DUCK' &&
    /^\s*</.test(new TextDecoder().decode(bytes));
}
export default {companions,isCompanion,maxXmlBytes,maxGeoBytes,maxWeightsBytes,xmlHeader};
