const local=host=>host==='127.0.0.1'||host==='localhost';
function server(host,port){
  if(!port)return 'Database port is empty. Please input one.';
  if(typeof port!=='string'||!/^\d{1,5}$/.test(port)||Number(port)<1||Number(port)>65535)return 'Enter a port from 1 to 65535.';
  if(!host)return 'Please input database host.';
  if(typeof host!=='string'||host.length>253||host.split('.').some(p=>!/^([a-z0-9]|[a-z0-9][a-z0-9-]{0,61}[a-z0-9])$/i.test(p)))
    return 'Enter a single database host name.';
}
function validate(o){
  const text=(s,n)=>typeof s==='string'&&s.length<=n&&!s.includes('\0');
  if(!o||typeof o!=='object')return 'Check database settings.';
  return server(o.host,o.port)||
    (!(text(o.database,255)&&o.database.trim())?'Enter the database name.':
    !(text(o.user,255)&&o.user.trim())?'Enter the user name.':
    !text(o.password,1024)||o.layer!==undefined&&!text(o.layer,512)?'Check database settings.':null);
}
function tableName(name){
  if(typeof name!=='string'||!name.trim()||/[\x00-\x1f\x7f]/.test(name)||new TextEncoder().encode(name).length>63)
    return 'Use a PostgreSQL identifier up to 63 bytes.';
}
module.exports={validate,local,server,tableName};
