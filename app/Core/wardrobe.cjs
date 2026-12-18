'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const {createHash}=require('node:crypto');
function inspect(bytes){
  if(bytes.length<30||bytes.length>134217728||bytes.toString('utf8',0,4)!=='glTF'||bytes.readUInt32LE(4)!==2||
      bytes.readUInt32LE(8)!==bytes.length||bytes.toString('utf8',16,20)!=='JSON')throw Error('Нужен файл VRM или GLB на основе glTF 2.0 до 128 МБ.');
  const size=bytes.readUInt32LE(12);
  if(size>Math.min(16777216,bytes.length-20))throw Error('Слишком большая таблица glTF.');
  const j=JSON.parse(bytes.subarray(20,20+size).toString('utf8'));
  if(!j.meshes?.length||!j.skins?.length||!j.nodes?.length)throw Error('У модели должен быть скелет.');
  if((j.images||[]).length>160||j.nodes.length>12000||j.meshes.length>2400)throw Error('Эта модель слишком велика для рабочего стола.');
  if(j.buffers?.length!==1||[...j.buffers,...j.images||[]].some(x=>x.uri!==undefined))throw Error('Собери модель в один файл со встроенными текстурами.');
  if((j.images||[]).some(x=>!['image/png','image/jpeg','image/webp'].includes(x.mimeType)))throw Error('Для текстур используй PNG, JPEG или WebP.');
  if((j.accessors||[]).some(x=>!Number.isInteger(x.count)||x.count>6000000||x.count<1))throw Error('Некорректная геометрия.');
  const format=j.extensions?.VRMC_vrm?'VRM 1.0':j.extensions?.VRM?'VRM 0.x':'GLB';
  if(format==='GLB'&&!j.nodes.some(n=>/^(?:mixamorig[:_ ]*)?(?:hips|pelvis)$/i.test(n.name||'')))throw Error('Для GLB нужен гуманоидный скелет с Hips или Pelvis.');
  return {format,meshes:j.meshes.length};
}
class Wardrobe{
  constructor(folder,state){
    this.dir=path.join(folder,'wardrobe');this.state=state;
    this.state.wardrobe??=[];
  }
  path(id){
    if(!/^[a-f0-9]{32}$/.test(id))throw Error('Неизвестный образ.');
    return path.join(this.dir,id+'.glb');
  }
  async add(file){
    if((await fs.stat(file)).size>134217728)throw Error('Уменьши файл до 128 МБ.');
    const bytes=await fs.readFile(file);
    const info=inspect(bytes);
    const id=createHash('sha256').update(bytes).digest('hex').slice(0,32);
    const item={id,name:path.basename(file),...info};
    await fs.mkdir(this.dir,{recursive:true});
    await fs.writeFile(this.path(id),bytes,{flag:'wx'}).catch(e=>{if(e.code!=='EEXIST')throw e});
    if(!this.state.wardrobe.some(v=>v.id===id))this.state.wardrobe.push(item);
    return item;
  }
  async read(id){
    if(!this.state.wardrobe.some(v=>v.id===id))throw Error('Модель не найдена.');
    const bytes=await fs.readFile(this.path(id));
    inspect(bytes);
    return bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
  }
  async remove(id){
    if(!this.state.wardrobe.some(v=>v.id===id))return;
    if(id===this.state.settings.outfit)this.state.settings.outfit='';
    await fs.unlink(this.path(id)).catch(e=>{if(e.code!=='ENOENT')throw e});
    this.state.wardrobe=this.state.wardrobe.filter(v=>v.id!==id);
  }
}
module.exports={inspect,Wardrobe};
