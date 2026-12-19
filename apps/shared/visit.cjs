// Only a single numbered driver may be selected. The number is used to
// construct local module names in both test harnesses.
function single(args,pattern) {
  const ids=args.map(s=>pattern.exec(s)).filter(Boolean).map(m=>Number(m[1]));
  if(!ids.length)return null;
  if(ids.length!==1||!Number.isInteger(ids[0])||ids[0]<17||ids[0]>999)
    throw Error('Expected a single textbook visit number between 17 and 999');
  return ids[0];
}
const nativeVisit=env=>single(Object.keys(env).filter(k=>env[k]==='1'),/^GEODA_BOOK(\d+)$/);
const webVisit=argv=>single(argv,/^--book(\d+)$/);
module.exports={nativeVisit,webVisit};
