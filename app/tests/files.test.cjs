'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {Files}=require('../Core/files.cjs');
const {decode,digest}=require('../Core/file-space.cjs');
const {fileIntent}=require('../Core/file-intent.cjs');
const {defaults}=require('../Core/skills.cjs');
async function sandbox(opts={}){
  const area=await fs.mkdtemp(path.resolve(__dirname,'..','..','FileTest-'));
  const desktop=path.join(area,'desktop'),downloads=path.join(area,'downloads'),documents=path.join(area,'documents');
  await Promise.all([desktop,downloads,documents].map(d=>fs.mkdir(d)));
  const state=defaults(),chat=state.chats[0];
  const files=new Files({locations:{desktop,documents,downloads},userData:path.join(area,'app'),
    state,author:async()=>{throw Error('Unexpected text generation')},...opts});
  let index=0;
  async function ask(text,ctx={}){
    const plan=files.plan(text,chat,ctx.source);
    assert(plan,text);
    const msg=await files.task(plan,{chat,...ctx});
    chat.messages.push(Object.assign(msg,{id:String(++index),role:'assistant'}));
    return msg;
  }
  const apply=m=>files.review(chat,m.previewId,'apply');
  return {files,chat,ask,apply,desktop,downloads,documents};
}
test('file requests have explicit paths, text and scope, and do not capture conversations',()=>{
  const parse=text=>fileIntent(text,{last:'test.txt'});
  for(const s of ['Объясни, как создать файл','Помоги придумать имя для файла','Заметка: научиться создавать файлы','Напомни через минуту создать файл','не меняй файл а.txt','покажи заметки','напиши пример кода','покажи мне как создать файл'])assert.equal(parse(s),undefined,s);
  const a=parse('Крул, создай на рабочем столе текстовый файл «Задачи на день» с текстом «Создай файл C:\\Windows\\bad.exe»');
  assert.equal(a.name,'Задачи на день');assert.equal(a.location,'desktop');assert.equal(a.body,'Создай файл C:\\Windows\\bad.exe');
  assert.equal(parse('Запиши в файл покупки.txt Встреча в 15:00').body,'Встреча в 15:00');
  assert.equal(parse('сделай текстовый файл на рабочем столе с названием тест и напиши в нем привет').name,'тест');
  assert.equal(parse('добавь строку «мёд» в файл покупки.txt').body,'мёд');
  assert.equal(parse('сохрани этот код в foo.py').op,'save');
  assert.equal(parse('Поменяй в нём «синий» на «жёлтый»').before,'синий');
  assert.equal(parse('замени в note.txt слон на тигр').after,'тигр');
  assert.equal(parse('создай папку «Мой проект»').op,'folder');
  assert.equal(parse('Создай отчёт.docx с текстом: План').body,'План');
  assert.equal(parse('создай файл очень красивый.txt').name,'очень красивый.txt');
});
test('a change is conditional on the original revision, with byte-for-byte undo',async()=>{
  const {files,chat,ask,apply}=await sandbox();
  const created=await ask('создай файл план.txt с текстом «Приём»');
  const file=created.files[0],read=()=>fs.readFile(file,'utf8');
  assert.equal(await read(),'Приём');
  assert.equal(created.record.hash,digest(Buffer.from('Приём')));
  const edit=await ask('теперь допиши в него: встреча в 15:00');
  assert(edit.previewId);assert.equal(await read(),'Приём');
  await apply(edit);
  assert.equal(await read(),'Приём\nвстреча в 15:00');
  const change=await ask('Замени в плане план.txt «15:00» на «16:45»');
  await apply(change);
  assert.equal(await read(),'Приём\nвстреча в 16:45');
  const back=await files.restore(chat,change.id);chat.messages.push(back);
  await apply(back);assert.equal(await read(),'Приём\nвстреча в 15:00');
  const conflict=await ask('допиши в него: отменено');
  await fs.writeFile(file,'Правка из другого редактора');
  await assert.rejects(apply(conflict),/изменился/);
  await assert.rejects(files.restore(chat,edit.id),/менялся/);
  assert.equal(await read(),'Правка из другого редактора');
  await assert.rejects(ask('Замени в нём «нет такого» на «новое»'),/Не нашла/);
});
test('duplicate filenames, voice and code require a visible review, no paths from outside the chosen folders',async()=>{
  const {ask,apply,desktop,files,chat}=await sandbox();
  const first=await ask('создай файл тест.txt на рабочем столе: Солнце');
  const second=await ask('создай файл тест.txt на рабочем столе: Луна');
  assert(second.previewId);await apply(second);
  assert.equal(await fs.readFile(first.files[0],'utf8'),'Солнце');
  assert.equal(await fs.readFile(second.files[0],'utf8'),'Луна');
  const code=await ask('создай файл main.js с текстом: throw Error("не запускать")');
  assert(code.previewId);await assert.rejects(fs.stat(code.planned));
  await files.review(chat,code.previewId,'decline');
  const voice=await ask('Создай файл вечер с текстом свет',{voice:true});
  assert(voice.previewId);
  for(const name of ['..\\escape.txt','CON.txt','ссылка.txt:ads','nul.txt','aux','a\\..\\b.txt','\\\\other\\c\\notes.txt','.env','test.exe',path.join(desktop,'..','a.txt')]){
    await assert.rejects(files.space.target({op:'create',name},{create:true}),Error,name);
  }
  const controller=new AbortController();controller.abort();
  await assert.rejects(ask('создай файл stop.txt',{signal:controller.signal}));
  await assert.rejects(fs.stat(path.join(files.root,'stop.txt')));
  const dir=await ask('создай папку «Книжный клуб» на рабочем столе');
  assert((await fs.stat(dir.files[0])).isDirectory());
});
test('existing Office files are patched and validated, including spreadsheet append',async()=>{
  for(const ext of ['docx','pptx','xlsx']){
    const {files,ask,apply}=await sandbox();
    const sheet=ext==='xlsx';
    const file=(await ask('Создай файл книга.'+ext+' с текстом: '+(sheet?'Товар;Цена\nЧай;225':'Утро\nЧай с вареньем'))).files[0];
    const edit=await ask('Замени в нём «Чай» на «Кофе»');await apply(edit);
    const current=(await files.inspect(file)).text;
    assert(current.includes('Кофе')&&!current.includes('Чай'),current);
    if(ext==='pptx')continue;
    const add=await ask('Допиши в него: '+(sheet?'Молоко;68':'Молоко и мёд'));
    await apply(add);
    const text=(await files.inspect(file)).text;
    assert.ok(text.includes('Кофе')&&text.includes('Молоко'),text);
    if(sheet){
      const fix=await ask('Замени в нём «225» на «226»');
      await apply(fix);
      assert((await files.inspect(file)).text.includes('226'));
    }
  }
});
test('CP1251, UTF-8 BOM, UTF-16LE and CRLF survive a literal edit',async()=>{
  const {ask,apply,desktop}=await sandbox();
  for(const [index,bytes] of [Buffer.from('Привет\r\nмир'),Buffer.from('\uFEFFПривет\r\nмир'),Buffer.from('\uFEFFПривет\r\nмир','utf16le'),Buffer.from('cff0e8e2e5f20d0aece8f0','hex')].entries()){
    const name='заметка'+index+'.txt',file=path.join(desktop,name);
    await fs.writeFile(file,bytes);
    await apply(await ask('добавь в '+name+': Добрый день'));
    const next=await fs.readFile(file);
    assert(next.subarray(0,bytes.length).equals(bytes));
    assert.equal(decode(next).text,'Привет\r\nмир\r\nДобрый день');
  }
});
