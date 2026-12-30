const textbook=require('../desktop-textbook.mts').default;
const {visitCarjackingsTimeSeries}=require('./carjackings-time-series.cjs');
module.exports=args=>textbook(43,h=>visitCarjackingsTimeSeries({...h,
  async mapPointer(phase,[x,y]){
    const {brush,brushReports,until,errors}=args;
    const n=brushReports.length;
    brush(['BRUSH','MAP',phase,x,y,'replace'].join(' '));
    await until(()=>brushReports.length>n||errors.length,'Map input '+phase);
    const report=brushReports.at(-1);
    if(errors.length||report?.phase!==phase||report.kind!=='MAP'||report.active!==(phase!=='up')||
        (phase==='up'&&!report.box))throw Error('Map gesture '+phase+' failed '+errors);
  }
}))(args);
