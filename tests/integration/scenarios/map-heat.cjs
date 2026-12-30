async function mapHeat(host){
  return require('./match-heat.cjs').matchHeat(host,true);
}
module.exports={mapHeat};
