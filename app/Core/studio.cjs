const {nativeImage,dialog}=require('electron');
const path=require('node:path');
const fs=require('node:fs/promises');
const {randomUUID}=require('node:crypto');

function studio(folder,settings,update){
  const filename=path.join(folder,'studio.jpg');
  async function store(image){
    if(image.isEmpty())throw Error('Не удалось прочитать изображение.');
    const {width,height}=image.getSize();
    if(Math.max(width,height)>2560)image=image.resize(width>height?{width:2560}:{height:2560});
    const tmp=filename+'.tmp';
    await fs.writeFile(tmp,image.toJPEG(93));await fs.rename(tmp,filename);
    settings.wall=randomUUID();update();
    return true;
  }
  async function command(owner,{op,png}){
    if(op==='background'){
      const result=await dialog.showOpenDialog(owner,{title:'Фон для студии Крул',properties:['openFile'],
        filters:[{name:'Изображение',extensions:['jpg','jpeg','png','webp']} ]});
      if(result.canceled)return;
      const file=result.filePaths[0];
      if((await fs.stat(file)).size>24*1024*1024)throw Error('Выбери изображение до 24 МБ.');
      return store(nativeImage.createFromPath(file));
    }
    if(op==='clear'){
      await fs.rm(filename,{force:true});settings.wall='';update();return true;
    }
    if(op==='load'){
      if(!settings.wall)return '';
      try{return 'data:image/jpeg;base64,'+(await fs.readFile(filename)).toString('base64')}catch{return ''}
    }
    if(op==='save'){
      if(!png||typeof png!=='string'||png.length>36*1024*1024)throw Error('Кадр недоступен.');
      const bytes=Buffer.from(png,'base64');
      if(!bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))||bytes.readUInt32BE(16)>4096||bytes.readUInt32BE(20)>4096)throw Error('Проверь формат кадра.');
      const result=await dialog.showSaveDialog(owner,{title:'Сохранить кадр Крул',
        defaultPath:'Крул — '+new Date().toISOString().slice(0,19).replace(/[T:]/g,'-')+'.png',
        filters:[{name:'Снимок в PNG',extensions:['png']}]});
      if(result.canceled)return false;
      if(!result.filePath.toLowerCase().endsWith('.png'))throw Error('Оставь расширение .png.');
      await fs.writeFile(result.filePath,bytes);
      return true;
    }
  }
  return {command,store};
}
module.exports={studio};

