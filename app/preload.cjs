const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('vesper',{
  run:async (kind,data)=>{
    const result=await ipcRenderer.invoke('command',kind,data);
    if(result?.error)throw Error(result.error);
    return result?.value;
  },
  live:(kind,data)=>ipcRenderer.send('live',kind,data),
  listen:fn=>ipcRenderer.on('event',(_event,kind,data)=>fn(kind,data))
});
