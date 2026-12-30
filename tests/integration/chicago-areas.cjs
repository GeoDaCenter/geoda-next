// The six boundary attributes shared by the current dataset and Figures
// 2.6 and 2.23. The source already contains the profile data, split it by ID.
function chicagoAreaFields(){
  const data=JSON.parse(require('node:fs').readFileSync('assets/demo/ChicagoCCA.geojson'));
  const names=Object.keys(require('../reference/gml-figure.json').first);
  for(const f of data.features)
    f.properties=Object.fromEntries(names.map(k=>[k,f.properties[k]]));
  return data;
}
module.exports={chicagoAreaFields};
