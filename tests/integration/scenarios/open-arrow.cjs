const {openColumnar}=require('./open-parquet.cjs');
const openArrow=host=>openColumnar(host,'arrow');
module.exports={openArrow};
