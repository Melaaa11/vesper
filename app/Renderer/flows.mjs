const actions=[
  ['app','Открыть файл или программу'],['folder','Открыть папку'],['web','Открыть сайт'],
  ['activate','Перейти в окно'],['chord','Клавиши для приложения'],['delay','Подождать'],['if','Условие'],
  ['repeat','Повторить'],['bubble','Показать сообщение'],['say','Произнести'],['task','Добавить задачу'],
  ['note','Записать заметку'],['focus','Таймер фокуса'],['volume','Задать громкость']
];
const chordNames=[['save','Ctrl + S'],['find','Ctrl + F'],['all','Ctrl + A'],['copy','Ctrl + C'],['newtab','Ctrl + T'],
  ['nextTab','Ctrl + Tab'],['previousTab','Ctrl + Shift + Tab'],['restoreTab','Ctrl + Shift + T'],
  ['zoomIn','Ctrl + +'],['zoomOut','Ctrl + −'],['lineTop','Home'],['lineEnd','End']];
const when=[['last','Предыдущий шаг выполнен'],['running','Приложение запущено'],['active','Окно активно'],
  ['playing','Играет музыка'],['focus','Идёт таймер фокуса'],['morning','Сейчас утро'],['evening','Сейчас вечер']];
let draft,editing,previous=[];
const snapshot=list=>list.map(x=>typeof x==='string'?x:{...x});
export function createCommands(box,ui){
  const {state,el,row,stack,card,spacer,button,select,input,icons,toast,modal,navigate,run,field}=ui;
  const entries=[...actions,...Object.entries(state.examples)];
  const blank=()=>({phrase:'',hotkey:'',steps:['calc']});
  if(!draft)draft=blank();
  const api=window.vesper;
  const definition=el('div','flowEditor');
  const rebuild=()=>{
    definition.replaceChildren();
    const phrase=input('Например, «время работать»',90);phrase.value=draft.phrase;
    phrase.id='commandPhrase';phrase.oninput=()=>draft.phrase=phrase.value;
    const hint=el('small','','Фраза голосом или в чате');
    const trigger=stack(hint,phrase);trigger.classList.add('triggerNode');
    function steps(rows,level=0){
      const view=el('div','steps');
      function draw(){
        view.replaceChildren();
        for(const [index,item] of rows.entries()){
          const stored=typeof item==='object';
          const value=stored?(item.kind||(item.target||item.token?'app':item.url!==undefined?'web':'')):item;
          const detail=el('div','flowDetail');
          const menu=select(entries,value,v=>{
            rows[index]=v==='if'?{kind:v,test:'last',children:['wave'],otherwise:[]}:
              v==='repeat'?{kind:v,count:2,children:['wave']}:
              ['delay','focus','volume'].includes(v)?{kind:v,amount:{delay:2,focus:25,volume:30}[v]}:
              v==='web'?{url:''}:['app','folder'].includes(v)?{kind:v}:
              v==='activate'||v==='chord'?{kind:v,app:'',chord:'save'}:
              ['say','bubble','note','task'].includes(v)?{kind:v,text:''}:v;
            draw();
          });
          menu.setAttribute('aria-label','Действие '+(index+1));menu.className='nodeType';
          const remove=button('',()=>{rows.splice(index,1);draw()},'x','quiet','Убрать шаг');
          const up=button('',()=>{if(index>0){rows.splice(index-1,0,rows.splice(index,1)[0]);draw()}},'arrow-up','quiet','Поднять');
          up.disabled=index===0;
          const heading=row(el('span','nodeIndex',index+1),menu,up,remove);
          const panel=stack(heading,detail);
          panel.classList.add('flowNode');panel.dataset.node=value;
          const edit=(key,caption,length=400)=>{
            const f=input(caption,length);f.value=item[key]||'';f.oninput=()=>item[key]=f.value;
            f.setAttribute('aria-label',caption);return f;
          };
          if(value==='app'||value==='folder'){
            const choose=button(item.label||'Выбрать…',async()=>{
              const result=await run('pick',value);if(!result)return;
              rows[index]={...result,kind:value};draw();
            },'folder-open','tag');
            detail.append(choose);
          }
          if(value==='web')detail.append(edit('url','https://…',2000));
          if(['bubble','say','note','task'].includes(value))detail.append(edit('text','Что написать или сказать?'));
          if(['activate','chord'].includes(value)){
            detail.append(edit('app','Имя приложения, например notepad.exe',80));
            if(value==='chord')detail.append(select(chordNames,item.chord,v=>item.chord=v),
              el('small','','Выполнится только в активном окне указанного приложения.'));
          }
          if(['delay','focus','volume','repeat'].includes(value)){
            const key=value==='repeat'?'count':'amount';
            const amount=el('input');amount.type='number';amount.value=item[key];
            amount.min=value==='volume'?0:value==='delay'?.1:value==='repeat'?2:1;
            amount.max={volume:100,delay:600,repeat:10,focus:180}[value];amount.step=value==='delay'?.1:1;
            amount.oninput=()=>item[key]=+amount.value;
            detail.append(row(amount,el('small','',{volume:'%',delay:'секунд',repeat:'повторов',focus:'минут'}[value])));
          }
          if(value==='repeat')detail.append(steps(item.children,level+1));
          if(value==='if'){
            detail.append(select(when,item.test,v=>{item.test=v;draw()}));
            if(item.test==='active'||item.test==='running')detail.append(edit('app','Имя приложения, например msedge.exe',80));
            detail.append(el('strong','branch yes','Да'),steps(item.children,level+1),el('strong','branch no','Нет'),steps(item.otherwise,level+1));
          }
          view.append(panel);
        }
        const add=button('Шаг',()=>{rows.push('wave');draw()},'plus','addNode');
        view.append(add);
        icons();
      }
      draw();return view;
    }
    const picker=steps(draft.steps);
    const marks=[['','Без сочетания'],...['Ctrl+Alt','Ctrl+Shift','Alt+Shift'].flatMap(prefix=>
      [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',...Array.from({length:12},(_,i)=>'F'+(i+1))].map(k=>prefix+'+'+k)
      .filter(c=>!['Ctrl+Alt+V','Ctrl+Alt+K','Ctrl+Alt+P','Ctrl+Alt+T','Ctrl+Alt+G'].includes(c)).map(c=>[c,c.replaceAll('+',' + ')]))];
    const hotkey=select(marks,draft.hotkey||'',value=>draft.hotkey=value);
    hotkey.className='flowKeys';hotkey.setAttribute('aria-label','Горячие клавиши');
    const reset=()=>{draft=blank();editing=null;rebuild()};
    const save=async()=>{
      try{
        const id=await api.run('shortcut',{...draft,id:editing});
        if(!id)return;
        draft=blank();editing=null;
        ui.rerender();toast('Команда сохранена');
      }catch(e){toast(e.message)}
    };
    definition.append(trigger,picker,row(hotkey,spacer(),button('Сбросить',reset,'rotate-ccw','quietText'),
      button(editing?'Обновить':'Сохранить',save,null,'accent')));
    icons();
  };
  rebuild();
  const samples=row();samples.classList.add('recipes');
  for(const [name,steps] of [
    ['Час работы',[{kind:'focus',amount:60},'keys',{kind:'bubble',text:'Отсчёт начался.'}]],
    ['Музыкальная пауза',[{kind:'if',test:'playing',children:['musicOn'],otherwise:['play',{kind:'delay',amount:1.5},'musicOn']}]],
    ['Разминка',[{kind:'repeat',count:2,children:['stretch',{kind:'delay',amount:5.7}]},'tea']]
  ])samples.append(button(name,()=>{
    const apply=()=>{draft={phrase:name,hotkey:'',steps:structuredClone(steps)};editing=null;rebuild()};
    if(draft.phrase||editing)ui.confirmReplace(apply);else apply();
  },null,'tag'));
  box.append(el('h2','','Своя команда'),el('p','intro','Собери цепочку действий и дай ей имя. Для запуска произнеси фразу, напиши её в чате или назначь клавиши.'),samples,definition);
  if(state.shortcuts.length)box.append(el('h3','','Сохранённые команды'));
  for(const rule of state.shortcuts){
    const summary=rule.steps.map(step=>step.label||state.examples[step]).join(' → ');
    const edit=()=>{
      draft=structuredClone(rule);editing=rule.id;rebuild();box.scrollTop=0;definition.querySelector('input').focus();
    };
    box.append(card(stack(row(el('strong','',rule.phrase),spacer(),button('',()=>{navigate('chat');run('runShortcut',rule.id)},'play','quiet','Выполнить'),
      button('',()=>draft.phrase&&editing!==rule.id?ui.confirmReplace(edit):edit(),'pencil','quiet','Изменить'),
      button('',()=>modal('Удалить команду?',el('p','secondary',rule.phrase),()=>run('remove',{list:'shortcuts',id:rule.id})),'trash-2','quiet','Удалить')),
      el('small','',(rule.hotkey?(rule.hotkeyError?'Комбинация занята · ':rule.hotkey+' · '):'')+summary))));
  }
  box.append(el('h3','','Быстрые действия'));
  const grid=el('div','grid');
  for(const [key,name] of Object.entries(state.examples))grid.append(button(name,()=>{navigate('chat');run('action',key)},'play'));
  box.append(grid,el('h3','','Фразы с параметрами'));
  for(const example of ['Найди файл договор','Найди в интернете концерты Москвы','Напомни через 20 минут проверить чай','Заметка: новая идея','Запомни, что я люблю кофе']){
    box.append(button(example,()=>{navigate('chat');field.value=example;field.oninput()},'arrow-up-right'));
  }
}

