'use strict';
const {BrowserWindow,ipcMain,dialog}=require('electron');
const {randomUUID}=require('node:crypto');
const path=require('node:path');
const fs=require('node:fs/promises');
const {compose,parseFile,office,textTypes}=require('./documents.cjs');
async function pdfText(data){
  const window=new BrowserWindow({width:200,height:200,show:false,skipTaskbar:true,focusable:false,
    webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,preload:path.join(__dirname,'pdf-preload.cjs'),
     partition:'pdf-'+randomUUID()}});
  const wc=window.webContents;
  wc.setWindowOpenHandler(()=>({action:'deny'}));wc.on('will-navigate',event=>event.preventDefault());
  wc.session.setPermissionRequestHandler((_w,_q,cb)=>cb(false));
  const key='pageText';
  let timer,listener;
  try{
    await wc.loadFile(path.join(__dirname,'..','Renderer','pdf.html'));
    return await new Promise((resolve,reject)=>{
      const fail=()=>reject(Error('Не удалось прочитать PDF. Проверь размер файла и пароль.'));
      timer=setTimeout(fail,21000);
      wc.once('render-process-gone',fail);
      listener=(event,payload)=>{
        if(event.sender!==wc)return;
        if(!payload||typeof payload.text!=='string')return fail();
        resolve({text:payload.text.slice(0,220000),truncated:!!payload.truncated});
      };
      ipcMain.on(key,listener);wc.send('pageBytes',data);
    });
  }finally{clearTimeout(timer);if(listener)ipcMain.off(key,listener);if(!window.isDestroyed())window.destroy()}
}
async function pickPaper(window){
  const result=await dialog.showOpenDialog(window,{title:'Загрузить текст в редактор',properties:['openFile'],
    filters:[{name:'Текст и документы',extensions:[...office,'pdf',...textTypes]}]});
  if(result.canceled)return;
  return parseFile(result.filePaths[0],pdfText);
}
async function writePaper(window,{format,title,text}){
  if(![...office,'txt','md'].includes(format))throw Error('Выбери формат документа.');
  const name=String(title||'Vesper').replace(/[\\/:*?"<>|\x00-\x1f]/g,'').trim().slice(0,88)||'Vesper';
  const save=await dialog.showSaveDialog(window,{title:'Сохранить новый файл',defaultPath:name+'.'+format,
    filters:[{name:format.toUpperCase(),extensions:[format]}]});
  if(save.canceled)return;
  if(path.extname(save.filePath).toLowerCase()!=='.'+format)throw Error('Оставь расширение .'+format);
  const bytes=await compose(format,name,text);
  await fs.writeFile(save.filePath,bytes);
  return path.basename(save.filePath);
}
async function printPaper(title,body){
  if(typeof body!=='string'||body.length>220000)throw Error('Для PDF нужен текст до 220 000 знаков.');
  const window=new BrowserWindow({width:720,height:920,show:false,skipTaskbar:true,focusable:false,
    webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,partition:'print-'+randomUUID()}});
  const wc=window.webContents;
  wc.setWindowOpenHandler(()=>({action:'deny'}));wc.on('will-navigate',event=>event.preventDefault());
  wc.session.setPermissionRequestHandler((_w,_q,cb)=>cb(false));
  try{
    await wc.loadFile(path.join(__dirname,'..','Renderer','print.html'));
    await wc.executeJavaScript('document.querySelector("h1").textContent='+JSON.stringify(String(title))+';document.querySelector("div").textContent='+JSON.stringify(body)+';document.fonts.ready.then(()=>true)');
    const pdf=await wc.printToPDF({printBackground:true,pageSize:'A4',preferCSSPageSize:true});
    if(pdf.subarray(0,5).toString()!=='%PDF-'||!pdf.subarray(-1030).includes('%%EOF'))throw Error('Проверка PDF не прошла.');
    return pdf;
  }finally{if(!window.isDestroyed())window.destroy()}
}
module.exports={pickPaper,pdfText,writePaper,printPaper};

