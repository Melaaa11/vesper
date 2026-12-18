const bytes=n=>n<1024?n+' Б':n<1048576?(n/1024).toFixed(1)+' КБ':(n/1048576).toFixed(1)+' МБ';
const name=file=>file?.split(/[\\/]/).at(-1);
export function fileActions({api,el,row,stack,spacer,button,modal,toast,draft,icons,icon,read,run}){
  const cmd=(op,id,path)=>api.run('files',{op,id,path});
  const $=s=>document.querySelector(s);
  function close(){if($('#dialog').open)$('#dialog').close()}
  function compare(a,b){
    const from=a.split(/\r?\n/),to=b.split(/\r?\n/);
    let at=0,tail=0;
    while(from[at]===to[at]&&at<from.length)at++;
    while(tail+at<Math.min(from.length,to.length)&&from.at(-1-tail)===to.at(-1-tail))tail++;
    const out=el('div','fileCompare');
    const before=from.slice(at,from.length-tail),after=to.slice(at,to.length-tail);
    if(before.length+after.length>3200)return el('small','','Большая правка. Открой обе версии ниже для сравнения.');
    const snippet=(prefix,list,cls)=>{
      const part=list.length>160?[...list.slice(0,90),'…',...list.slice(-65)]:list;
      for(const line of part)out.append(el('div',cls,prefix+'  '+line));
    };
    if(at>2)out.append(el('small','','Строка '+(at+1)));
    snippet(' ',from.slice(Math.max(0,at-2),at),'context');
    snippet('−',before,'remove');
    snippet('+',after,'add');
    snippet(' ',from.slice(from.length-tail,from.length-tail+2),'context');
    return out;
  }
  async function review(id){
    let info;
    try{info=await cmd('view',id)}catch(e){toast(e.message);return}
    const box=el('div','fileReview stack');
    box.append(el('span','fileLocation',info.path));
    if(info.edit||info.copy){
      box.append(el('small','',info.edit?'После записи можно вернуться к прежней версии.':'Исходный файл сохранится отдельно.'),
        compare(info.before,info.after));
      for(const [caption,text] of [['Исходный текст',info.before],['Новая версия',info.after]]){
        const d=el('details');d.append(el('summary','',caption),el('pre','',text));box.append(d);
      }
    }else if(!info.folder)box.append(el('pre','',info.after||'Пустой файл'));
    if(!info.folder)box.append(el('small','','Размер после записи  ·  '+bytes(info.size)));
    close();
    modal(info.folder?'Новая папка':info.edit?'Проверить изменения':'Проверить файл',box,async()=>{
      try{const result=await cmd('apply',id);toast(result)}catch(e){toast(e.message)}
    });
    $('#confirm').textContent=info.folder?'Создать папку':info.edit?'Применить':'Сохранить';
    $('#cancel').textContent='Вернуться';
    icons();
  }
  function message(div,item){
    if(item.previewId){
      const bar=el('div','resultFile previewFile');
      const path=el('div','fileLocation',item.planned);path.prepend(icon('file-clock'));
      const compare=button(item.hasOld?'Проверить правку':'Проверить',()=>review(item.previewId),'scan-text','accent');
      compare.dataset.review='yes';
      const cancel=button('Отменить',()=>run('files',{op:'decline',id:item.previewId}),null,'discardEdit');
      bar.append(path,row(compare,cancel));div.append(bar);
      return;
    }
    if(!item.record)return;
    const r=item.record,bar=el('div','resultFile');
    const file=item.files[0];
    const folder=r.type==='folder';
    const title=button(name(file),()=>run('reveal',file),folder?'folder-check':'file-check-2','fileTitle',file);
    const status=el('small','verified',folder?'Папка создана':(r.type==='read'?'Прочитано':'Проверено')+'  ·  '+bytes(r.size));
    if(r.hash)status.title='SHA-256  ·  '+r.hash;
    const tools=row(button('Показать',()=>run('reveal',file),'folder-open','','Показать в Проводнике'));
    if(!folder)tools.append(button('Изменить',async()=>{
      if(await run('files',{op:'source',id:item.id}))$('#input').focus();
    },'file-pen-line','useSource','Прикрепить актуальную версию файла'));
    if(r.version)tools.append(button('Вернуть',async()=>{
      try{await review(await cmd('restore',item.id))}catch(e){toast(e.message)}
    },'undo-2','restoreFile','Вернуться к предыдущей версии'));
    tools.append(spacer(),button('',()=>{run('copy',file);toast('Путь скопирован')},'copy','quiet','Скопировать путь'));
    bar.append(row(title,spacer(),status),el('div','fileLocation',file),tools);
    div.append(bar);
  }
  async function panel(){
    close();
    const s=read(),box=el('div','fileWorkspace stack');
    const location=el('div','fileLocation',s.workspace);
    const dirs=el('select');dirs.setAttribute('aria-label','Папка для новых файлов');
    const list=[['','CODEX на рабочем столе'],[s.knownFolders.desktop,'Рабочий стол'],[s.knownFolders.documents,'Документы'],[s.knownFolders.downloads,'Загрузки'],
      ...s.folders.map(f=>[f,name(f)])];
    for(const [p,label] of list.filter(([p],i)=>list.findIndex(x=>x[0]===p)===i)){
      const opt=el('option','',label);opt.value=p;dirs.append(opt);
    }
    dirs.value=s.workFolder||'';
    const on=async(op,p)=>{try{await cmd(op,null,p);await panel()}catch(e){toast(e.message)}};
    dirs.onchange=()=>on('folder',dirs.value);
    const pathRow=row(dirs,button('Выбрать папку',()=>on('pick'),'folder-plus'),button('',()=>{close();run('files',{op:'open'})},'folder-open','quiet','Открыть папку'));
    if(s.folders.includes(s.workFolder))pathRow.append(button('',()=>on('forget',s.workFolder),'x','quiet','Убрать эту папку из списка'));
    box.append(el('span','','Новые файлы без указанного пути'),pathRow,location,el('small','',
      'Для правки в другой папке прикрепи сам файл. Перед изменением увидишь сравнение версий. Исходная копия останется на компьютере.'));
    const samples=el('div','grid');
    for(const [title,symbol,example] of [
      ['Создать файл','file-plus','Создай файл план.txt с текстом: Встреча в 15:00'],
      ['Дополнить','list-plus','Допиши в план.txt: Позвонить вечером'],
      ['Заменить текст','replace','Замени в план.txt «15:00» на «17:30»'],
      ['Сохранить ответ','file-down','Сохрани последний ответ в заметка.docx'],
      ['Сделать таблицу','sheet','Создай файл расходы.xlsx с текстом:\nКатегория;Сумма\nПроезд;120\nОбед;350'],
      ['Создать папку','folder-plus','Создай на рабочем столе папку «Мой проект»']
    ])samples.append(button(title,()=>{close();draft(example)},symbol,'',example));
    box.append(el('div','sectionName','Начни с примера'),samples,el('small','','Выбери команду, измени текст и отправь. Для ссылок на последний файл можно сказать «допиши в него».'));
    const chat=s.chats.find(c=>c.id===s.active);
    const items=chat.messages.filter(m=>m.record||m.previewId).slice(-5).reverse();
    if(items.length)box.append(el('div','sectionName','В этом разговоре'));
    for(const entry of items){
      const file=entry.planned||entry.files[0];
      box.append(button(name(file),()=>{close();entry.previewId?review(entry.previewId):run('reveal',file)},
        entry.previewId?'file-clock':'file-check-2','fileRow',file));
    }
    modal('Файлы на компьютере',box);icons();
  }
  return {panel,message};
}
