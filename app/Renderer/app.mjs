import {fileActions} from './files.mjs';
import {studio} from './studio.mjs';
import {workshop,chooseTool,editPaper} from './workshop.mjs';
import {dances} from './choreography.mjs';
import {board,pulse} from './tiles.mjs';
import {createCommands} from './flows.mjs';
import {Stage} from './stage.mjs';
import {play,stopVoice} from './player.mjs';

const api=window.vesper;
const $=s=>document.querySelector(s);
const el=(tag,cls='',text='')=>{
  const node=document.createElement(tag);
  node.className=cls;node.textContent=text;
  return node;
};
const icon=name=>{const i=el('i');i.setAttribute('data-lucide',name);return i};
const icons=()=>window.lucide.createIcons();
const button=(text,action,symbol,cls='',title='')=>{
  const b=el('button',cls,text);
  if(symbol)b.prepend(icon(symbol));
  b.title=title||text;
  b.onclick=action;return b;
};
const row=(...items)=>{const div=el('div','row');div.append(...items);return div};
const stack=(...items)=>{const div=el('div','stack');div.append(...items);return div};
const card=(...items)=>{const div=el('div','card');div.append(...items);return div};
const spacer=()=>el('div','spacer');
function input(placeholder,maxLength=1500){
  const field=el('input');field.type='text';field.placeholder=placeholder;field.maxLength=maxLength;return field;
}
let toastTimer;
function toast(message){
  clearTimeout(toastTimer);
  const t=$('#toast');t.hidden=false;t.textContent=message;
  toastTimer=setTimeout(()=>t.hidden=true,4200);
}
async function run(kind,data){
  try{return await api.run(kind,data)}catch(e){toast(e.message)}
}
const setting=(key,value)=>run('setting',{key,value});
const act=name=>run('act',name);
const pages={chat:['Разговор','messages-square'],board:['Сегодня','layout-dashboard'],look:['Персонаж','shirt'],commands:['Команды','workflow'],workshop:['Мастерская','blocks'],
  memory:['Память','brain'],planner:['Ежедневник','calendar-days'],options:['Настройки','settings-2']};
const expressions={
  ...{"tea":["Выпить чаю","coffee","Пьёт каркаде"],"kitten":["Котёнок","cat","Гладит котёнка"],"parasol":["Зонтик","umbrella","Гуляет под зонтом"],"arcade":["Геймпад","gamepad-2","Играет"],"sleep":["Вздремнуть","cloud-moon","Дремлет"],"clock":["Часы","watch","Смотрит на часы"],"letter":["Письмо","mail","Читает письмо"],"shy":["Смутиться","smile","Смущается"],"applause":["Аплодисменты","hand","Аплодирует"],"salute":["Отдать честь","sparkles","Отдаёт честь"],"electro":["Шафл · электро","audio-lines","Танцует · Шафл · электро"],"rock":["Рок","guitar","Танцует · Рок"],"hiphop":["Хип-хоп","headphones","Танцует · Хип-хоп"],"idol":["Поп","star","Танцует · Поп"],"waltz":["Вальс","music","Танцует · Вальс"],"swing":["Свинг · джаз","music-3","Танцует · Свинг · джаз"],"lofi":["Лоу-фай","moon","Танцует · Лоу-фай"],"latin":["Латина","flame","Танцует · Латина"],"breaks":["Драм-н-бейс","zap","Танцует · Драм-н-бейс"]},
  bloom:['Букет роз','flower-2','Дарит розы'],butterfly:['Бабочки','sparkles','Любуется бабочками'],
  focus:['Посмотри на меня','scan-face','Показывает на себя'],peace:['Знак победы','camera','Позирует'],paws:['Кошачьи лапки','paw-print','Показывает лапки'],
  peek:['Прятки','eye-off','Прячется'],hurry:['Позвать к себе','hand','Подзывает тебя'],
  rap:['Рэп','mic','Танцует под рэп'],melancholy:['Меланхолия','cloud-moon','Медленный танец'],
  phonk:['Фонк','radio','Танцует · Фонк'],folk:['Народный','flower-2','Танцует · Хоровод'],
  wave:['Помахать','hand','Приветствует тебя'],bat:['Позвать мышку','bird','Играет с мышкой'],book:['Почитать','book-open','Читает книгу'],
  sit:['Присесть','moon','Болтает ногами'],dance:['Танцевать','music-2','Танцует'],walk:['Прогуляться','footprints','Прогуливается'],
  hair:['Поправить волосы','wind','Поправляет волосы'],keys:['Печатать','keyboard','Печатает'],stretch:['Потянуться','sun','Потягивается'],
  wink:['Подмигнуть','smile','Подмигивает'],giggle:['Рассмеяться','laugh','Смеётся'],heart:['Сердечко','heart','Улыбается'],
  surprise:['Удивиться','sparkles','Удивлена'],pout:['Нахмуриться','frown','Хмурится'],ponder:['Задуматься','cloud','Задумалась'],
  yawn:['Зевнуть','cloud-moon','Клонит в сон'],royal:['Как королева','crown','Величество'],
  curtsy:['Реверанс','flower-2','Делает реверанс'],turn:['Повернуться','rotate-3d','Кружится'],bow:['Поклониться','gem','Кланяется']
};
const modes={chat:'Чат',task:'Задача',code:'Код'};
const stage=await Stage.create($('#model'));
stage.start(60);stage.orbit();
stage.onGuest=(count,error)=>{
  if(error){
    toast('Показана Крул. '+error);
    if(state?.settings.outfit)void setting('outfit','');
  }else toast('Образ готов. Движение передано на '+count+' костей.');
};
stage.angle=.12;
let state,section='chat',cache='',talking=false,preparing=false,plannerTab='events';
const chat=()=>state.chats.find(x=>x.id===state.active);
const drafts=new Map();
let displayedId;
const time=ms=>new Date(ms).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
const dated=ms=>new Date(ms).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
function modal(title,content,confirm){
  $('#dialog h3').textContent=title;
  $('#dialogBody').replaceChildren(content);
  $('#confirm').textContent='Удалить';
  $('#confirm').hidden=!confirm;
  $('#cancel').textContent=confirm?'Отмена':'Закрыть';
  $('#confirm').onclick=()=>{$('#dialog').close();confirm()};
  $('#dialog').showModal();
}
$('#cancel').onclick=()=>$('#dialog').close();
for(let i=0;i<42;i++){
  const star=el('i',i%7===0?'bright':'');
  star.style.cssText='left:'+((i*37.97+6)%98)+'%;top:'+((i*73.65+9)%87+5)+'%;opacity:'+(.18+(i*7%13)/17);
  $('.constellation').append(star);
}
function gesture(name,compact=false,inDialog=false){
  const [text,symbol]=expressions[name];
  const b=button(compact?'':text,()=>{
    if(inDialog)$('#dialog').close();
    act(name);
  },symbol,'',text);
  b.dataset.gesture=name;b.setAttribute('aria-label',text);
  b.classList.toggle('performing',name===stage.motion.action);
  return b;
}
function allGestures(){
  const grid=stack();
  const grouped=[['Повседневные дела',['kitten','bloom','butterfly','tea','arcade','parasol','letter','clock','sleep','book','keys','walk','sit','bat']],
    ['Эмоции и жесты',['paws','peace','focus','peek','hurry','wave','wink','heart','shy','applause','salute','hair','giggle','ponder','royal','curtsy','bow','turn','stretch','pout','surprise','yawn']],
    ['Танцы',['dance',...dances]]];
  for(const [caption,ids] of grouped){
    const cards=el('div','grid performance');
    for(const name of ids)cards.append(gesture(name,false,true));
    grid.append(el('div','sectionName',caption),cards);
  }
  grid.append(button('Остановить действие',()=>{$('#dialog').close();run('stand')},'pause'));
  modal('Занятия и эмоции',grid);
  icons();
}
for(const name of ['wave','kitten','paws','sit','dance'])$('.gestures').append(gesture(name,true));
$('.gestures').append(button('',allGestures,'ellipsis','','Все жесты'));
stage.onAction=(name)=>{
  if(state)activity();
  for(const b of document.querySelectorAll('[data-gesture]'))b.classList.toggle('performing',b.dataset.gesture===name);
};
for(const [id,[label,symbol]] of Object.entries(pages)){
  if(id==='options')continue;
  const item=button(label,()=>navigate(id),symbol);item.dataset.page=id;$('#nav').append(item);
}
$('#options').onclick=()=>navigate('options');
$('#options').dataset.page='options';
for(const b of document.querySelectorAll('[data-command]'))b.onclick=()=>run(b.dataset.command);
$('#voice').onclick=()=>setting('voice',!state.settings.voice);
$('#desktop').onclick=()=>setting('avatar',!state.settings.avatar);
$('#reset').onclick=()=>stage.reset();
$('#zoom').onclick=()=>stage.zoom=stage.zoom>1.3?1:document.body.classList.contains('studioFocus')?2.91:2.47;
function focusModel(on){
  document.body.classList.toggle('studioFocus',on);
  for(const node of document.querySelectorAll('body>main,body>aside,body>header'))node.inert=on;
  const b=$('#focusModel');
  b.title=on?'Вернуться в Vesper (Esc)':'Рассмотреть модель';
  b.replaceChildren(icon(on?'x':'maximize-2'));
  icons();
  stage.reset();
  stage.angle=.14;
  stage.input.x=stage.input.y=0;
  b.focus({preventScroll:true});
  stage.resize();
}
const photos=studio(stage,{button,el,row,stack,spacer,select,icons,expressions,toast,run,focusModel});
$('#focusModel').onclick=()=>focusModel(!document.body.classList.contains('studioFocus'));
$('#speakPreview').onclick=()=>run(talking||preparing?'silence':'sample');
const fileDesk=fileActions({api,el,row,stack,spacer,button,modal,toast,draft,icons,icon,read:()=>state,run});
$('#files').onclick=fileDesk.panel;
$('#new').onclick=()=>run('new');
$('#delete').onclick=()=>modal('Удалить этот разговор?',el('p','secondary','Сообщения исчезнут из истории Vesper.'),()=>run('deleteChat',state.active));
$('#export').onclick=()=>run('export');
$('#stopAudio').onclick=()=>run('silence');
$('#send').onclick=submit;
const field=$('#input');
let writingTimer;
field.oninput=e=>{
  if(e?.isTrusted){
    if(!stage.input.writing){stage.input.writing=true;api.live('writing',true)}
    clearTimeout(writingTimer);
    writingTimer=setTimeout(()=>{stage.input.writing=false;api.live('writing',false)},2200);
  }
  field.style.height='auto';
  field.style.height=Math.min(142,field.scrollHeight)+'px';
  drafts.set(state.active,field.value);
};
field.onkeydown=e=>{
  if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!state.busy)submit()}
};
function submit(){
  if(state.busy){run('silence');return}
  const text=field.value.trim()||(state.attachment?'Расскажи, что здесь.':'');
  if(!text)return;
  clearTimeout(writingTimer);stage.input.writing=false;api.live('writing',false);
  run('ask',text);field.value='';field.oninput();field.focus();
}
function navigate(id){
  if(!Object.hasOwn(pages,id))return;
  if(section==='board'&&id!=='board')void run('board',{op:'leave'});
  section=id;$('#content').scrollTop=0;render();
  if(id==='chat')field.focus();
}
function draft(text){
  navigate('chat');
  const joined=field.value.trim()?field.value.trimEnd()+'\n'+text:text;
  if(joined.length>field.maxLength)return toast('Для дополнения черновика не хватает места.');
  field.value=joined;field.oninput();field.focus();
}
function messageText(text){
  const box=el('div','text');
  const chunks=text.split('```');
  chunks.forEach((v,i)=>{
    if(i%2)box.append(el('pre','',v.replace(/^[-A-Za-z0-9+#.]+\n/,'')));
    else box.append(document.createTextNode(v.replaceAll('**','')));
  });
  return box;
}
function renderChat(){
  const c=chat(),list=$('#messages');
  document.body.dataset.chat=c.id;
  const wasNear=list.scrollHeight-list.clientHeight-list.scrollTop<105;
  const switched=displayedId!==c.id;
  if(switched){field.value=drafts.get(c.id)||'';displayedId=c.id;field.oninput()}
  $('#modes').replaceChildren(...Object.entries(modes).map(([id,name])=>button(name,()=>run('mode',id),null,id===c.mode?'selected':'')));
  $('#delete').disabled=state.busy===c.id||!c.messages.length;
  $('#export').disabled=!c.messages.length;
  const game=state.games.find(g=>g.id===c.game);
  const bar=$('#gameBar');bar.hidden=!game;bar.replaceChildren();
  if(game)bar.append(button(game.name,()=>{chooseTool('games',game.id);navigate('workshop')},null,'quiet',game.name+' · Карточка игры'),spacer(),
    button('Подсказка по снимку',()=>run('guide'),'scan-line','quiet'),button('',()=>run('translate'),'languages','quiet','Перевести экран'));
  $('#new').disabled=!game&&!c.messages.length;
  $('#send').replaceChildren(icon(state.busy?'square':'arrow-up'));
  $('#send').title=state.busy?'Остановить ответ':'Отправить';
  field.placeholder={chat:'Напиши сообщение…',task:'Опиши задачу…',code:'Задай вопрос о коде…'}[c.mode];
  const preview=$('#attachPreview');
  preview.replaceChildren();
  if(state.attachment){
    const file=state.attachment;
    if(file.image){
      const img=el('img');img.src='data:image/jpeg;base64,'+file.image;
      img.onclick=()=>modal(file.name,img.cloneNode());
      preview.append(img);
    }
    preview.append(el('span','',file.name+(file.truncated?' · начало документа':file.size>6700?' · выборка по вопросу':'')),spacer(),button('',()=>run('detach'),'x','quiet','Убрать вложение'));
  }
  list.replaceChildren();$('#suggestions').replaceChildren();
  list.classList.toggle('empty',!c.messages.length);
  if(!c.messages.length){
    const hi=el('div','welcome');
    const orb=el('div','orb');orb.append(icon(c.mode==='chat'?'sparkles':c.mode==='code'?'code-xml':'list-checks'));
    const title=el('h1','',c.mode==='chat'?'Я здесь, ':c.mode==='task'?'С чего ':'Покажешь ');
    title.append(el('span','',c.mode==='chat'?'слушаю':c.mode==='task'?'начнём':'код'),c.mode==='chat'?'.':'?');
    hi.append(orb,title,el('p','',{
      chat:'Можешь говорить со мной, писать или показать, что у тебя на экране.',
      task:'Могу создать файл, исправить текст или собрать таблицу. Укажи имя файла или выбери папку сверху.',
      code:'Прикрепи исходный файл или вставь фрагмент. Разберём ошибку и подберём исправление.'
    }[c.mode]));
    if(game){
      title.textContent=game.name;
      hi.querySelector('p').textContent=game.progress?.slice(0,128)||'Расскажи, где ты сейчас. Подскажу следующий шаг без спойлеров.';
    }
    list.append(hi);
    const suggestions={
      chat:[['Таймер на 5 минут','timer','Поставь таймер на 5 минут'],['Мои заметки','notebook-pen','Мои заметки'],['Станцуй','music-2','Станцуй']],
      task:[['Создать файл','file-plus','Создай файл план.txt с текстом: '],['Разобрать текст','file-text','Сделай краткую выжимку из текста. ']],
      code:[['Найти ошибку','bug','Помоги найти ошибку в коде. '],['Объяснить код','braces','Объясни этот код. ']]
    };
    if(game)suggestions.chat=[['Где остановились?','flag','Что ты запомнила'],['Дай подсказку','lightbulb','Что стоит сделать дальше в игре?']];
    for(const [label,symbol,text] of suggestions[c.mode]){
      $('#suggestions').append(button(label,()=>{
        field.value=text;field.oninput();field.focus();
        if(c.mode==='chat')submit();
      },symbol));
    }
  }
  for(const item of c.messages){
    const user=item.role==='user';
    const div=el('div','message '+item.role+(item.error?' error':''));
    if(!user){
      const who=el('div','who',state.settings.name);who.prepend(icon('moon-star'));who.append(el('time','',time(item.time)));div.append(who);
    }
    if(item.attachment)div.append(el('small','',item.attachment));
    div.append(messageText(item.text));
    if(item.record||item.previewId)fileDesk.message(div,item);
    else for(const file of item.files||[])div.append(button(file,()=>run('reveal',file),null,'file'));
    if(!user){
      div.append(row(button('',()=>run('speak',item.text),'volume-2','quiet','Прочитать вслух'),
        button('',()=>{run('copy',item.text);toast('Скопировано')},'copy','quiet','Скопировать'),
        button('',()=>{editPaper(item.text,c.title);navigate('workshop')},'file-pen-line','quiet','Открыть в редакторе'),
        button('',()=>{run('add',{list:'notes',text:item.text});toast('Сохранено в заметках')},'bookmark','quiet','В заметки')));
    }
    list.append(div);
  }
  if(state.busy===c.id){
    const p=el('div','message assistant');
    p.append(el('div','who',state.settings.name));
    const temp=el('div','text',state.partial||'Думаю…');temp.id='stream';p.append(temp);list.append(p);
  }
  if(wasNear||switched||!state.busy)list.scrollTop=list.scrollHeight;
}
function toggle(label,key,description='',custom=null){
  const on=custom?state.mic.enabled:state.settings[key];
  const control=button('',()=>custom?custom(!on):setting(key,!on),null,'switch'+(on?' on':''),label);
  control.setAttribute('role','switch');control.setAttribute('aria-checked',String(on));
  return row(stack(el('div','',label),...(description?[el('small','',description)]:[])),spacer(),control);
}
function range(label,key,min,max,step,suffix=''){
  const r=el('input');r.type='range';r.min=min;r.max=max;r.step=step;r.value=state.settings[key];
  r.setAttribute('aria-label',label);
  const out=el('output');
  r.oninput=()=>out.textContent=(key==='volume'?Math.round(r.value*100):r.value)+suffix;
  r.oninput();r.onchange=()=>setting(key,+r.value);
  const node=row(el('label','',label),r,out);node.className='field';
  return node;
}
function select(entries,value,change){
  const s=el('select');
  for(const [id,label] of entries){const opt=el('option','',label);opt.value=id;s.append(opt)}
  s.value=value;s.onchange=()=>change?.(s.value);return s;
}
let musicState=null;
function meter(){
  const info=$('#musicBeat');
  if(!info)return;
  info.textContent=!state.settings.rhythm?'Ручной выбор':musicState?.active?
       musicState.label+' · '+musicState.tempo+' уд/мин · '+({rest:'Тише',pulse:'В ритме',lift:'Акцент'}[musicState.passage]||'В ритме')+' · '+musicState.reason:(musicState?.status||'Ожидаю музыку');
  const dot=$('#levelBar');
  if(dot)dot.style.transform='scaleX('+(musicState?.active?Math.min(1,.17+musicState.energy*.68+musicState.beat*.27):0)+')';
}
function musicCard(){
  const grid=el('div','grid performance');
  for(const id of dances)grid.append(gesture(id));
  const choice=select([['auto','Автоматически'],...dances.map(n=>[n,expressions[n][0]])],state.settings.musicStyle,v=>setting('musicStyle',v));
  choice.setAttribute('aria-label','Стиль танца');
  const status=el('strong','beatline');status.id='musicBeat';
  const band=el('div','meter');const bar=el('i');bar.id='levelBar';band.append(bar);
  queueMicrotask(meter);
  return card(toggle('Танцевать под музыку','rhythm','Отличает музыку от речи и уведомлений. Во время звонков танцует только при отдельном музыкальном плеере и слышимой музыке.'),
    stack(el('small','','Какой танец выбирать'),choice,status,band,button('Стоп · приостановить танцы',()=>run('stopDance'),'pause')),
    el('small','','Крул отвлечётся на твой голос, сообщение или прикосновение и сможет вернуться к музыке. После «Стоп» включи танцы снова или скажи «Танцуй под музыку».'),
    toggle('Только музыкальные плееры','musicOnly','Исключить видео и звук без активного плеера Windows.'),
    toggle('Распознавать музыку на ПК','spectrum','Анализирует звук воспроизведения в памяти. Без микрофона, сохранения и отправки. Если выключить, танцы доступны для отдельных музыкальных плееров Windows.'),
    el('small','','Запусти любой танец один раз'),grid);
}
function guestCard(){
  const files=state.wardrobe||[],active=state.settings.outfit||'';
  const picks=select([['','Крул · встроенная'],...files.map(v=>[v.id,v.name+' · '+v.format])],active,id=>setting('outfit',id));
  picks.id='outfit';
  const content=card(row(picks,button('Добавить',()=>run('outfit'),'folder-plus')),
    el('small','','VRM 0.x, 1.0 или GLB с гуманоидным скелетом и встроенными текстурами до 128 МБ. Поддержка мимики и физики зависит от файла.'));
  if(active)content.append(button('Вернуть Крул',()=>setting('outfit',''),'undo-2'),
    el('small','','Настройки одежды применяются к Крул. У другого персонажа предметы могут сместиться из-за пропорций.'));
  for(const v of files){
    const more=button('',()=>modal('Убрать образ из Vesper?',el('p','secondary','Будет удалена только копия '+v.name+' в библиотеке Vesper.'),()=>run('dropOutfit',v.id)),'trash-2','quiet','Убрать образ');
    content.append(row(stack(el('div','',v.name),el('small','',v.format+' · объектов сетки '+v.meshes)),spacer(),more));
  }
  return content;
}
function lookPage(box){
  const s=state.settings;
  const looks=el('div','looks');
  for(const [id,label,c] of [['ruby','Рубин','#d33a5c'],['lilac','Аметист','#bd80f4'],['snow','Иней','#ade8ff'],['emerald','Нефрит','#50c4ab'],['noir','Сапфир','#6185c9']]){
    const b=button(label,()=>setting('style',id),null,'look'+(s.style===id?' selected':''));
    const dot=el('b');dot.style.background=c;b.prepend(dot);looks.append(b);
  }
  const level=el('div','seg levels');
  for(const [id,title] of [['lively','Живая'],['quiet','Спокойная'],['manual','По команде']]){
    const b=button(title,()=>setting('animation',id),null,s.animation===id?'selected':'');
    b.dataset.level=id;b.setAttribute('aria-pressed',String(id===s.animation));level.append(b);
  }
  const descriptions={
    lively:'Крул сама выбирает занятия, меняет позы и реагирует на курсор.',
    quiet:'Чаще читает и отдыхает. Между занятиями делает длинные паузы.',
    manual:'Сама дышит, моргает и следит за курсором. Занятия запускаешь ты.'
  };
  const discover=button('Все жесты',allGestures,'layout-grid','tag');
  const quick=el('div','grid performGrid');
  for(const name of ['kitten','paws','peace','bloom','butterfly','walk'])quick.append(gesture(name));
  const title=row(el('h3','','Занятия и эмоции'),spacer(),discover);title.classList.add('groupHeader');
  box.append(el('h2','','Характер и движения'),el('p','intro','Нажми на Крул, чтобы увидеть реакцию. Тяни мышью для поворота, приближай колёсиком.'),
    level,el('p','modeHint',descriptions[s.animation]),range('Плавность','smoothness',.75,1.5,.05,'×'),title,quick,
    button('Открыть фотостудию',photos.open,'camera','tag photosLink'),
    el('h3','','Образ Крул'),looks,
    card(toggle('Городской образ','cityLook','Светлая куртка с капюшоном, водолазка, джоггеры и кроссовки.'),
      ...(!s.cityLook?[toggle('Мантия с золотой каймой','cape'),toggle('Парадная юбка','court')]:[]),
      toggle('Заколки-крылья','pins'),toggle('Розы и жемчуг','roses'),toggle('Диадема с гранатами','crown')),
    el('h3','','Свет и тени'),card(stack(el('small','','Свет в студии и на рабочем столе'),
      select([['rose','Розовый рассвет'],['moon','Лунная ночь'],['honey','Закат'],['silk','Жемчужный свет'],['stage','На сцене']],s.light,q=>setting('light',q))),
      range('Яркость','exposure',.67,1.22,.01,'×'),
      toggle('Мягкие тени','shadows','На высоком и ультра качестве. В экономном режиме отключаются.'),
      toggle('Подсветка под музыку','musicLight','Мягкая смена оттенков по краям волос и платья во время танца.')),
    el('h3','','Музыка и танцы'),musicCard(),
    el('h3','','Рабочий стол'),card(toggle('Показывать поверх окон','avatar','Перетаскивай Крул мышью. Двойной щелчок открывает чат.'),
    toggle('Пропускать щелчки','passThrough','Можно работать сквозь модель. Ctrl + Alt + P вернёт Крул и управление мышью.'),
    toggle('Печатать вместе со мной','matchWork','Угадывает набор текста по частоте ввода и движению мыши. Буквы и названия окон не считываются.'),
    toggle('Прогулки по экрану','roam','Крул проходит несколько шагов и возвращается на место.'),
    toggle('Сидеть на окнах','windowSeat','Перетащи на верхнюю или нижнюю рамку. Щелчок по Крул вернёт её на место.'),
    row(button('Сесть на окно',async()=>{const m=await run('dock');if(m)toast(m)},'panel-top'),button('Встать',async()=>{const m=await run('stand');if(m)toast(m)},'arrow-up')),
    toggle('Самой выбирать место','autoSeat','Иногда присаживаться на свободный край. Размер окна не меняется.'),
    toggle('Подстраивать обычные окна','adaptWindows','Только по команде или при перетаскивании. Сначала уменьшается Крул. Если места мало, она временно подвинет рамку. Когда встанет, вернёт её, если ты сам не менял окно.'),

    stack(el('small','','Качество сглаживания'),select([['eco','Экономное · 1×'],['high','Высокое · 1,55×'],['ultra','Ультра · 2,15×']],s.quality,q=>setting('quality',q))),
    range('Размер','size',270,800,10,' px'),
    button('Вернуть в правый угол',()=>run('resetPet'),'corner-down-right')),
    el('h3','','Другие персонажи'),guestCard());
}
function entry(list,item){
  const data=stack(el('p','',item.text||item.phrase));
  if(item.due)data.append(el('small','',(item.done?'Выполнено · ':'')+dated(item.due)));
  if(item.steps)data.append(el('small','',item.steps.map(k=>k.label||state.examples[k]).join(' → ')));
  const controls=row();
  if(item.steps)controls.append(button('',()=>{navigate('chat');run('runShortcut',item.id)},'play','quiet','Выполнить'));
  controls.append(button('',()=>run('remove',{list,id:item.id}),'trash-2','quiet','Удалить'));
  return card(row(data,controls));
}
function commandPage(box){
  const confirmReplace=apply=>{
    modal('Заменить черновик?',el('p','secondary','Несохранённые шаги исчезнут из редактора.'),apply);
    $('#confirm').textContent='Заменить';
  };
  createCommands(box,{state,el,row,stack,card,spacer,button,select,input,icons,toast,modal,navigate,run,field,rerender:render,confirmReplace});
}
function listPage(box,list){
  const event=list==='events',fact=list==='facts';
  if(!fact){
    const tabs=el('div','seg');
    for(const [id,label] of [['events','Напоминания'],['notes','Заметки']]){
      tabs.append(button(label,()=>{plannerTab=id;render()},null,id===list?'selected':''));
    }
    box.append(tabs);
  }
  const value=el('textarea','field');
  value.rows=3;value.maxLength=1500;
  value.placeholder=fact?'Например, я предпочитаю короткие ответы':event?'О чём напомнить?':'Текст заметки';
  const date=el('input');date.type='datetime-local';
  const future=new Date(Date.now()+900000);
  date.value=new Date(future.getTime()-future.getTimezoneOffset()*60000).toISOString().slice(0,16);
  const saveItem=()=>run('add',{list,text:value.value,due:date.valueAsNumber?new Date(date.value).getTime():0});
  box.append(el('h3','',fact?'Что я о тебе знаю':event?'Новое напоминание':'Новая заметка'),
    el('p','intro',fact?'Эти факты хранятся на компьютере и учитываются в новых разговорах. Добавляй их здесь или фразой «запомни, что…».':event?'Напомню в указанное время, пока Vesper работает, в том числе в трее.':'Заметки хранятся отдельно от памяти для диалогов.'),
    card(stack(value,...(event?[date]:[]),row(spacer(),button(event?'Напомнить':'Сохранить',saveItem,'plus','accent')))));
  const items=state[list].slice();
  if(event)items.sort((a,b)=>Number(a.done)-Number(b.done)||a.due-b.due);
  for(const item of items)box.append(entry(list,item));
}
let auditionText='';
function optionsPage(box){
  const s=state.settings;
  const name=input('Имя',25);name.value=s.name;
  const bio=el('textarea','field');bio.value=s.persona;bio.maxLength=800;bio.rows=4;
  const presets=select([['v1','Крул · звонкий'],['v2','Крул · мягкий'],['v3','Крул · низкий'],['v4','Крул · с придыханием'],['v5','Крул · с усмешкой'],['irina','Ирина · лёгкий режим']],s.speaker,
    v=>setting('speaker',v));
  const phrase=input('Введи свою реплику или оставь пример',180);
  phrase.id='audition';
  phrase.value=auditionText;
  phrase.oninput=()=>{auditionText=phrase.value};
  const audition=()=>auditionText.trim()?run('speak',auditionText.trim()):run('sample');
  phrase.onkeydown=e=>{if(e.key==='Enter')audition()};
  const available=state.models.map(m=>[m,m]);
  const model=select(available.length?available:[['','Нет модели']],s.model,m=>setting('model',m));
  box.append(el('h2','','Голос и речь'),el('p','intro','Для Крул создано пять вариантов тембра. Распознавание и озвучка работают локально.'),
    card(stack(toggle('Читать ответы вслух','voice'),row(presets,button('Послушать',audition,'play','accent')),phrase,
      range('Высота','pitch',-3,6,.1),range('Темп','rate',.86,1.22,.01,'×'),range('Громкость','volume',0,1,.01,'%'),
      button('Остановить речь',()=>run('silence'),'volume-x'))),
    card(toggle('Откликаться на имя',null,'До выхода из приложения микрофон слушает локально. Скажи «'+s.name+'» и команду. Для «Крул» распознаются также созвучные слова.',enabled=>run('wake',enabled))),
    el('h3','','Личность'),card(stack(name,bio,row(spacer(),button('Применить',async()=>{
      if(!name.value.trim()||!bio.value.trim())return toast('Заполни имя и характер.');
      await setting('name',name.value);await setting('persona',bio.value);
    },'check','accent')))),
    el('h3','','Локальный ИИ'),card(row(model,button('',()=>run('refresh'),'refresh-cw','quiet','Обновить модели')),
      el('small','','Используется Ollama на этом компьютере. Снимки передаются модели после отправки сообщения.')),
    el('h3','','Оформление'),card(stack(
      row(el('span','','Тема'),select([['ruby','Рубин'],['lilac','Аметист'],['green','Хвоя'],['blue','Полночь'],['cocoa','Какао']],s.theme,k=>setting('theme',k))),
      row(button('Выбрать обои',()=>run('studio',{op:'background'}),'image-plus'),...(s.wall?[button('Сбросить',()=>run('studio',{op:'clear'}),'undo-2')]:[])),
      el('small','','Фон студии применяется к окну персонажа и доступен в фотостудии.'))),
    el('h3','','Приложение'),card(toggle('Автозапуск с Windows','automatic'),toggle('Напоминать об отдыхе','initiative','Иногда после 45 минут без общения.')),
    card(el('p','',state.hotkeys.includes('Ctrl+Alt+P')?'Ctrl + Alt + P  ·  Вернуть Крул':'Восстановление — из меню в трее'),el('p','',state.hotkeys.includes('Ctrl+Alt+V')?'Ctrl + Alt + V  ·  Голосовая команда':'Голосовая команда — кнопка микрофона'),
      el('p','',state.hotkeys.includes('Ctrl+Alt+K')?'Ctrl + Alt + K  ·  Открыть чат':'Чат — двойной щелчок по персонажу')),
    button('Выйти из Vesper',()=>run('quit'),'power'));
}
function activity(){
  const mic=state.mic;
  const listening=mic.mode==='once'||mic.mode==='loading';
  $('#micText').textContent={loading:'Подключаю…',once:'Слушаю…',wake:'По имени',off:''}[mic.mode];
  $('#mic').classList.toggle('live',mic.mode!=='off');
  $('#mic').title=mic.mode!=='off'?'Выключить микрофон':'Голосовой ввод';
  $('#mood').textContent=listening?'Слушаю':talking?'Говорю':preparing?'Готовлю голос…':state.busy?(chat()?.running?'Работаю с файлом':'Думаю…'):mic.enabled?'Жду обращения':(expressions[stage.motion.action]?.[2]||'Рядом с тобой');
  $('#stopAudio').hidden=!talking&&!preparing;
  $('#danceStop').hidden=!(dances.includes(stage.motion.action)||stage.motion.action==='dance');
  $('#speakPreview span').textContent=talking||preparing?'Стоп':'Голос';
  $('#speakPreview').title=talking||preparing?'Остановить речь':'Послушать голос';
  stage.input.listening=listening;
  stage.input.speaking=talking;
  stage.input.thinking=!!state.busy&&stage.input.thinking;
}
function render(){
  const s=state.settings;
  void photos.boot(s);
  const key=s.style+s.pins+s.cape+s.court+s.crown+s.roses+s.cityLook;
  if(cache!==key){stage.style(s);cache=key}
  else stage.configure(s);
  $('#title').textContent=pages[section][0];
  $('#name').textContent=s.name;
  $('#voice').replaceChildren(icon(s.voice?'volume-2':'volume-x'));
  $('#desktop').replaceChildren(icon('monitor'));
  $('#voice').classList.toggle('on',s.voice);$('#desktop').classList.toggle('on',s.avatar);
  for(const b of document.querySelectorAll('[data-page]'))b.classList.toggle('active',b.dataset.page===section);
  const ready=state.models.includes(s.model);
  $('#connection').classList.toggle('ready',ready);
  $('#connection span').textContent=ready?'ИИ на ПК':'ИИ недоступен';
  $('#connection').title=s.model;
  $('#recent').replaceChildren(...state.chats.map(c=>button(c.title,()=>{
    if(c.id!==state.active)run('switch',c.id);
    navigate('chat');
  },null,c.id===state.active?'selected':'')));
  $('#chat').hidden=section!=='chat';
  const box=$('#content');box.hidden=section==='chat';
  if(section==='chat')renderChat();
  else{
    const previous=box.scrollTop;
    box.replaceChildren();
    if(section==='board')board(box,{state,toast,modal,range});
    if(section==='workshop')workshop(box,{state,el,button,card,stack,row,select,spacer,input,icons,toast,modal,run,rerender:render,draft});
    if(section==='look')lookPage(box);
    if(section==='commands')commandPage(box);
    if(section==='planner')listPage(box,plannerTab);
    if(section==='memory')listPage(box,'facts');
    if(section==='options')optionsPage(box);
    box.scrollTop=previous;
  }
  activity();icons();
}
api.listen((event,data)=>{
  if(event==='state'){state=data;render();return}
  if(event==='board'){pulse(data);return}
  if(event==='navigate'){navigate(data);return}
  if(event==='workshop'){chooseTool(data);navigate('workshop');return}
  if(event==='suggest'){draft(data);return}
  if(!state)return;
  if(event==='chunk'&&state.active===data.id){
    state.partial=data.text;
    const stream=$('#stream'),list=$('#messages');
    if(stream){
      const bottom=list.scrollHeight-list.scrollTop-list.clientHeight<110;
      stream.textContent=data.text;if(bottom)list.scrollTop=list.scrollHeight;
    }
  }
  stage.event(event,data);
  if(event==='rhythm'){musicState=data;meter()}
  if(event==='studio')focusModel(true);
  if(event==='activity')stage.active=data.main;
  if(event==='toast')toast(data);
  if(event==='synthesizing'){preparing=data;activity()}
  if(event==='silence'){stopVoice();talking=false;preparing=false;api.live('speechState',false);activity()}
  if(event==='mic'){
    const changed=state.mic.enabled!==data.enabled;
    state.mic=data;
    if(changed&&section==='options')render();else activity();
  }
  if(event==='audio'){
    talking=true;preparing=false;api.live('speechState',true);activity();
    play(data,error=>{talking=false;api.live('speechState',false);if(error)toast(error);activity()});
  }
});
window.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&document.body.classList.contains('studioFocus')){focusModel(false);return}
  if(e.key==='Escape'&&!$('#dialog').open)run('silence');
  if(e.ctrlKey&&e.code==='KeyN'){navigate('chat');run('new')}
});
window.addEventListener('pointermove',e=>{
  const rect=stage.canvas.getBoundingClientRect();
  stage.input.x=Math.tanh((e.clientX-rect.left-rect.width*.5)/490);
  stage.input.y=Math.tanh((rect.top+rect.height*.19-e.clientY)/450);
  stage.input.hover=e.target===stage.canvas&&Math.abs(stage.input.x)<.2&&e.clientY<rect.top+rect.height*.33;
  if(stage.input.hover&&!e.buttons&&Math.abs(e.movementX)>4){
    stage.input.wind=Math.tanh(e.movementX*.047);
    stage.input.petStroke=Math.min(1,(stage.input.petStroke||0)+Math.abs(e.movementX)*.011);
  }
});
state=await api.run('init');
render();
if(state.settings.animation!=='manual')stage.motion.play('wave',true);
document.body.dataset.ready='true';
api.live('ready');
