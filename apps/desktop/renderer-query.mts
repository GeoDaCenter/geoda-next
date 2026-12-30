// A dedicated reply port keeps queries scoped to the target renderer.
import {MessageChannelMain,type BrowserWindow} from 'electron';
export async function rendererQuery(win: BrowserWindow|null,
  channel: 'lisa-parent'|'lisa-map'|'preview-query',args: unknown,timeout=5000): Promise<unknown>{
  if(!win||win.isDestroyed())throw Error('Closed window.');
  const {port1,port2}=new MessageChannelMain();
  let timer: NodeJS.Timeout|undefined;
  try{
    return await new Promise((resolve,reject)=>{
      timer=setTimeout(()=>reject(Error('Window unavailable.')),timeout);
      port1.once('message',({data}: {data: unknown})=>{
        if(!data||typeof data!=='object')return reject(Error('Invalid renderer reply.'));
        if('error' in data)return reject(Error(String(data.error)));
        if(!('result' in data))return reject(Error('Missing renderer reply.'));
        resolve(data.result);
      });
      port1.start();
      win.webContents.postMessage(channel,args,[port2]);
    });
  }finally{
    clearTimeout(timer);
    port1.close();
  }
};
