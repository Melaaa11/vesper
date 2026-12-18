'use strict';
const fs=require('node:fs/promises');
const {constants}=require('node:fs');
const {randomUUID,createHash}=require('node:crypto');
const path=require('node:path');
const {office,textTypes}=require('./documents.cjs');
const ext=file=>path.extname(file).toLowerCase().slice(1);
const same=(a,b)=>path.resolve(a).toLowerCase()===path.resolve(b).toLowerCase();
const inside=(root,file)=>{
  const rel=path.relative(root,file);
  return !rel||rel!=='..'&&!rel.startsWith('..'+path.sep)&&!path.isAbsolute(rel);
};
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const member=value=>/^(?:\..*|aux|con|conin\$|conout\$|nul|prn|com[0-9¹²³]|lpt[0-9¹²³])(?:\..*)?$/iu.test(value)
  ||/[\u0000-\u001f:"<>*?|\u202a-\u202e\u2066-\u2069]|[ .]$/u.test(value)||!value||value.length>240;
const forbidden=/^(?:AppData|Windows|ProgramData|Program Files(?: \(x86\))?|System Volume Information|\$Recycle\.Bin|Startup|Автозагрузка|node_modules|избранное системы|Cookies|Login Data|known_hosts|credentials(?:\.\w+)?|desktop\.ini|id_(?:rsa|ed25519)|NTUSER.*)$/iu;
const plain=new Set(['txt','md','csv','log','srt','ass','vtt',...office]);
function safeParts(value){
  if(typeof value!=='string'||value.includes('\0')||/^[\\/]{2}|^[a-z]:(?![\\/])/i.test(value))throw Error('Нужен путь на локальном диске.');
  const rel=value.slice(path.parse(value).root.length);
  if(!rel||rel.split(/[\\/]/).some(s=>member(s)||forbidden.test(s)))throw Error('Проверь имя и путь. Системные, скрытые и служебные папки недоступны.');
}
const stat=async file=>{try{return await fs.lstat(file)}catch(e){if(e.code!=='ENOENT')throw e}};
async function revision(file,folder=false){
  const item=await stat(file);
  if(!item)return null;
  if(item.isSymbolicLink()||!(folder?item.isDirectory():item.isFile()))throw Error('Выбери обычный '+(folder?'каталог.':'файл без ссылки.'));
  if(folder)return {folder:true};
  if(item.size>25*1024*1024)throw Error('Файл больше 25 МБ.');
  const bytes=await fs.readFile(file);
  if(bytes.length>25*1024*1024)throw Error('Файл больше 25 МБ.');
  return {bytes,hash:digest(bytes),multiple:item.nlink>1};
}
function decode(bytes){
  let encoding='utf8',preamble=0;
  if(bytes[0]===255&&bytes[1]===254){encoding='utf16le';preamble=2}
  else if(bytes[0]===239&&bytes[1]===187&&bytes[2]===191)preamble=3;
  const raw=bytes.subarray(preamble);
  let text=raw.toString(encoding);
  if(!Buffer.from(text,encoding).equals(raw)){
    encoding='windows-1251';text=new TextDecoder(encoding).decode(raw);
  }
  if(text.includes('\0'))throw Error('Похоже на двоичный файл. Изменять его как текст нельзя.');
  const encode=value=>{
    if(encoding!=='windows-1251')return Buffer.concat([bytes.subarray(0,preamble),Buffer.from(value,encoding)]);
    const decoder=new TextDecoder('windows-1251'),reverse=new Map();
    for(let i=0;i<256;i++)reverse.set(decoder.decode(Uint8Array.of(i)),i);
    return Buffer.from(Array.from(value,ch=>{
      if(!reverse.has(ch))throw Error('В Windows-1251 нет символа «'+ch+'». Сохрани этот текст в новом файле UTF-8.');
      return reverse.get(ch);
    }));
  };
  if(!encode(text).equals(bytes))throw Error('Не удалось определить исходную кодировку.');
  return {text,encode,eol:/\r\n/.test(text)?'\r\n':'\n',encoding};
}
async function synced(file,bytes){
  const handle=await fs.open(file,'wx',0o600);
  try{await handle.writeFile(bytes);await handle.sync()}finally{await handle.close()}
}
async function commit(file,bytes,expected,signal,check){
  const temp=path.join(path.dirname(file),'.vesper-'+randomUUID()+'.tmp');
  let staged=false,done=false;
  try{
    await synced(temp,bytes);staged=true;
    const target=digest(bytes);
    if((await revision(temp))?.hash!==target)throw Error('Не прошла проверка временной копии.');
    if(check)await check(file);
    const before=await revision(file);
    if((before?.hash??null)!==expected||before?.multiple)throw Error('Файл уже изменился или имеет другую ссылку. Заново открой его перед правкой.');
    signal?.throwIfAborted();
    if(before){
      await fs.rename(temp,file);staged=false;
    }else{
      // COPYFILE_EXCL keeps an intervening newly-created file untouched.
      await fs.copyFile(temp,file,constants.COPYFILE_EXCL);
    }
    done=true;
    const result=await revision(file);
    if(result?.hash!==target)throw Error('Содержимое на диске не совпадает с подготовленной версией.');
    return target;
  }catch(e){
    if(done)throw Error('Запись завершилась, но проверить результат не удалось. Проверь «'+path.basename(file)+'» перед повтором. '+e.message);
    throw e;
  }finally{if(staged)await fs.unlink(temp).catch(()=>{})}
}
function readableError(e){
  return ({ENOENT:'Нет указанной папки или файла. Проверь путь или выбери файл через скрепку.',
    EACCES:'Windows не дала доступа к этому файлу. Выбери доступную папку.',
    ENOTDIR:'Часть указанного пути ведёт к файлу вместо папки.',
    EEXIST:'Такое имя уже существует. Выбери другое имя.',
    EBUSY:'Файл занят. Закрой его в другой программе и повтори правку.',
    EPERM:'Windows отказала в записи. Файл может быть открыт в другой программе или доступен только для чтения.',
    ENOSPC:'На диске закончилось место.',ENAMETOOLONG:'Имя файла или путь слишком длинные.'})[e?.code]||e.message||'Ошибка доступа к файлу.';
}
class FileSpace{
  constructor({locations,state,blocked=[]}){
    this.locations=locations;this.state=state;
    this.blocked=blocked.filter(Boolean);this.picks=new Set();
    if(!Array.isArray(state.folders))state.folders=[];
  }
  get root(){return this.state.workFolder||path.join(this.locations.desktop,'CODEX')}
  get roots(){return [...new Set([this.root,...Object.values(this.locations),...this.state.folders])]}
  async allow(file,isFolder=false){
    safeParts(file);
    const actual=await fs.realpath(file);
    if(!same(actual,file)||this.blocked.some(folder=>inside(folder,actual)))throw Error('Не могу выбрать папку приложения или ссылку.');
    await revision(actual,isFolder);
    if(isFolder){
      if(!this.state.folders.some(f=>same(f,actual)))this.state.folders.push(actual);
      this.state.workFolder=actual;
    }else this.picks.add(actual.toLowerCase());
    return actual;
  }
  async check(file){
    safeParts(file);
    if(!path.isAbsolute(file)||this.blocked.some(folder=>inside(folder,file)))throw Error('Не меняю файлы самой Vesper, системы и её настроек.');
    const picked=this.picks.has(file.toLowerCase());
    const root=this.roots.find(r=>inside(r,file))||(picked?path.dirname(file):null);
    if(!root)throw Error('Сначала выбери папку через «Файлы» или прикрепи сам файл. Путь вне доступных папок.');
    let part=path.parse(file).root;
    for(const segment of file.slice(part.length).split(path.sep)){
      part=path.join(part,segment);
      const entry=await stat(part);
      if(!entry)break;
      if(entry.isSymbolicLink())throw Error('В пути есть ссылка. Выбери исходную папку.');
      if(!same(await fs.realpath(part),part))throw Error('Этот путь ведёт в другую папку.');
    }
    return file;
  }
  async target(plan,{selected,last,create=false,folder=false}={}){
    const from=selected||last;
    const matching=from&&plan.name&&plan.name.toLowerCase()===path.basename(from).toLowerCase();
    if(!plan.location&&!plan.directory&&from&&(plan.useRef||!create&&(!plan.name||matching)))return this.check(from);
    let name=plan.name||'';
    const root=this.locations[plan.location]||this.root;
    if(!name&&folder&&!create&&!plan.directory)return this.check(root);
    if(!name){
      if(!create||folder)throw Error('Какой '+(folder?'папке дать имя? Например, «создай папку Уроки».':'файл нужен? Назови его с расширением или прикрепи через скрепку.'));
      name=({xlsx:'Таблица',docx:'Документ',pptx:'Презентация',html:'Страница',py:'Пример',md:'Заметка'})[plan.suffix]||'Новый документ';
    }
    if(!folder&&!path.extname(name))name+='.'+(plan.suffix||'txt');
    if(!folder&&![...office,...textTypes,'pdf'].includes(ext(name)))throw Error('Формат «'+path.extname(name)+'» пока недоступен. Выбери текст, код, Word, Excel или PowerPoint.');
    safeParts(name);
    if(plan.directory)safeParts(plan.directory);
    if(path.isAbsolute(name)&&plan.location)throw Error('Укажи либо полный путь, либо папку назначения.');
    const file=path.resolve(root,plan.directory||'',name);
    await this.check(file);
    if(!create&&!plan.location&&!plan.directory&&!path.isAbsolute(name)&&!await stat(file)){
      const matches=[];
      for(const location of this.roots){
        const f=path.resolve(location,name);
        if(!await stat(f))continue;
        if(!matches.some(m=>same(m,f)))matches.push(f);
      }
      if(matches.length>1)throw Error('Есть несколько файлов с таким именем. Уточни папку или прикрепи нужный файл.');
      if(matches.length)return this.check(matches[0]);
    }
    if(create&&!plan.name)return this.available(file);
    return file;
  }
  async available(file){
    let name=file;
    for(let i=2;i<1000;i++){
      if(!await stat(name))return name;
      name=file.slice(0,-path.extname(file).length)+' ('+i+')'+path.extname(file);
    }
    throw Error('Укажи уникальное имя.');
  }
}
module.exports={FileSpace,decode,synced,revision,stat,ext,plain,inside,same,commit,readableError,digest};
