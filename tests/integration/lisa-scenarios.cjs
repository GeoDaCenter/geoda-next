const {lisaExercise,conditionalExercise,scopeExercise}=require('./lisa-map.cjs');
const {pairedExercise,ratesExercise,directionsExercise}=require('./lisa-pair.cjs');
const lessons={windows:require('./map-windows.cjs'),reference:require('./match-reference.cjs'),cores:require('./lisa-multi.cjs').cores,multi:require('./lisa-multi.cjs'),1:lisaExercise,conditional:conditionalExercise,scope:scopeExercise,
  pair:pairedExercise,rates:ratesExercise,directions:directionsExercise};
module.exports=name=>{
  if(!name||name==='0')return null;
  if(!Object.hasOwn(lessons,name))throw Error('Unknown LISA scenario '+name);
  return lessons[name];
};
