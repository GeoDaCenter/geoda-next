export function cycles(value:string|undefined){
  const count=Number(value??0);
  if(!Number.isInteger(count)||count<0||count>90)throw Error('GEODA_LESSON_CYCLES must be 0 to 90');
  return count;
}

// Only a single numbered driver may be selected. The number is used to
// construct local module names in both test harnesses.
function single(args: readonly string[],pattern: RegExp) {
  const ids=args.map(s=>pattern.exec(s)).filter(m=>m!==null).map(m=>Number(m[1]));
  if(!ids.length)return null;
  const [id]=ids;
  if(ids.length!==1||id===undefined||!Number.isInteger(id)||id<17||id>999)
    throw Error('Expected a single textbook visit number between 17 and 999');
  return id;
}
const nativeVisit=(env: Record<string,string|undefined>)=>single(Object.keys(env).filter(k=>env[k]==='1'),/^GEODA_BOOK(\d+)$/);
const webVisit=(argv: readonly string[])=>single(argv,/^--book(\d+)$/);
export {nativeVisit,webVisit};
