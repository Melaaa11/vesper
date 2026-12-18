const fs=require('node:fs/promises');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const {spawn}=require('node:child_process');
const {app,shell,dialog,desktopCapturer,screen,nativeImage}=require('electron');
const {dateText,examples}=require('./skills.cjs');

const {textTypes:suffixes,office,parseFile}=require('./documents.cjs');
const {pdfText}=require('./paper.cjs');
const images=['png','jpg','jpeg','webp'];
async function chooseFile(owner){
  const result=await dialog.showOpenDialog(owner,{properties:['openFile'],filters:[{name:'Документ, код или изображение',extensions:[...suffixes,...images,...office,'pdf']}]});
  if(result.canceled)return;
  const file=result.filePaths[0],name=path.basename(file);
  const ext=path.extname(file).toLowerCase().slice(1);
  if((await fs.stat(file)).size>25*1024*1024)throw Error('Выбери файл до 25 МБ.');
  if(images.includes(ext)){
    let img=nativeImage.createFromPath(file);
    if(img.isEmpty())throw Error('Не удалось открыть изображение.');
    const {width,height}=img.getSize();
    if(Math.max(width,height)>1440)img=img.resize(width>height?{width:1440}:{height:1440});
    return {image:img.toJPEG(90).toString('base64'),name};
  }
  return {...await parseFile(file,pdfText),path:file};
}
async function capture(owner,avatar){
  const display=screen.getDisplayMatching(owner.getBounds());
  const shown=avatar.isVisible();
  owner.hide();
  if(shown)avatar.hide();
  try{
    await new Promise(resolve=>setTimeout(resolve,350));
    const sources=await desktopCapturer.getSources({types:['screen'],thumbnailSize:{width:1440,height:1000}});
    const source=sources.find(item=>item.display_id===String(display.id))||(sources.length===1?sources[0]:null);
    if(!source||source.thumbnail.isEmpty())throw Error('Снимок недоступен. Проверь разрешение на захват экрана.');
    return {image:source.thumbnail.toJPEG(91).toString('base64'),name:'Снимок экрана'};
  }finally{
    if(shown)avatar.showInactive();
    owner.show();
  }
}

async function findFiles(query){
  const queue=['documents','downloads','desktop'].map(key=>[app.getPath(key),0]);
  const found=[];
  const until=Date.now()+4800;
  let inspected=0;
  while(queue.length&&found.length<8&&Date.now()<until&&inspected<18000){
    const [folder,depth]=queue.shift();
    let files;
    try{files=await fs.readdir(folder,{withFileTypes:true})}catch{continue}
    for(const entry of files){
      inspected++;
      if(entry.isSymbolicLink()||entry.name.startsWith('.'))continue;
      const file=path.join(folder,entry.name);
      if(entry.isDirectory()&&depth<4&&!['node_modules','bin','obj','AppData'].includes(entry.name))queue.push([file,depth+1]);
      if(entry.isFile()&&entry.name.toLowerCase().includes(query.toLowerCase())){
        found.push(file);
        if(found.length===8)break;
      }
    }
  }
  return found;
}

function launch(program){
  return new Promise((resolve,reject)=>{
    const child=spawn(path.join(process.env.SystemRoot,'System32',program),[],{detached:true,stdio:'ignore'});
    child.once('error',reject);
    child.once('spawn',()=>{child.unref();resolve()});
  });
}

const {runSteps}=require('./flows.cjs');
const {motions}=require('./gestures.cjs');
async function perform(step,{state,send,voice,performDesktop}){
  if(step?.target){
    const error=await shell.openPath(step.target);
    if(error)throw Error(error);
    return 'Открыла «'+step.label+'».';
  }
  if(step?.url){
    await shell.openExternal(step.url);
    return 'Открыла '+step.label+'.';
  }
  if(typeof step==='string'&&Object.hasOwn(motions,step)){
    send('act',step);
    return motions[step][2];
  }
  if(['dock','stand','stopDance','musicOn','musicOff'].includes(step))return performDesktop(step);
  if(['calc','notepad'].includes(step)){
    await launch(step+'.exe');
    return step==='calc'?'Открыла калькулятор.':'Открыла блокнот.';
  }
  if(['downloads','docs'].includes(step)){
    const error=await shell.openPath(app.getPath(step==='docs'?'documents':'downloads'));
    if(error)throw Error(error);
    return step==='docs'?'Открыла документы.':'Открыла загрузки.';
  }
  if(step==='browser'){
    await shell.openExternal('https://ya.ru/');
    return 'Открыла браузер.';
  }
  if(['play','prev','next','up','down','mute'].includes(step)){
    voice.post({op:'media',key:step});
    return 'Отправила мультимедийную команду «'+examples[step]+'».';
  }
  if(step==='time')return 'Сейчас '+new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})+'.';
  if(step==='date')return new Date().toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  const list={memory:state.facts,notes:state.notes,events:state.events.filter(e=>!e.done)}[step];
  if(list)return list.length?list.slice(0,12).map(item=>(item.due?dateText(item.due)+' · ':'')+item.text).join('\n'):'Список пока пуст.';
  throw Error('Этой команды нет.');
}

async function execute(plan,ctx){
  const {state,send,signal}=ctx;
  if(plan.kind==='reply'){
    if(plan.motion)send('act',plan.motion);
    return {text:plan.text};
  }
  if(plan.kind==='event'){
    state.events.unshift({id:randomUUID(),text:plan.text,due:plan.due,done:false});
    return {text:'Напомню '+dateText(plan.due)+' · '+plan.text};
  }
  if(plan.kind==='fact'||plan.kind==='note'){
    const list=plan.kind==='fact'?state.facts:state.notes;
    if(!list.some(f=>f.text===plan.text))list.unshift({id:randomUUID(),text:plan.text,created:Date.now()});
    return {text:(plan.kind==='fact'?'Запомнила. ':'Записала. ')+plan.text};
  }
  if(plan.kind==='search'){
    await shell.openExternal('https://yandex.ru/search/?text='+encodeURIComponent(plan.text));
    return {text:'Открыла результаты поиска по запросу «'+plan.text+'» в браузере.'};
  }
  if(plan.kind==='file'){
    const files=await findFiles(plan.text);
    return {text:files.length?'Нашла совпадения. Выбери файл, чтобы показать его в Проводнике.':'В просмотренных папках «Документы», «Загрузки» и на рабочем столе совпадений нет.',files};
  }
  return runSteps(plan.steps,ctx,perform);
}
module.exports={execute,chooseFile,capture};
