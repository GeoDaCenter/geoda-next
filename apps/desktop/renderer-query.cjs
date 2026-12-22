// A dedicated reply port keeps queries scoped to the target renderer.
const {MessageChannelMain}=require('electron');
module.exports=async function rendererQuery(win,channel,args,timeout=5000){
  if(!win||win.isDestroyed())throw Error('Closed window.');
  const {port1,port2}=new MessageChannelMain();
  let timer;
  try{
    return await new Promise((resolve,reject)=>{
      timer=setTimeout(()=>reject(Error('Window unavailable.')),timeout);
      port1.once('message',({data})=>data.error?reject(Error(data.error)):resolve(data.result));
      port1.start();
      win.webContents.postMessage(channel,args,[port2]);
    });
  }finally{
    clearTimeout(timer);
    port1.close();
  }
};
