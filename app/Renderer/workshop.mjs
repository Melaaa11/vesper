import {calculate} from './calculator.mjs';
import {match} from './match.mjs';
let pane='games',selected='',sheet=0,formula='',recent=[];
const papers=[{title:'',text:'',format:'docx'}];
const formats=[['docx','Word'],['xlsx','Excel'],['pptx','PowerPoint'],['md','Markdown'],['txt','Текст']];
const tools=[['games','Игры','gamepad-2'],['paper','Документы','files'],['chess','Шахматы','crown'],['calc','Счёт','calculator']];
export function chooseTool(name,id){
  if(tools.some(([k])=>k===name))pane=name;
  if(id)selected=id;
}
export function editPaper(text,title=''){
  if(papers[sheet].text||papers[sheet].title)sheet=papers.push({format:'docx',text,title})-1;
  else Object.assign(papers[sheet],{text,title});
  pane='paper';
}
const pending=new Map();
function library(box,{state,el,button,card,stack,row,select,spacer,input,toast,modal,run,rerender}){
  const game=state.games.find(g=>g.id===selected);
  const title=input('Название игры',72);
  title.id='gameTitle';
  const role=el('textarea','field');role.maxLength=950;
  role.placeholder='Партнёр по игре. Давай короткие подсказки без спойлеров.';
  const progress=el('textarea','field');progress.maxLength=3400;
  progress.placeholder='Где мы остановились, уровень, цель, что уже пробовали…';
  let record=pending.get(selected)||{name:game?.name||'',role:game?.role||'',progress:game?.progress||''};
  for(const [key,field] of [['name',title],['role',role],['progress',progress]]){
    field.value=record[key];
    field.oninput=()=>{record[key]=field.value;pending.set(selected,record)};
  }
  const pick=select([['','Новая игра'],...state.games.map(g=>[g.id,g.name])],game?.id||'',id=>{selected=id;rerender()});
  const save=async open=>{
    const key=selected;
    const id=await run('game',{op:'save',id:game?.id,...record});
    if(!id)return;
    pending.delete(key);selected=id;
    if(open){await run('game',{op:'open',id});void run('act','arcade')}
    else{rerender();toast('Игра сохранена')}
  };
  const top=row(pick,spacer());
  if(game)top.append(button('',()=>modal('Убрать игру из списка?',el('p','','Сотрутся роль и заметки о прохождении. Переписка останется в истории.'),()=>{
    pending.delete(selected);selected='';run('game',{op:'remove',id:game.id});
  }),'trash-2','quiet','Убрать игру'));
  const actions=row(button('Сохранить',()=>save(false),'check'),button('К игре',()=>save(true),'messages-square','accent'));
  actions.lastChild.id='enterGame';
  box.append(card(stack(top,title,el('small','','Как помогать'),role,el('small','','Текущее прохождение'),progress,actions)));
  if(game?.facts.length){
    const c=card(el('h3','','Из разговора об игре'));
    for(const fact of game.facts)c.append(row(el('p','',fact.text),button('',()=>run('game',{op:'forget',id:game.id,fact:fact.id}),'x','quiet','Забыть')));
    box.append(c);
  }
  const key=k=>state.hotkeys.includes('Ctrl+Alt+'+k)?'Ctrl + Alt + '+k:'Кнопка в чате';
  box.append(card(stack(el('strong','','Подсказки по снимку'),el('small','',key('G')+' в игровом чате подготовит снимок и вопрос. Проверь кадр, потом нажми «Отправить». Нужна модель с поддержкой изображений.'),
    el('small','','У каждой игры своя переписка. Скажи «Запомни, что я нашёл ключ», и Крул сохранит это в карточке игры.'),
    row(button('Перевести экран',()=>run('translate'),'languages'),el('small','',key('T'))))));
}
function editor(box,{el,button,card,stack,row,select,spacer,input,toast,modal,run,rerender,draft,state}){
  const p=papers[sheet],title=input('Название документа',88),text=el('textarea','field paperText');
  const count=el('small'),tip=el('small');
  title.value=p.title;title.id='paperTitle';text.value=p.text;text.id='paperBody';
  text.maxLength=220000;text.placeholder='Вставь текст или открой документ…';
  const hints={docx:'Заголовок начни с #, пункт списка с тире. **Так** выделяется жирный текст.',
    xlsx:'Пиши каждую строку отдельно. Разделитель ячеек — точка с запятой или табуляция. Подойдут и таблицы Markdown.',
    pptx:'Каждый слайд начни с # и заголовка. Разделить слайды можно также строкой из трёх дефисов.',
    txt:'Обычный текст в UTF-8.',md:'Текст с разметкой Markdown.'};
  const sync=()=>{p.title=title.value;p.text=text.value;count.textContent=text.value.length.toLocaleString('ru-RU')+' зн.';tip.textContent=hints[p.format]};
  title.oninput=text.oninput=sync;sync();
  const format=select(formats,p.format,k=>{p.format=k;sync()});format.id='paperFormat';
  const load=button('Открыть',async()=>{
    const file=await run('readPaper');
    if(!file)return;
    if(file.truncated)toast('Большой документ. Открыто только начало.');
    editPaper(file.text,file.name.replace(/\.[^.]+$/,''));
    papers[sheet].format=formats.some(([key])=>key===file.format)?file.format:'docx';
    rerender();
  },'folder-open');
  const save=button('Сохранить как…',async()=>{
    if(!p.text.trim())return toast('Введи текст.');
    const output=await run('writePaper',p);
    if(output)toast('Сохранено · '+output);
  },'download','accent');
  const discuss=button('В чат',async()=>{
    if(!p.text.trim())return toast('Введи текст.');
    if(state.attachment)return toast('Убери прежнее вложение в чате.');
    if(await run('draftPaper',p))draft('Проверь этот документ и предложи улучшения.');
  },'messages-square');discuss.id='discussPaper';
  const fresh=button('',()=>{sheet=papers.push({title:'',text:'',format:p.format})-1;rerender()},'plus','quiet','Новый черновик');
  const close=button('',()=>modal('Удалить черновик?',el('p','','Сохранённые файлы останутся на компьютере.'),()=>{
    papers.splice(sheet,1);if(!papers.length)papers.push({title:'',text:'',format:'docx'});
    sheet=Math.max(0,sheet-1);rerender();
  }),'x','quiet','Удалить черновик');
  const which=select(papers.map((v,i)=>[String(i),v.title.slice(0,23)||'Черновик '+(i+1)]),String(sheet),v=>{sheet=+v;rerender()});
  box.append(card(stack(row(which,fresh,close,spacer(),load),title,text,row(count,spacer(),format),tip,row(discuss,save))),
    el('small','','Редактор извлекает текст из документов Office и PDF, создаёт новый файл без исходного оформления. Черновики хранятся до выхода из Vesper.'));
}
function calculator(box,{el,button,card,stack,row,spacer,input,toast,run,draft}){
  const keys=el('div','calcKeys'),value=input('0',240),result=el('output','calcResult'),history=stack();
  value.id='formula';value.value=formula;value.autocomplete='off';
  function draw(){
    history.replaceChildren();
    for(const [q,a] of recent)history.append(button(q+' = '+a,()=>{value.value=q;compute();value.focus()},'', 'calcLine'));
  }
  function compute(save=false){
    formula=value.value;
    try{
      result.textContent=formula?String(calculate(formula)).replace('.',','):'0';
      if(save&&formula){
        recent=[[formula,result.textContent],...recent.filter(([q])=>q!==formula)].slice(0,8);draw();
        value.value=formula=result.textContent;value.select();
      }
    }catch(e){if(save)toast(e.message);result.textContent='…'}
  }
  value.oninput=()=>compute();
  value.onkeydown=e=>{if(e.key==='Enter')compute(true)};
  for(const key of ['C','(',')','⌫','÷','7','8','9','√','×','4','5','6','^','−','1','2','3','%','+','0',',','π','abs','=']){
    const b=button(key,()=>{
      value.focus();
      if(key==='=')return compute(true);
      if(key==='C')value.value='';
      else if(key==='⌫')value.setRangeText('',Math.max(0,value.selectionStart-(value.selectionStart===value.selectionEnd?1:0)),value.selectionEnd,'end');
      else value.setRangeText(key==='√'?'sqrt(':key==='abs'?'abs(':key,value.selectionStart,value.selectionEnd,'end');
      compute();
    },null,key==='='?'accent':'');keys.append(b);
  }
  draw();compute();
  box.append(card(stack(value,row(result,spacer(),button('',()=>{if(result.textContent!=='…')run('copy',result.textContent)},'copy','quiet','Скопировать результат')),keys,
    el('small','','Можно вводить sin, cos, tan, log, ln и sqrt. Углы указаны в радианах. Процент делит число на 100.'),
    button('Попросить объяснить',()=>formula&&draft('Объясни по шагам, как посчитать '+formula),'messages-square'))),history);
}
export function workshop(box,h){
  const {el,button,rerender}=h;
  const tabs=el('div','seg toolTabs');
  for(const [id,title,icon] of tools){
    const tab=button(title,()=>{pane=id;box.scrollTop=0;rerender()},icon,id===pane?'selected':'');tab.dataset.tool=id;tabs.append(tab);
  }
  box.append(tabs);
  const body=el('div','workshop');box.append(body);
  ({games:library,paper:editor,chess:match,calc:calculator})[pane](body,h);
}

