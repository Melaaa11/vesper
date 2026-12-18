import * as PDF from '../Vendor/extras/pdf.min.mjs';
PDF.GlobalWorkerOptions.workerSrc=new URL('../Vendor/extras/pdf.worker.min.mjs',import.meta.url).href;
window.paper.open(async data=>{
  let task;
  try{
    task=PDF.getDocument({data:new Uint8Array(data),disableFontFace:true,useSystemFonts:false,
      isEvalSupported:false,useWasm:false,stopAtErrors:false,maxImageSize:0});
    const pdf=await task.promise;
    let text='',pages=0;
    for(let i=1;i<=Math.min(pdf.numPages,128)&&text.length<220000;i++){
      const page=await pdf.getPage(i);
      const content=await page.getTextContent();
      const pageText=content.items.map(o=>o.str+(o.hasEOL?'\n':' ')).join('').replace(/ +\n/g,'\n').trim();
      if(pageText)text+='Страница '+i+'\n'+pageText+'\n\n';
      page.cleanup();pages=i;
    }
    window.paper.done({text:text.slice(0,220000),truncated:pages<pdf.numPages||text.length>220000});
  }catch{window.paper.done(null)}
  finally{await task?.destroy()}
});
