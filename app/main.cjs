const {app,BrowserWindow,Tray,Menu,nativeImage,Notification,globalShortcut,ipcMain,dialog,shell,screen,session,powerMonitor,clipboard}=require('electron');
const {randomUUID}=require('node:crypto');
const path=require('node:path');
const fs=require('node:fs');
const {examples,interpret,normalize,createChat,dateText}=require('./Core/skills.cjs');
const {execute,chooseFile,capture}=require('./Core/tools.cjs');
const brain=require('./Core/brain.cjs');
const {makeRule}=require('./Core/flows.cjs');
const {labels,emotion}=require('./Core/gestures.cjs');
const {names:danceNames}=require('./Core/music.cjs');
const {Wardrobe}=require('./Core/wardrobe.cjs');
const {profile,gameOf}=require('./Core/profiles.cjs');
const {pickPaper,writePaper,pdfText,printPaper}=require('./Core/paper.cjs');
const {Files}=require('./Core/files.cjs');
const {studio}=require('./Core/studio.cjs');
const {Board}=require('./Core/board.cjs');
const {Overlay}=require('./Core/overlay.cjs');
const {Desktop}=require('./Core/desktop.cjs');
const Voice=require('./Core/voice.cjs');
const testing=process.argv.includes('--verify')&&fs.existsSync(path.join(__dirname,'tests','verify.cjs'));
app.setName('Vesper');
app.setAppUserModelId('Krul.Vesper.Companion');
app.setPath('userData',testing?path.join(app.getPath('temp'),'VesperCheck-'+process.pid+'-'+Date.now()):path.join(app.getPath('appData'),'Vesper-Krul'));
if(!app.requestSingleInstanceLock()){app.quit();return}

const {state,save}=require('./Core/store.cjs')(app.getPath('userData'));
const settings=state.settings;
const locations=Object.fromEntries(['desktop','documents','downloads'].map(k=>[k,testing?
  path.resolve(__dirname,'..','..','..','FileChecks',String(process.pid),k):app.getPath(k)]));
const deskFiles=new Files({state,userData:app.getPath('userData'),locations,save,pdf:pdfText,print:printPaper,
  blocked:[path.dirname(process.execPath),__dirname,process.env.SystemRoot,process.env.ProgramFiles,process.env.ProgramData]});
const gallery=studio(app.getPath('userData'),settings,update);
const wardrobe=new Wardrobe(app.getPath('userData'),state);
let board,overlay,desktop,main,pet,tray,attachment,activeJob,quit=false,models=[],shortcuts=[],drag;
let flowStatus=null;
let lastContact=Date.now();
let lastCursor='';
let ignored=true;
let cursorTimer,scheduleTimer;
let capturing=false;
const pickedFiles=new Map();
const here=()=>state.chats.find(c=>c.id===state.active);
const notify=(window,event,data)=>{
  if(window&&!window.isDestroyed())window.webContents.send('event',event,data);
};
function send(event,data){
  if(event==='flowStatus'){flowStatus=data;board?.publish()}
  if(desktop?.anchor&&((event==='act'&&data!=='sit')||(desktop.anchor.automatic&&
      (event==='engage'||event==='mic'&&data?.mode==='once'||event==='busy'&&data))))desktop.cancel(true,true);
  if(event!=='audio')notify(pet,event,data);
  notify(main,event,data);
}
const voice=new Voice(settings,send,text=>ask(text,null,true).catch(e=>{send('toast',e.message);voice.resume()}));

function snapshot(){
  return {
    ...state,
    chats:state.chats.map(c=>c.id===state.active?c:{id:c.id,title:c.title,created:c.created,game:c.game}),
    workspace:deskFiles.root,knownFolders:locations,models,hotkeys:shortcuts,examples,busy:activeJob?.id||null,partial:activeJob?.answer||'',
    attachment:attachment?{name:attachment.name,image:attachment.image,size:attachment.text?.length||0,truncated:!!attachment.truncated}:null,
    mic:{mode:voice.mode,enabled:voice.enabled}
  };
}
function update(write=true){
  if(write)save();
  notify(main,'state',snapshot());
  board?.publish();
  notify(pet,'settings',settings);
}
function show(){
  if(!main)return;
  if(main.isMinimized())main.restore();
  main.show();main.focus();
}
app.on('second-instance',show);

function stop(){
  activeJob?.controller.abort();
  voice.silence();
  voice.resume();
}
function speakResult(result){
  const feeling=result.error?'sad':emotion(result.text);
  if(feeling)send('emotion',feeling);
  send('bubble',result.text.slice(0,185));
  if(!result.error)voice.speak(result.speak||result.text);
  else voice.resume();
}
async function ask(text,steps=null,fromVoice=false){
  if(activeJob){
    if(typeof text==='string'&&interpret(text,state)?.steps?.[0]==='stopDance'){
      stop();await performDesktop('stopDance');return;
    }
    throw Error('Дождись ответа или нажми «Стоп».');
  }
  if(typeof text!=='string'||!text.trim()||text.length>4000)throw Error('Введите от 1 до 4000 символов.');
  lastContact=Date.now();
  send('engage',1.8);
  voice.silence();voice.stopMic();
  const chat=here();
  const file=steps?null:attachment;
  if(!steps)attachment=null;
  const msg={id:randomUUID(),text:text.trim(),role:'user',time:Date.now(),attachment:file?.name};
  chat.messages.push(msg);
  if(chat.messages.length===1)chat.title=gameOf(state,chat)?.name||msg.text.slice(0,43);
  const job={controller:new AbortController(),id:chat.id,answer:''};
  activeJob=job;
  let result;
  try{
    update();
    const operation=steps||file?.image?null:deskFiles.plan(msg.text,chat,file);
    const direct=steps?{kind:'actions',steps}:interpret(msg.text,state);
    const urgent=['stopDance','stand','musicOff'].includes(direct.steps?.[0]);
    const plan=urgent?direct:operation?{kind:'work'}:!steps&&(file||chat.mode==='code')?{kind:'chat'}:direct;
    const game=gameOf(state,chat);
    if(plan.kind==='work'){
      send('busy',true);
      chat.running={id:msg.id,time:Date.now()};
      save();
      const progress=(value,target)=>{
        job.answer=value;
        if(target)chat.running.target=target;
        notify(main,'chunk',{id:chat.id,text:value});
        if(fromVoice&&!job.announced){job.announced=true;send('bubble',value)}
      };
      if(file?.path)await deskFiles.space.allow(file.path);
      result=await deskFiles.task(operation,{chat,source:file,voice:fromVoice,progress,signal:job.controller.signal});
      if(result.previewId&&fromVoice){if(!testing)show();notify(main,'navigate','chat')}
    }else if(game&&plan.kind==='fact'){
      if(!game.facts.some(f=>f.text===plan.text))game.facts.unshift({id:randomUUID(),text:plan.text.slice(0,1200)});
      result={text:'Запомнила для «'+game.name+'». '+plan.text};
    }else if(game&&plan.kind==='actions'&&plan.steps.length===1&&plan.steps[0]==='memory'){
      result={text:[game.progress,...game.facts.map(f=>f.text)].filter(Boolean).join('\n')||'Пока ничего не записано для этой игры.'};
    }else if(plan.kind==='chat'){
      const feeling=emotion(msg.text);
      if(feeling)send('emotion',feeling);
      send('busy',true);
      let previous=0;
      const answer=await brain.reply(state,chat,file,job.controller.signal,text=>{
        job.answer=text;
        if(Date.now()-previous>75){notify(main,'chunk',{id:chat.id,text});previous=Date.now()}
      });
      result={text:answer};
    }else result=await execute(plan,{state,send,voice,desktop,board,performDesktop,signal:job.controller.signal});
  }catch(e){
    const pathHint=chat.running?.target?'\n'+chat.running.target:'';
    if(chat.running&&file&&!attachment&&chat.id===state.active)attachment=file;
    result={error:true,text:(job.controller.signal.aborted?(chat.running?'Остановила работу с файлом.':(job.answer||'Ответ остановлен.')):'Не удалось закончить запрос. '+e.message)+pathHint};
  }finally{
    delete chat.running;
    activeJob=null;
    send('busy',false);
  }
  chat.messages.push({id:randomUUID(),role:'assistant',time:Date.now(),...result});
  update();
  if(!job.controller.signal.aborted)speakResult(result);
  else voice.resume();
}

async function performDesktop(key){
  if(key==='musicOn'||key==='musicOff'){
    patchSetting({key:'rhythm',value:key==='musicOn'});
    return key==='musicOn'?'Включу танец, когда услышу ритм.':'Хорошо, музыку оставлю тебе.';
  }
  if(key==='stand'||key==='stopDance'){
    const stopDancing=key==='stopDance'||desktop.rhythm?.active&&!desktop.anchor;
    if(stopDancing&&settings.rhythm)patchSetting({key:'rhythm',value:false});
    const returned=await desktop.cancel(true,true);send('act','idle');
    if(returned==='restored')return 'Встала и вернула прежнее положение и размер окна.';
    if(returned==='changed')return 'Встала. Оставила окно там, куда ты его передвинул.';
    if(returned==='failed'||returned==='busy'||returned===null)return 'Встала. Windows не дала вернуть размер окна.';
    return stopDancing?'Танцы на паузе. Скажи «Танцуй под музыку», когда продолжить.':'Уже встаю.';
  }
  if(key==='dock'){
    const found=await desktop.dock(false);
    if(!found){send('act','sit');return settings.windowSeat?'Свободного края рядом нет. Посижу на месяце.':'Посадка на окна выключена. Присяду на месяц.'}
    const edge=desktop.anchor;
    const message='Села на '+(edge.side==='top'?'верхнюю':'нижнюю')+' рамку окна.'+
      (edge.adjusted?' Верну размер окна, когда встану.':edge.height<edge.origin.height-3?' Немного уменьшилась.':'');
    send('bubble',message);return message;
  }
}
function setPetBounds(reset=false){
  desktop?.cancel(false);
  const pos=reset?null:settings.position;
  const display=pos?screen.getDisplayNearestPoint(pos):screen.getPrimaryDisplay();
  const area=display.workArea;
  const h=Math.min(settings.size,area.height-5);
  const w=Math.round(h*.89);
  const x=Math.max(area.x,Math.min(area.x+area.width-w,pos?.x??area.x+area.width-w-18));
  const y=Math.max(area.y,Math.min(area.y+area.height-h,pos?.y??area.y+area.height-h));
  pet.setBounds({x,y,width:w,height:h});
}
function petVisible(){
  if(quit||!overlay||pet.isDestroyed()||main.isDestroyed())return;
  overlay.sync(true);
}
function restorePet(){
  settings.position=null;settings.avatar=true;settings.passThrough=false;
  setPetBounds(true);applyHit();petVisible();update();
}
function applyHit(){
  if(!pet||pet.isDestroyed())return;
  pet.setIgnoreMouseEvents(settings.passThrough||ignored,{forward:true});
  if(settings.passThrough){drag=null;ignored=true}
  lastCursor='';
}
function petMenu(){
  return Menu.buildFromTemplate([
    {label:'Открыть Vesper',click:show},
    {label:'Рассмотреть модель',click:()=>{show();notify(main,'studio')}},
    {label:voice.mode==='off'?'Говорить':'Остановить микрофон',click:()=>voice.toggle()},
    {label:'Остановить речь',click:stop},
    {type:'separator'},
    {label:'Остановить танцы',click:()=>void performDesktop('stopDance')},
    {label:'Танцы',submenu:Object.entries(danceNames).map(([name,label])=>({label,click:()=>send('act',name)}))},
    {label:'Занятия и жесты',submenu:Object.entries(labels).filter(([k])=>!Object.hasOwn(danceNames,k)).map(([name,label])=>({label,click:()=>send('act',name)}))},
    {label:desktop?.anchor?'Встать с окна':'Сесть на окно',enabled:settings.windowSeat||!!desktop?.anchor,
      click:()=>void performDesktop(desktop.anchor?'stand':'dock')},
    {label:'Встать и прервать жест',click:()=>void performDesktop('stand')},
    {label:'Активность',submenu:[['lively','Живая'],['quiet','Спокойная'],['manual','По команде']].map(([value,label])=>({
       label,type:'radio',checked:value===settings.animation,click:()=>patchSetting({key:'animation',value})}))},
    {label:'Прогулки по экрану',type:'checkbox',checked:!!settings.roam,click:()=>patchSetting({key:'roam',value:!settings.roam})},
    {label:'Стиль под музыку',submenu:Object.entries({auto:'Авто',...danceNames}).map(([value,label])=>({
       label,type:'radio',checked:value===settings.musicStyle,click:()=>patchSetting({key:'musicStyle',value})}))},
    {label:'Танец под музыку',type:'checkbox',checked:!!settings.rhythm,click:()=>patchSetting({key:'rhythm',value:!settings.rhythm})},
    {type:'separator'},
    {label:settings.avatar?'Скрыть персонажа':'Показать персонажа',click:()=>{settings.avatar=!settings.avatar;petVisible();update()}},
    {label:'Пропускать щелчки сквозь Крул',type:'checkbox',checked:!!settings.passThrough,click:()=>patchSetting({key:'passThrough',value:!settings.passThrough})},
    {label:'Вернуть Крул в правый угол',click:restorePet},
    {label:'Выйти',click:()=>app.quit()}
  ]);
}
function buildWindow(options){
  const w=new BrowserWindow({...options,show:false,frame:false,icon:path.join(__dirname,'Assets','icon.png'),
    webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,sandbox:true,nodeIntegration:false,
      backgroundThrottling:false,autoplayPolicy:'no-user-gesture-required'}});
  w.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  w.webContents.on('will-navigate',e=>e.preventDefault());
  w.removeMenu();
  return w;
}

function schedule(){
  board?.tick();
  let changed=false;
  for(const task of state.events){
    if(task.done||task.due>Date.now())continue;
    task.done=true;
    changed=true;
    const message='Напоминаю. '+task.text;
    if(!testing&&Notification.isSupported()){
      const notification=new Notification({title:settings.name,body:task.text,silent:settings.voice,icon:path.join(__dirname,'Assets','icon.png')});
      notification.on('click',show);
      notification.show();
    }
    send('toast',message);send('bubble',message);
    if(!activeJob)voice.speak(message);
  }
  if(changed)update();
  if(settings.initiative&&!activeJob&&voice.mode==='off'&&Date.now()-lastContact>45*60*1000&&powerMonitor.getSystemIdleTime()<90){
    const messages=['Разомни плечи. Даже королевам нужен перерыв.','Может, пора налить чаю?','Посмотри вдаль на минутку. Я подожду.'];
    send('bubble',messages[Math.floor(Math.random()*messages.length)]);
    send('act','wink');lastContact=Date.now();
  }
}

function patchSetting({key,value}){
  const numeric={smoothness:[.75,1.5],exposure:[.67,1.22],size:[270,800],volume:[0,1],pitch:[-3,6],rate:[.86,1.22]};
  if(Object.hasOwn(numeric,key)){
    const [min,max]=numeric[key];
    if(!Number.isFinite(value)||value<min||value>max)throw Error('Недопустимое значение.');
  }else if(['voice','avatar','passThrough','pins','crown','court','cityLook','cape','automatic','initiative','roam','windowSeat','adaptWindows','autoSeat','rhythm','musicOnly','spectrum','musicLight','shadows','roses','matchWork'].includes(key)){
    if(typeof value!=='boolean')return;
  }else if(key==='animation'){
    if(!['lively','quiet','manual'].includes(value))return;
  }else if(key==='theme'){
    if(!['ruby','lilac','green','blue','cocoa'].includes(value))return;
  }else if(key==='speaker'){
    if(!['v1','v2','v3','v4','v5','irina'].includes(value))return;
  }else if(key==='light'){
    if(!['rose','honey','moon','silk','stage'].includes(value))return;
  }else if(key==='outfit'){
    if(value!==''&&!state.wardrobe.some(v=>v.id===value))throw Error('Образ не найден.');
  }else if(key==='model'){
    if(!models.includes(value))throw Error('Модель не найдена.');
  }else if(key==='musicStyle'){
    if(value!=='auto'&&!Object.hasOwn(danceNames,value))return;
  }else if(key==='quality'){
    if(!['eco','high','ultra'].includes(value))return;
  }else if(key==='style'){
    if(!['ruby','snow','lilac','emerald','noir'].includes(value))return;
  }else if(key==='name'||key==='persona'){
    value=String(value).trim().slice(0,key==='name'?25:800);
    if(!value)throw Error('Поле не может быть пустым.');
  }else return;
  if(key==='automatic'&&!testing)app.setLoginItemSettings({openAtLogin:value,path:process.execPath});
  settings[key]=value;
  if(key==='voice'&&!value)stop();
  if(key==='rhythm'||(['musicOnly','spectrum','musicStyle'].includes(key)&&settings.rhythm))desktop.music(settings.rhythm);
  if((['windowSeat','avatar'].includes(key)&&!value||key==='adaptWindows'&&!value&&desktop.anchor?.adjusted||
      key==='autoSeat'&&!value&&desktop.anchor?.automatic)&&desktop.anchor)desktop.cancel(true,true);
  if(key==='roam'&&!value&&desktop.patrol)desktop.cancel(true);
  if(key==='animation'&&value==='manual'&&desktop.patrol)desktop.cancel(true);
  if(key==='size'){settings.position=null;setPetBounds()}
  if(key==='passThrough')applyHit();
  if(key==='avatar'||key==='size')petVisible();
  update();
}
async function refresh(){
  try{models=await brain.ensure()}catch(e){models=[];send('toast',e.message)}
  update(false);
}

function bindRule(rule){
  if(testing||!rule.hotkey)return true;
  return globalShortcut.register(rule.hotkey,()=>{
    const active=state.shortcuts.find(r=>rule.id===r.id);
    if(active)void ask(active.phrase,active.steps).catch(e=>send('toast',e.message));
  });
}
async function command(kind,data){
  lastContact=Date.now();
  switch(kind){
    case 'init':return snapshot();
    case 'board':return board.command(data);
    case 'outfit':{
      const picked=await dialog.showOpenDialog(main,{title:'Добавить образ в Vesper',properties:['openFile'],
        filters:[{name:'Персонаж со скелетом',extensions:['vrm','glb']}]});
      if(picked.canceled)return;
      const item=await wardrobe.add(picked.filePaths[0]);settings.outfit=item.id;
      break;
    }
    case 'modelBytes':return wardrobe.read(data);
    case 'dropOutfit':await wardrobe.remove(data);break;
    case 'track':return {media:await desktop.nowPlaying(),rhythm:desktop.rhythm||null};
    case 'refresh':return refresh();
    case 'show':return show();
    case 'hide':main.hide();return;
    case 'minimize':main.minimize();return;
    case 'maximize':main.isMaximized()?main.unmaximize():main.maximize();return;
    case 'quit':app.quit();return;
    case 'setting':return patchSetting(data);
    case 'mic':voice.toggle();return;
    case 'wake':voice.wake(!!data);return;
    case 'silence':stop();return;
    case 'sample':voice.speak('Ну здравствуй. Ты и правда думал, что я тебя не замечу? Я Крул. Подойди поближе.',true);return;
    case 'speak':voice.speak(String(data).slice(0,800),true);return;
    case 'act':if(Object.hasOwn(labels,data)||data==='idle')send('act',data);return;
    case 'dock':case 'stand':case 'stopDance':return performDesktop(kind);
    case 'ask':void ask(data).catch(e=>send('toast',e.message));return;
    case 'action':
      if(Object.hasOwn(examples,data))void ask(examples[data],[data]).catch(e=>send('toast',e.message));
      return;
    case 'new':{
      if(!here().messages.length&&!here().game)return;
      const chat=createChat();
      state.chats.unshift(chat);state.active=chat.id;attachment=null;
      break;
    }
    case 'switch':if(state.chats.some(c=>c.id===data)){state.active=data;attachment=null}break;
    case 'deleteChat':
      if(activeJob?.id===data)throw Error('Сначала останови ответ.');
      deskFiles.forget(state.chats.find(c=>c.id===data));
      state.chats=state.chats.filter(c=>c.id!==data);
      if(!state.chats.length)state.chats.push(createChat());
      if(data===state.active){state.active=state.chats[0].id;attachment=null}
      break;
    case 'mode':if(['chat','task','code'].includes(data))here().mode=data;break;
    case 'game':{
      const info=profile(state,data);
      if(data.op==='open')attachment=null;
      update();if(data.op==='open')notify(main,'navigate','chat');
      return info?.id;
    }
    case 'studio':return gallery.command(main,data);
    case 'readPaper':return pickPaper(main);
    case 'files':{
      const chat=here();
      if(data.op==='view')return deskFiles.review(chat,data.id,'view');
      if(['decline','apply','restore'].includes(data.op)){
        if(activeJob||deskFiles.locked)throw Error('Идёт запись. Дождись результата.');
        if(data.op==='restore'){
          const result=await deskFiles.restore(chat,data.id);
          chat.messages.push({id:randomUUID(),role:'assistant',time:Date.now(),...result});
          update();return result.previewId;
        }
        try{
          send('engage',1);send('busy',true);
          const answer=await deskFiles.review(chat,data.id,data.op);
          update();if(data.op==='apply')speakResult(answer);
          return answer.text;
        }catch(e){
          const row=chat.messages.find(m=>m.previewId===data.id);
          if(row){row.text='Запись не подтверждена. '+e.message;row.error=true;update()}
          throw e;
        }finally{send('busy',false)}
      }
      if(data.op==='pick'){
        const pick=await dialog.showOpenDialog(main,{title:'Рабочая папка для файлов Крул',properties:['openDirectory','createDirectory']});
        if(!pick.canceled){await deskFiles.space.allow(pick.filePaths[0],true);update()}
        return deskFiles.root;
      }
      if(data.op==='folder'){
        const dir=Object.values(locations).concat(state.folders).find(d=>d===data.path);
        if(data.path&& !dir)return;
        state.workFolder=dir||'';update();return deskFiles.root;
      }
      if(data.op==='forget'){
        state.folders=state.folders.filter(d=>d!==data.path);
        if(state.workFolder===data.path)state.workFolder='';
        update();return deskFiles.root;
      }
      if(data.op==='open'){
        const folder=deskFiles.root;
        await deskFiles.space.check(folder);
        if(!state.workFolder)await fs.promises.mkdir(folder,{recursive:true});
        const error=await shell.openPath(folder);if(error)throw Error(error);
        return;
      }
      if(data.op==='source'){
        const row=chat.messages.find(r=>r.id===data.id);
        const file=row?.files?.[0];
        if(!file||!row.record||row.record.type==='folder')return;
        const current=await deskFiles.inspect(file);
        attachment={path:file,name:path.basename(file),text:current.text.slice(0,220000),truncated:current.text.length>220000};
        chat.lastFile=file;update();return true;
      }
      return;
    }
    case 'writePaper':return writePaper(main,data);
    case 'draftPaper':{
      const text=String(data.text).trim();
      if(!text||text.length>220000)throw Error('Нужен текст до 220 000 знаков.');
      attachment={name:String(data.title||'Черновик').slice(0,120),text};update(false);return true;
    }
    case 'attach':case 'screen':case 'translate':case 'guide':{
      if(capturing)return;
      if(kind==='guide'&&!gameOf(state,here())){
        show();notify(main,'workshop','games');return;
      }
      capturing=kind!=='attach';
      if(capturing)board.capture(true);
      try{
        const file=capturing?await capture(main,pet):await chooseFile(main);
        if(file){
          attachment=file;
          if(kind==='guide'||kind==='translate'){
            update(false);notify(main,'suggest',kind==='translate'?'Переведи на русский текст на снимке. Сохрани порядок абзацев.':
              'Посмотри на снимок игры и подскажи следующий шаг без спойлеров.');
          }
        }
      }finally{if(capturing)board.capture(false);capturing=false;petVisible()}
      break;
    }
    case 'detach':attachment=null;break;
    case 'copy':clipboard.writeText(String(data));return;
    case 'reveal':
      if(here().messages.some(msg=>msg.files?.includes(data)))shell.showItemInFolder(data);
      return;
    case 'export':{
      const text=here().messages.map(m=>(m.role==='user'?'Вы':settings.name)+' · '+dateText(m.time)+'\r\n'+m.text).join('\r\n\r\n');
      const result=await dialog.showSaveDialog(main,{defaultPath:'Vesper — разговор.txt',filters:[{name:'Текст',extensions:['txt']}]});
      if(!result.canceled)await fs.promises.writeFile(result.filePath,text);
      return;
    }
    case 'add':{
      if(!['facts','notes','events'].includes(data.list))return;
      const value=String(data.text).trim().slice(0,1500);
      if(!value)throw Error('Введите текст.');
      const item={id:randomUUID(),text:value,created:Date.now()};
      if(data.list==='events'){
        if(!Number.isFinite(data.due)||data.due<=Date.now())throw Error('Выбери время в будущем.');
        item.due=data.due;item.done=false;
      }
      state[data.list].unshift(item);
      break;
    }
    case 'pick':{
      const folder=data==='folder';
      const selection=await dialog.showOpenDialog(main,{
        properties:[folder?'openDirectory':'openFile'],
        title:folder?'Папка для голосовой команды':'Приложение или документ для команды',
        ...(folder?{}:{filters:[{name:'Приложение или документ',extensions:['exe','lnk','pdf','docx','xlsx','pptx','txt','md','png','jpg','mp3','mp4']}]})
      });
      if(selection.canceled)return;
      const file=selection.filePaths[0],token=randomUUID();
      pickedFiles.set(token,file);
      return {token,label:path.basename(file)};
    }
    case 'runShortcut':{
      const rule=state.shortcuts.find(c=>c.id===data);
      if(rule)void ask(rule.phrase,rule.steps).catch(e=>send('toast',e.message));
      return;
    }
    case 'shortcut':{
      const {rule,tokens}=makeRule(data,state.shortcuts,pickedFiles);
      const old=state.shortcuts.find(c=>c.id===rule.id);
      if(rule.hotkey&&old?.hotkey!==rule.hotkey&&!bindRule(rule))throw Error('Эти клавиши уже заняты. Выбери другое сочетание.');
      if(!testing&&old?.hotkey&&old.hotkey!==rule.hotkey)globalShortcut.unregister(old.hotkey);
      if(old)Object.assign(old,rule);else state.shortcuts.unshift(rule);
      for(const token of tokens)pickedFiles.delete(token);
      update();
      return rule.id;
    }
    case 'remove':
      if(data.list==='shortcuts'&&!testing){
        const key=state.shortcuts.find(r=>r.id===data.id)?.hotkey;
        if(key)globalShortcut.unregister(key);
      }
      if(['facts','notes','events','shortcuts'].includes(data.list))state[data.list]=state[data.list].filter(x=>x.id!==data.id);
      break;
    case 'resetPet':return restorePet();
    default:return;
  }
  update();
}
ipcMain.handle('command',async(event,kind,data)=>{
  const source=board?.owner(event.sender);
  if(source){
    if(kind!=='board')return;
    try{return {value:await board.command(data,source)}}catch(e){return {error:e.message}}
  }
  if(event.sender!==main.webContents&&event.sender!==pet.webContents)return;
  if(kind==='files'&&event.sender!==main.webContents)return;
  try{return {value:await command(kind,data)}}catch(e){return {error:e.message}}
});

ipcMain.on('live',(event,kind,data)=>{
  if(kind==='widget-resize')return board?.resize(event.sender,data);
  if(kind==='ready'&&(event.sender===main.webContents||event.sender===pet.webContents)){
    if(!testing)petVisible();
    if(desktop?.rhythm)event.sender.send('event','rhythm',desktop.rhythm);
    return;
  }
  if(event.sender===main.webContents){
    if(kind==='ended')voice.finished(data);
    if(kind==='speechState')notify(pet,'speechState',!!data);
    if(kind==='writing')notify(pet,'writing',!!data);
    if(kind==='viseme'){
      if(data===0)send('viseme',0);
      else if(data&&[data.open,data.round,data.spread].every(n=>Number.isFinite(n)&&n>=0&&n<=1)){
        send('viseme',{open:data.open,round:data.round,spread:data.spread});
      }
    }
    return;
  }
  if(event.sender!==pet.webContents)return;
  if(kind==='menu')petMenu().popup({window:pet});
  if(kind==='pose')desktop.position(data,drag);
  if(kind==='perch'&&!drag&&!testing&&settings.windowSeat&&settings.autoSeat&&settings.animation!=='manual')void desktop.dock(false,{automatic:true});
  if(kind==='hit'&&!settings.passThrough&&!drag&&ignored===!!data){
    ignored=!data;
    applyHit();
  }
  if(kind==='down')drag={point:screen.getCursorScreenPoint(),bounds:pet.getBounds()};
  if(kind==='up'&&drag){
    const moved=drag.moved;
    drag=null;
    if(moved){
      const {x,y}=pet.getBounds();
      settings.position={x,y};setPetBounds();save();
      if(settings.windowSeat)void desktop.dock(true);
    }
  }
});
function cursor(){
  if(quit||pet.isDestroyed()||!pet.isVisible())return;
  const pt=screen.getCursorScreenPoint();
  if(drag){
    const dx=pt.x-drag.point.x,dy=pt.y-drag.point.y;
    if(!drag.moved&&Math.hypot(dx,dy)>4){drag.moved=true;desktop.cancel(false)}
    if(drag.moved)pet.setPosition(drag.bounds.x+dx,drag.bounds.y+dy);
  }else desktop.tick();
  const b=pet.getBounds();
  const key=[pt.x,pt.y,b.x,b.y].join();
  if(key===lastCursor&&!drag)return;
  lastCursor=key;
  notify(pet,'cursor',{x:pt.x-b.x,y:pt.y-b.y,sx:pt.x,sy:pt.y,moving:!!drag?.moved});
}

app.whenReady().then(async()=>{
  session.defaultSession.setPermissionRequestHandler((_w,_p,callback)=>callback(false));
  const {width,height}=screen.getPrimaryDisplay().workAreaSize;
  main=buildWindow({width:Math.min(1220,width),height:Math.min(805,height),minWidth:870,minHeight:585,
    backgroundColor:'#15121d',title:'Vesper'});
  pet=buildWindow({width:300,height:400,transparent:true,resizable:false,skipTaskbar:true,focusable:false,
    hasShadow:false,alwaysOnTop:true,title:'Крул'});
  desktop=new Desktop({pet,screen,settings,
    emit:(event,value)=>['edge','direction'].includes(event)?notify(pet,event,value):send(event,value),
    muted:()=>!!voice.job||!!activeJob||voice.mode==='once'});
  board=new Board({main,state,desktop,screen,buildWindow,voice,testing,notify,update,save,stop,
    go:page=>{show();notify(main,'navigate',page)},
    status:()=>({busy:!!activeJob||!!voice.job||voice.mode==='once',
      title:flowStatus?'Шаг '+flowStatus.step+' · '+flowStatus.title:activeJob?(state.chats.find(c=>c.id===activeJob.id)?.running?'Крул работает с файлом':'Крул думает…'):voice.mode==='once'?'Слушаю…':voice.job?'Крул говорит':'Готово'}),
    alert:message=>{
      send('bubble',message);send('toast',message);send('act','stretch');
      if(!activeJob&&!testing&&settings.voice)voice.speak(message);
      if(!testing&&Notification.isSupported())new Notification({title:settings.name,body:message,silent:true}).show();
    }});
  overlay=new Overlay(pet,desktop.bridge,()=>!testing&&!quit&&!capturing&&settings.avatar,visible=>{
    if(!visible){if((desktop.patrol||desktop.anchor)&&!capturing)desktop.cancel(true);drag=null}
    lastCursor='';
    send('activity',{pet:visible,main:main.isVisible()&&!main.isMinimized()});
  });
  pet.setAlwaysOnTop(true,'screen-saver');
  applyHit();
  setPetBounds();
  for(const ev of ['show','hide','minimize','restore','focus','blur','moved','resized'])main.on(ev,petVisible);
  main.on('close',e=>{if(!quit){e.preventDefault();main.hide()}});
  if(!testing){
    const image=nativeImage.createFromPath(path.join(__dirname,'Assets','icon.png'));
    tray=new Tray(image.resize({width:32,height:32}));
    tray.setToolTip('Vesper • Крул');
    tray.on('click',show);tray.on('right-click',()=>tray.popUpContextMenu(petMenu()));
    const quickCapture=kind=>{void command(kind).catch(e=>{show();send('toast',e.message)})};
    for(const [key,fn] of [['Ctrl+Alt+T',()=>quickCapture('translate')],['Ctrl+Alt+G',()=>quickCapture('guide')],['Ctrl+Alt+V',()=>voice.toggle()],['Ctrl+Alt+K',show],['Ctrl+Alt+P',restorePet]]){
      if(globalShortcut.register(key,fn))shortcuts.push(key);
    }
    for(const rule of state.shortcuts)if(!bindRule(rule))rule.hotkeyError=true;
    const rebuild=()=>{
      if(quit||pet.isDestroyed())return;
      setPetBounds();petVisible();
    };
    for(const ev of ['display-added','display-removed','display-metrics-changed'])screen.on(ev,rebuild);
    for(const ev of ['resume','unlock-screen'])powerMonitor.on(ev,()=>setTimeout(rebuild,430));
    let crashes=0;
    pet.webContents.on('render-process-gone',()=>{
      if(quit||pet.isDestroyed())return;
      if(++crashes>3){send('toast','Не удалось восстановить 3D. Перезапусти Vesper.');return}
      setTimeout(()=>{
        if(quit||pet.isDestroyed())return;
        desktop.cancel(true);drag=null;ignored=true;applyHit();
        void pet.loadFile(path.join(__dirname,'Renderer','pet.html'));
      },780);
    });
    overlay.start();
  }
  if(testing)for (const w of [main,pet])w.webContents.on('console-message',(event)=>{
    if(event.level==='error'||event.level===3)console.error(event.message,event.lineNumber);
  });
  await Promise.all([main.loadFile(path.join(__dirname,'Renderer','index.html')),pet.loadFile(path.join(__dirname,'Renderer','pet.html'))]);
  if(!testing){
    show();
    board.restore();
    if(settings.voice)voice.warm();
    if(settings.rhythm)desktop.music(true);
  }
  petVisible();
  cursorTimer=setInterval(cursor,16);
  scheduleTimer=setInterval(schedule,1000);
  void refresh();
  if(testing)await require(process.argv.includes('--components')?'./tests/components.cjs':'./tests/verify.cjs')({main,pet,state,command,voice,schedule,desktop,send,board,wardrobe,deskFiles,ask});
}).catch(error=>{console.error(error);if(!testing)dialog.showErrorBox('Vesper',error.message);app.exit(1)});
app.on('before-quit',()=>{
  quit=true;
  clearInterval(cursorTimer);
  clearInterval(scheduleTimer);
  activeJob?.controller.abort();
  board?.close();overlay?.close();desktop?.close();
  voice.close();
  tray?.destroy();
  globalShortcut.unregisterAll();
});
app.on('window-all-closed',()=>app.quit());
