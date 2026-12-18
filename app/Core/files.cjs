'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const {fileIntent}=require('./file-intent.cjs');
const {FileSpace,decode,synced,revision,stat,ext,plain,inside,same,commit,readableError,digest}=require('./file-space.cjs');
const {writeContent,fenced}=require('./file-author.cjs');
const {office,officeText,textTypes,compose}=require('./documents.cjs');
const {changeOffice}=require('./office-change.cjs');

const fileLabel=file=>path.basename(file,path.extname(file));
const isOffice=file=>office.includes(ext(file));
const readable=(bytes,file)=>isOffice(file)?officeText(bytes,ext(file)):decode(bytes).text;
const lineBreaks=(value,eol)=>value.replace(/\r\n|\r|\n/g,eol);
const preview=text=>text.length>220000?text.slice(0,200000)+'\n[…]\n'+text.slice(-18000):text;
const allowedFile=name=>[...textTypes,...office,'pdf'].includes(ext(name));
function modify(original,plan){
  const {text,encode,eol}=decode(original);
  const added=lineBreaks(plan.body??'',eol);
  let next,changes;
  if(plan.op==='replace'){
    if(!plan.before)throw Error('Какую фразу заменить?');
    const parts=text.split(plan.before);
    changes=parts.length-1;
    if(!changes)throw Error('Не нашла «'+plan.before.slice(0,84)+'». Проверь регистр и пробелы.');
    if(text.length+changes*(plan.after.length-plan.before.length)>4000000)throw Error('После замены получится слишком длинный текст.');
    next=parts.join(plan.after);
  }else if(plan.op==='append'){
    next=text+(text&&!/[\n\r]$/.test(text)?eol:'')+added;
  }else if(plan.op==='prepend')next=added+(text?eol:'')+text;
  else if(plan.op==='overwrite'||plan.op==='rewrite')next=added;
  else throw Error('Неизвестный вид правки.');
  if(next===text)throw Error('Изменений нет. Сохранила исходную версию без правок.');
  return {bytes:encode(next),changes};
}
class Files{
  constructor(options){
    const {state,userData,blocked=[],author=writeContent,pdf,print,save=()=>{}}=options;
    this.space=new FileSpace({...options,blocked:[userData,...blocked]});
    this.pdf=pdf;this.print=print;this.state=state;this.author=author;this.save=save;
    this.backup=path.join(userData,'Versions');
    this.previews=new Map();this.locked=false;
    for(const chat of state.chats){
      for(const row of chat.messages){
        if(row.previewId){
          delete row.previewId;row.text='Окно проверки закрыто при выходе. Повтори просьбу для новой правки.';row.error=true;
        }
      }
      if(chat.running){
        chat.messages.push({role:'assistant',id:randomUUID(),time:Date.now(),error:true,text:'Работа прервалась при закрытии Vesper. '+(chat.running.target?'Проверь результат в папке файла перед повтором.':'Повтори запрос, когда будешь готов.')});
        delete chat.running;
      }
    }
  }
  get root(){return this.space.root}
  get roots(){return this.space.roots}
  plan(query,chat,source){
    return fileIntent(query,{name:this.state.settings.name,last:chat.lastFile,attached:!!source?.text});
  }
  forget(chat){
    for(const [id,p] of this.previews)if(p.chat===chat)this.previews.delete(id);
  }
  async inspect(file){
    await this.space.check(file);
    const current=await revision(file);
    if(!current)throw Error('Не нашла «'+path.basename(file)+'». Уточни папку или прикрепи сам файл.');
    const text=ext(file)==='pdf'?(await this.pdf(current.bytes)).text:readable(current.bytes,file);
    return {...current,text};
  }
  async compile(file,body){
    const kind=ext(file);
    if(kind==='pdf'&&this.print)return this.print(fileLabel(file),body);
    if(isOffice(file))return Buffer.from(await compose(kind,fileLabel(file),body||({xlsx:'Название;Значение',docx:'\u200B',pptx:fileLabel(file)})[kind]));
    if(!textTypes.includes(kind))throw Error('Создание такого формата не поддерживается.');
    return Buffer.from(body,'utf8');
  }
  async task(p,{chat,source,signal=new AbortController().signal,progress=()=>{},voice=false}){
    if(this.locked)throw Error('Сначала дождись завершения текущей записи.');
    this.locked=true;
    try{return await this.prepare({...p},{chat,source,signal,progress,voice})}
    catch(e){if(signal.aborted)throw e;throw Error(readableError(e))}
    finally{this.locked=false}
  }
  async prepare(plan,ctx){
    const {space}=this,{chat,source,progress,signal}=ctx;
    if(plan.op==='unsupported')return {text:plan.reason,error:true};
    const folder=['folder','list'].includes(plan.op),create=['folder','create','generate','save'].includes(plan.op);
    progress('Проверяю путь и права доступа…');
    signal.throwIfAborted();
    let file=await space.target(plan,{selected:source?.path,last:chat.lastFile,create,folder});
    if(!create&&!folder&&!allowedFile(file))throw Error('Выбери текст, код, Office или PDF.');
    const base=path.basename(file);
    if(plan.op==='list'){
      if(!await revision(file,true))throw Error('Такой папки нет.');
      const entries=(await fs.readdir(file,{withFileTypes:true})).filter(i=>!i.isSymbolicLink()&&!i.name.startsWith('.'));
      return {text:'В папке «'+base+'» '+entries.length+' объектов.'+(entries.length>80?' Показываю первые 80.':'')+'\n'+entries.slice(0,80).map(i=>(i.isDirectory()?'▸ ':'')+i.name).join('\n'),files:[file]};
    }
    if(folder){
      if(await stat(file))throw Error('«'+base+'» уже существует. Ничего не меняла.');
      if(ctx.voice)return this.propose({chat,file,folder:true,description:'Новая папка'});
      return this.finish({file,chat,folder:true},signal,progress);
    }
    let old,original,after,bytes,changes,duplicate=false,copyOf='';
    if(!create){
      progress('Читаю «'+base+'»…');
      old=await this.inspect(file);original=old.text;
      if(plan.op==='read'){
        chat.lastFile=file;
        const show=original.slice(0,9600);
        return {text:'Прочитала «'+base+'». '+(show?'':'Файл пуст.')+(original.length>show.length?'Показываю первые 9 600 знаков.':'')+(show?'\n\n'+show:''),
          files:[file],record:{type:'read',size:old.bytes.length,hash:old.hash},speak:'Прочитала файл. Текст в чате.'};
      }
      if(old.multiple)throw Error('У файла несколько жёстких ссылок. Сохрани новую копию.');
      if(old.bytes.length>4000000&&!isOffice(file)&&ext(file)!=='pdf')throw Error('Для правки выбери текстовый файл до 4 МБ.');
      if(ext(file)==='pdf'&&plan.op!=='rewrite')throw Error('Можно прочитать PDF или попросить его переписать в отдельном файле.');
      if(original.length>220000&&isOffice(file))throw Error('Слишком большой документ для надёжной проверки изменений.');
    }else if(await stat(file)){
      file=await space.available(file);duplicate=true;
    }
    const kind=ext(file);
    if(plan.op==='save'){
      const prev=chat.messages.slice().reverse().find(x=>x.role==='assistant'&&!x.error&&!x.record&&!x.previewId);
      plan.body=source?.text||prev?.text;
      if(!plan.body)throw Error('Пока нет текста для сохранения. Напиши содержимое после двоеточия или прикрепи файл.');
      if(!source?.text&&(kind!=='md'||/код/iu.test(plan.query)))plan.body=fenced(plan.body);
    }
    if(plan.op==='generate'||plan.op==='rewrite'){
      progress('Подготавливаю текст на этом компьютере…');
      plan.body=await this.author({settings:this.state.settings,before:original,query:plan.query,ext:kind,source,signal,progress});
    }
    signal.throwIfAborted();
    progress('Проверяю содержание…');
    if(old&&(isOffice(file)||kind==='pdf')&&['rewrite','overwrite'].includes(plan.op)){
      copyOf=file;file=await space.available(file.slice(0,-kind.length-1)+' — правка.'+kind);
      old=null;
    }
    if(old){
      const changed=isOffice(file)?changeOffice(old.bytes,kind,plan):modify(old.bytes,plan);
      bytes=changed.bytes;changes=changed.changes;
      if(digest(bytes)===old.hash)throw Error('Текст не изменился. Исходный файл сохранён.');
    }else bytes=await this.compile(file,plan.body??'');
    if(bytes.length>25000000)throw Error('Получился слишком большой файл.');
    after=kind==='pdf'?plan.body:readable(bytes,file);
    if((isOffice(file)||kind==='pdf')&&plan.body&&!after?.trim())throw Error('Документ не прошёл проверку чтения.');
    signal.throwIfAborted();
    const item={file,chat,original,bytes,after,old,changes,copyOf,duplicate};
    if(old||duplicate||copyOf||ctx.voice||!plain.has(kind)&&kind!=='pdf'||plan.review){
      return this.propose(item);
    }
    return this.finish(item,signal,progress);
  }
  propose(item){
    const id=randomUUID();
    let text=item.description|| (item.old?'Правка для «'+path.basename(item.file)+'» готова.'+(item.changes?' Замен найдено: '+item.changes+'.':'')+' Проверь изменения перед записью.':
      item.duplicate?'Такое имя уже есть. Подготовила копию с другим именем.':
      item.copyOf?'Оригинал останется на месте. Проверь текст для новой копии.':
        'Проверь новый файл перед записью.');
    if(item.folder)text='Проверь, где создать папку.';
    while(this.previews.size>=14){
      const [old,entry]=this.previews.entries().next().value;
      const previous=entry.chat.messages.find(m=>m.previewId===old);
      if(previous){delete previous.previewId;previous.text='Срок проверки истёк. Повтори просьбу.'}
      this.previews.delete(old);
    }
    this.previews.set(id,item);
    return {text,previewId:id,planned:item.file,hasOld:!!item.old,kind:item.folder?'folder':'file'};
  }
  async finish(item,signal,progress){
    const {file,bytes,old,chat,copyOf}=item;
    await this.space.check(file);
    signal.throwIfAborted();
    progress('Записываю и сверяю с диском…',file);
    if(same(path.dirname(file),this.root)||inside(this.root,file)&&!await stat(this.root))await fs.mkdir(this.root,{recursive:true});
    if(item.folder){
      signal.throwIfAborted();
      await fs.mkdir(file);
      if(!await revision(file,true))throw Error('Не удалось проверить созданную папку.');
      chat.lastFolder=file;
      return {text:'Создала папку «'+path.basename(file)+'».',files:[file],record:{type:'folder'}};
    }
    let version;
    const hash=digest(bytes);
    if(old){
      version=randomUUID();
      await fs.mkdir(this.backup,{recursive:true});
      const backup=path.join(this.backup,version+'.bin');
      await synced(backup,old.bytes);
      if((await revision(backup))?.hash!==old.hash)throw Error('Не удалось проверить запасную копию. Запись отменена.');
    }
    if(chat.running){
      chat.running.target=file;chat.running.expected=hash;
      if(version)Object.assign(chat.running,{version,original:old.hash});
      this.save();
    }
    await commit(file,bytes,old?.hash??null,signal,f=>this.space.check(f));
    chat.lastFile=file;
    const verb=item.restore?'Вернула предыдущую версию':old?'Обновила':copyOf?'Сохранила правку в копии':'Создала';
    return {text:verb+' «'+path.basename(file)+'».'+(copyOf?' Исходный документ остался без изменений.':''),
      files:[file],record:{type:item.restore?'restored':old?'changed':'created',size:bytes.length,hash,version,original:old?.hash}};
  }
  async review(chat,id,op){
    const item=this.previews.get(id);
    const row=chat.messages.find(m=>m.previewId===id);
    if(!item||item.chat!==chat||!row)throw Error('Черновик уже закрыт.');
    if(op==='view')return {path:item.file,before:preview(item.original||''),after:preview(item.after||''),folder:item.folder,
      edit:!!item.old,copy:!!item.copyOf,size:item.bytes?.length||0,changes:item.changes};
    if(this.locked)throw Error('Сейчас другой файл в работе.');
    if(!['apply','decline'].includes(op))throw Error('Неизвестное действие.');
    this.locked=true;
    try{
      const answer=op==='decline'?{text:'Отменила запись. На диске ничего не изменилось.'}:
        await this.finish(item,new AbortController().signal,()=>{});
      this.previews.delete(id);
      delete row.previewId;delete row.planned;delete row.hasOld;
      Object.assign(row,answer,{time:Date.now()});return answer;
    }catch(e){throw Error(readableError(e))}
    finally{this.locked=false}
  }
  async restore(chat,id){
    const row=chat.messages.find(m=>m.id===id);
    const record=row?.record;
    if(!record?.version||!/^[a-f0-9-]{36}$/.test(record.version))throw Error('Копия недоступна.');
    const file=row.files[0];
    const current=await this.inspect(file);
    if(current.hash!==record.hash)throw Error('После этой правки файл уже менялся. Возврат отменён, чтобы сохранить новые изменения.');
    const prior=await revision(path.join(this.backup,record.version+'.bin'));
    if(!prior||prior.hash!==record.original)throw Error('Запасную копию не удалось проверить.');
    return this.propose({chat,file,original:current.text,bytes:prior.bytes,after:readable(prior.bytes,file),restore:true,old:current,
      description:'Показываю, что вернётся в «'+path.basename(file)+'». Проверь версию перед возвратом.'});
  }
}
module.exports={Files,modify};
