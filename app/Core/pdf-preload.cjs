const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('paper',{
  open:fn=>ipcRenderer.once('pageBytes',(_,data)=>fn(data)),
  done:result=>ipcRenderer.send('pageText',result)
});
