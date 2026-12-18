const api=window.vesper;
const cfg={
  island:['Островок','audio-lines'],clock:['Время','clock'],timer:['Фокус','timer'],sys:['Компьютер','activity'],
  music:['Музыка','headphones'],tasks:['Задачи','list-checks'],calendar:['Календарь','calendar-days'],
  notes:['Заметки','notebook-pen'],weather:['Погода','cloud-sun'],rates:['Курсы','chart-line']
};
const icons=()=>window.lucide.createIcons();
const node=(tag,cls='',text='')=>{const el=document.createElement(tag);el.className=cls;el.textContent=text;return el};
const el=(cls,...kids)=>{const div=node('div',cls);div.append(...kids);return div};
const icon=symbol=>{const i=node('i');i.setAttribute('data-lucide',symbol);return i};
const action=(text,symbol,fn,cls='')=>{
  const b=node('button','tb '+cls,symbol?'':text);
  b.title=text;b.setAttribute('aria-label',text);b.onclick=fn;
  if(symbol)b.append(icon(symbol));return b;
};
const when=(ms,opt={hour:'2-digit',minute:'2-digit'})=>new Date(ms).toLocaleString('ru-RU',opt);
const dateKey=dt=>[dt.getFullYear(),dt.getMonth(),dt.getDate()].join('-');
const pretty=ms=>{const s=Math.ceil(ms/1000);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const fmt=v=>Math.round(v)+'°';
const remove=t=>t?.remove();
const empty=message=>node('p','soft',message);
function createTile(id,options){
  const widget=options.widget;
  const details=options.details;
  const island=id==='island';
  const [name,symbol]=cfg[id]||[details?.name||'Карточка','sticky-note'];
  const root=el('tile tile-'+(details?'custom':id));
  const content=el('tileContent');
  const status=node('span','widgetStatus');
  const fail=m=>{status.hidden=false;status.textContent=m;setTimeout(()=>status.hidden=true,4000)};
  const run=async(op,value,detail)=>{
    try{return await api.run('board',{id,op,value,detail})}catch(e){(options.error||fail)(e.message)}
  };
  const button=(name,symbol,op,value,detail)=>action(name,symbol,()=>run(op,value,detail));
  const mark=button(widget?'Поверх окон':options.on?'Убрать с экрана':'На рабочий стол',widget?'pin':options.on?'monitor-check':'monitor-up',widget?'pin':'widget');
  mark.classList.toggle('enabled',!!options.on);
  const title=el('tileTitle',icon(symbol),node('strong','',name));
  const x=button('Убрать с экрана','x','close');
  if(!island){
    title.append(el('spacer'),mark);
    if(widget)title.append(x);
    if(!widget&&details)title.append(action('Удалить карточку','trash-2',()=>options.remove(id)));
    root.append(title);
  }
  root.append(content,status);
  status.hidden=true;
  const label=node('span','minor');
  let update;
  const h=node('strong','tileValue');
  if(id==='clock'){
    const date=node('p','dayName');
    const sec=node('small','seconds');
    content.append(el('clockTime',h,sec),date);
    update=()=>{
      h.textContent=when(Date.now());
      sec.textContent=String(new Date().getSeconds()).padStart(2,'0');
      date.textContent=when(Date.now(),{weekday:'long',day:'numeric',month:'long'});
    };
  }else if(id==='sys'){
    const cells=['CPU','Память','GPU'].map((l,i)=>{
      const p=node('span','reading');
      const bar=node('i');return {p,bar,box:el('usage meter'+i,node('span','minor',l),el('spark',bar),p)};
    });
    const trace=node('canvas','trace');trace.width=555;trace.height=76;
    content.append(trace,...cells.map(v=>v.box),label);
    update=({monitor:m})=>{
      if(!m){label.textContent='Измеряю нагрузку…';return}
      const ctx=trace.getContext('2d');ctx.clearRect(0,0,555,76);
      const values=[m.cpu,m.ram,m.gpu?.load];
      cells.forEach(({p,bar},i)=>{
        bar.style.width=(values[i]||0)+'%';p.textContent=Number.isFinite(values[i])?values[i]+'%':'—';
        ctx.strokeStyle=['#ff96b6','#c4a4ff','#74d5cf'][i];ctx.lineWidth=3.1;ctx.beginPath();
        m.history.forEach((v,k)=>ctx.lineTo(554-12*(m.history.length-1-k),73-v[i]*.68));ctx.stroke();
      });
      label.textContent=m.used+' / '+m.total+' ГБ'+(m.gpu?.temp?'   ·   GPU '+m.gpu.temp+' °C':'');
    };
  }else if(id==='timer'){
    const toggle=action('Старт','play',()=>{});
    const reset=button('Сбросить','rotate-ccw','timer','reset');
    const progress=node('i');
    const bar=el('spark timerLine',progress);
    let mode;
    content.append(el('tileFlex',h,el('spacer'),toggle,reset),bar,
      el('tileFlex options',button('15 мин',null,'timer','work',900),button('25 мин',null,'timer','work',1500),button('Пауза 5 мин',null,'timer','rest',300)),label);
    update=({timer:t})=>{
      h.textContent=pretty(t.left||1500000);
      progress.style.width=(t.total?100-100*t.left/t.total:0)+'%';
      const next=t.running?'pause':t.left?'resume':'work';
      if(mode!==next){
        mode=next;toggle.replaceChildren(icon(t.running?'pause':'play'));toggle.title=t.running?'На паузу':'Начать';
        toggle.setAttribute('aria-label',toggle.title);
        toggle.onclick=()=>run('timer',next,1500);icons();
      }
      label.textContent=(t.left?(t.session==='rest'?'Перерыв':'Сосредоточиться')+'   ·   ':'')+'Завершено за всё время — '+t.count;
    };
  }else if(id==='music'){
    const track=node('div','playing');
    const artist=node('span','minor');
    const record=el('disc',icon('music-2'));
    const controls=el('tileFlex buttons');
    for(const [key,title,symbol] of [['down','Тише','volume-1'],['prev','Назад','skip-back'],['play','Пауза или продолжить','play'],['next','Далее','skip-forward'],['up','Громче','volume-2']]){
      const b=button(title,symbol,'media',key);
      if(key==='play')b.classList.add('transport');
      controls.append(b);
    }
    const bar=node('i');
    content.append(el('tileFlex',record,el('musicLine',track,artist)),el('spark musicProg',bar),controls,label);
    let on=null;
    update=({media:m,rhythm:r})=>{
      const playing=!!m?.playing;
      track.textContent=m?.title||'Плеер Windows';
      track.title=track.textContent;
      artist.textContent=m?.artist||m?.album||(m?'Данные сессии Windows':'Открой плеер и включи музыку');
      bar.style.width=(m?.length?Math.min(100,m.position/m.length*100):0)+'%';
      if(playing!==on){
        on=playing;record.classList.toggle('spin',on);
        controls.querySelector('.transport').replaceChildren(icon(on?'pause':'play'));icons();
      }
      label.textContent=r?.active?r.label+' · '+r.tempo+' уд/мин':playing?'Играет сейчас':'Управление воспроизведением';
    };
  }else if(['notes','tasks'].includes(id)){
    const todo=id==='tasks';
    const list=el('tileList'),input=node('input','miniField');
    input.type='text';input.maxLength=450;input.placeholder=todo?'Новая задача':'Новая заметка';
    const create=async()=>{
      const v=input.value.trim();if(!v)return;
      input.value='';
      await run(todo?'todo':'addNote',v);
    };
    input.onkeydown=e=>{if(e.key==='Enter')create()};
    content.append(el('tileFlex',input,action('Добавить','plus',create,'enabled')),list);
    let last;
    update=data=>{
      const a=todo?data.todos:data.notes,key=JSON.stringify(a);
      if(last===key)return;
      last=key;
      list.replaceChildren();
      if(!a?.length)list.append(empty(todo?'Задач пока нет':'Здесь появятся твои записи'));
      for(const row of a||[]){
        const text=node('p',row.done?'checked':'',row.text);
        const element=el('tileFlex item',text);
        if(todo)element.prepend(button('Выполнено',row.done?'circle-check':'circle','check',row.id));
        if(todo&&!widget)element.append(button('Убрать','x','discard',row.id));
        list.append(element);
      }
      icons();
    };
  }else if(id==='calendar'){
    let view=new Date(),date=dateKey(view),events=[];
    const grid=el('days'),items=el('tileList agenda');
    const month=node('strong','month');
    const step=n=>{view=new Date(view.getFullYear(),view.getMonth()+n,1);date=dateKey(view);paint()};
    content.append(el('tileFlex options',action('Назад','chevron-left',()=>step(-1)),month,el('spacer'),
      action('Сегодня',null,()=>{view=new Date();date=dateKey(view);paint()}),action('Далее','chevron-right',()=>step(1))),grid,items);
    let signature='';
    function paint(){
      month.textContent=when(view,{month:'long',year:'numeric'}).replace(' г.','');
      const year=view.getFullYear(),m=view.getMonth();
      grid.replaceChildren(...['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(d=>node('small','',d)));
      const days=new Date(year,m+1,0).getDate(),skip=(new Date(year,m,1).getDay()+6)%7;
      for(let i=0;i<skip;i++)grid.append(node('b'));
      for(let i=1;i<=days;i++){
        const key=dateKey(new Date(year,m,i)),b=action(i,null,()=>{date=key;paint()});
        if(key===date)b.classList.add('chosen');
        if(key===dateKey(new Date()))b.classList.add('today');
        if(events.some(e=>dateKey(new Date(e.due))===key))b.classList.add('alertDay');
        grid.append(b);
      }
      const rows=events.filter(e=>dateKey(new Date(e.due))===date);
      items.replaceChildren(...rows.map(e=>node('p','eventRow',when(e.due)+' · '+e.text)));
      if(!rows.length)items.append(empty('Нет напоминаний на этот день'));
      items.append(button('Открыть ежедневник',null,'open','planner'));
    }
    update=data=>{
      const key=dateKey(new Date())+JSON.stringify(data.events);
      if(signature!==key){events=data.events||[];signature=key;paint()}
    };
  }else if(id==='weather'){
    const top=el('tileFlex',h,label);
    const place=node('strong','city');
    const info=node('p','soft');
    const next=el('tileFlex outlook');
    const source=el('tileFlex',node('small','minor','Open-Meteo'),el('spacer'),button('Обновить','refresh-cw','refresh','weather'));
    content.append(place,top,info,next,source);
    if(!widget){
      const f=node('input','miniField');f.placeholder='Название города';f.maxLength=80;
      f.value=options.settings.city||'';
      const go=()=>run('city',f.value);
      f.onkeydown=e=>{if(e.key==='Enter')go()};
      content.append(el('tileFlex',f,action('Сохранить','check',go),action('Забыть город','x',()=>run('city',''))),
        node('span','minor','Город отправляется в Open-Meteo после сохранения.'));
    }
    update=({weather:w,city,weatherError})=>{
      place.textContent=w?w.name+(w.region&&w.name!==w.region?' · '+w.region:''):city||'Выбери город в разделе «Сегодня»';
      h.textContent=w?fmt(w.temp):'';
      label.textContent=w?w.weather:'';
      info.textContent=w?'Ощущается как '+fmt(w.feel)+' · '+w.wind+' м/с  ·  '+when(w.at):city?weatherError||'Получаю прогноз…':'';
      next.replaceChildren(...(w?.days||[]).map(d=>node('small','',when(new Date(d.day+'T12:00:00'),{weekday:'short'})+' '+fmt(d.max)+' / '+fmt(d.min))));
    };
  }else if(id==='rates'){
    const rows=el('tileRates');
    const source=el('tileFlex',label,el('spacer'),button('Обновить','refresh-cw','refresh','rates'));
    content.append(rows,source);
    if(!widget)content.append(action(options.settings.rates?'Выключить загрузку':'Загрузить с сайта ЦБ РФ',null,()=>run('rates',!options.settings.rates)));
    update=({rates:r,ratesEnabled,ratesError})=>{
      label.textContent='ЦБ РФ'+(r?'  ·  '+r.date:'');
      rows.replaceChildren();
      if(!ratesEnabled||!r)return rows.append(empty(!ratesEnabled?'Включается в разделе «Сегодня»':ratesError||'Получаю данные…'));
      for(const id of ['USD','EUR','CNY','JPY']){
        if(!r.rates[id])continue;
        rows.append(el('tileFlex',node('span','minor',id),el('spacer'),node('strong','',r.rates[id].toFixed(3)+' ₽')));
      }
    };
  }else if(island){
    const light=el('orbLamp');
    const info=node('div','islandText');
    const state=action('Перейти в чат',null,()=>run('open','chat'),'toChat');
    state.replaceChildren(light,info);
    const play=button('Воспроизведение','play','media','play');
    const mute=button('Остановить','square','stop');
    const dock=el('tileFlex capsule',state,play,mute,button('Говорить','mic','mic'));
    if(widget)dock.append(mark,x);
    else dock.append(mark);
    content.append(dock);
    let was=null;
    update=({status,media,timer,events,name})=>{
      const active=!!status?.busy;
      const title=active?status.title:timer?.left?'Фокус · '+pretty(timer.left):media?.playing?media.title:
        events?.[0]?when(events[0].due)+' · '+events[0].text:name+' рядом · '+when(Date.now());
      info.textContent=title;state.title=title;
      mute.hidden=!active;light.classList.toggle('working',active);
      if(was!==!!media?.playing){was=!!media?.playing;play.replaceChildren(icon(was?'pause':'play'));icons()}
    };
  }else{
    content.append(node('p','customNote',details?.text||''));
    update=()=>{};
  }
  if(widget&&!island){
    const resize=el('handle');
    resize.onpointerdown=e=>{resize.setPointerCapture(e.pointerId);api.live('widget-resize','start')};
    resize.onpointermove=e=>{if(resize.hasPointerCapture(e.pointerId))api.live('widget-resize','move')};
    resize.onlostpointercapture=()=>api.live('widget-resize','end');root.append(resize);
  }
  return {root,update(data){if(widget)mark.classList.toggle('enabled',!!data.widget?.top);update(data)}};
}
let mounted=[];
export function pulse(data){for(const tile of mounted)if(tile.root.isConnected)tile.update(data)}
export function board(box,{state,toast,modal,range}){
  mounted=[];
  const headline=el('tileIntro',node('h2','',when(Date.now(),{weekday:'long',day:'numeric',month:'long'})),
    node('p','intro','Значок монитора выносит виджет на рабочий стол. Булавка закрепляет его поверх окон.'));
  const grid=el('dashboard');
  const addOne=(id,details)=>{
    const t=createTile(id,{details,on:state.widgets?.[id]?.enabled,settings:state.settings,error:toast,
      remove:key=>modal('Убрать карточку?',node('p','soft','Текст этой карточки будет удалён.'),()=>api.run('board',{op:'removeTile',id:key}))});
    mounted.push(t);grid.append(t.root);
  };
  for(const id of Object.keys(cfg))addOne(id);
  for(const details of state.tiles||[])addOne(details.id,details);
  const name=node('input','miniField');name.placeholder='Название';name.maxLength=35;
  const field=node('textarea','field');field.placeholder='Текст своей карточки';field.rows=3;field.maxLength=900;
  const extra=el('newTile',node('h3','','Своя карточка'),name,field,action('Создать карточку',null,async()=>{
    try{await api.run('board',{op:'tile',value:name.value,detail:field.value})}catch(e){toast(e.message)}
  },'accent'));
  const alpha=node('input');alpha.type='range';alpha.min=.52;alpha.max=1;alpha.step=.01;
  alpha.value=state.settings.glass||.97;alpha.setAttribute('aria-label','Непрозрачность виджетов');
  alpha.onchange=()=>api.run('board',{op:'glass',value:+alpha.value});
  box.append(headline,grid,extra,el('tileFlex alphaPref',node('span','minor','Непрозрачность на рабочем столе'),alpha));
  void api.run('board',{op:'get'}).then(pulse);
}
export function attachWidget(id,data){
  const t=createTile(id,{widget:true,details:data.tile});
  document.body.append(t.root);
  mounted=[t];pulse(data);icons();
}

