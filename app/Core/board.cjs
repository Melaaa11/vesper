'use strict';
const fs=require('node:fs');
const os=require('node:os');
const {randomUUID}=require('node:crypto');
const path=require('node:path');
const {execFile}=require('node:child_process');
const {promisify}=require('node:util');
const exec=promisify(execFile);
const bounded=(x,a,b)=>Math.max(a,Math.min(b,x));
const clean=(value,n=300)=>String(value??'').trim().slice(0,n);
const meta={
  island:['Островок',460,65],clock:['Время',278,171],sys:['Компьютер',334,249],
  timer:['Фокус',306,218],music:['Музыка',340,215],tasks:['Задачи',323,282],
  notes:['Заметки',322,278],calendar:['Календарь',331,382],weather:['Погода',332,223],
  rates:['Курсы',324,232]
};
function times(){
  return os.cpus().reduce((s,c)=>{
    s.used+=c.times.user+c.times.sys+c.times.nice+c.times.irq;
    s.idle+=c.times.idle;
    return s;
  },{used:0,idle:0});
}
class Monitor {
  constructor(){
    this.previous=times();
    this.bin=path.join(process.env.SystemRoot||'C:\\Windows','System32','nvidia-smi.exe');
    this.nv=fs.existsSync(this.bin);
    this.history=[];
    this.busy=false;this.gpu=null;this.last=0;this.nextGPU=0;
  }
  async sample(now=Date.now()){
    if(this.last&&now-this.last<960||this.busy)return this.reading;
    this.busy=true;
    try{
      const current=times();
      const elapsed=current.used+current.idle-this.previous.used-this.previous.idle;
      const cpu=elapsed>0?Math.round(bounded((current.used-this.previous.used)*100/elapsed,0,100)):null;
      this.previous=current;
      if(this.nv&&now>=this.nextGPU){
        this.nextGPU=now+3500;
        try{
          const answer=await exec(this.bin,['--query-gpu=utilization.gpu,memory.used,memory.total,temperature.gpu','--format=csv,noheader,nounits'],{windowsHide:true,timeout:2300});
          const [load,used,total,temp]=answer.stdout.trim().split('\n')[0].split(',').map(Number);
          this.gpu=Number.isFinite(load)?{load,used,total,temp}:null;
        }catch{this.gpu=null;this.nextGPU=now+60000}
      }
      const total=os.totalmem(),used=total-os.freemem();
      const ram=Math.round(used/total*100);
      this.history.push([cpu||0,ram,this.gpu?.load||0]);
      this.history=this.history.slice(-46);
      this.last=now;
      return this.reading={cpu,ram,total:Math.round(total/2**30),used:+(used/2**30).toFixed(1),gpu:this.gpu,history:this.history};
    }finally{this.busy=false}
  }
}
async function request(url,content=false){
  const res=await fetch(url,{headers:{'User-Agent':'Vesper-Desktop/4.0'},signal:AbortSignal.timeout(10500)});
  if(!res.ok)throw Error('Сервис вернул '+res.status);
  return content?new TextDecoder('windows-1251').decode(await res.arrayBuffer()):res.json();
}
function weatherLabel(code){
  if(code===0)return 'Ясно';
  if(code<=2)return 'Переменная облачность';
  if(code===3)return 'Пасмурно';
  if(code<50)return 'Туман';
  if(code<60)return 'Морось';
  if(code<70||code>=80&&code<=82)return 'Дождь';
  return code>=95?'Гроза':'Снег';
}
async function forecast(query,get=request){
  const args=new URLSearchParams({name:query,count:'1',language:'ru',format:'json'});
  const data=await get('https://geocoding-api.open-meteo.com/v1/search?'+args);
  const city=data.results?.[0];
  if(!city)throw Error('Проверь название города.');
  const result=await get('https://api.open-meteo.com/v1/forecast?'+new URLSearchParams({
    latitude:city.latitude,longitude:city.longitude,timezone:'auto',forecast_days:'3',
    current:'temperature_2m,apparent_temperature,weather_code,wind_speed_10m',
    daily:'temperature_2m_max,temperature_2m_min,weather_code',wind_speed_unit:'ms'
  }));
  const c=result.current;
  if(!c||!Number.isFinite(c.temperature_2m))throw Error('Для этого города сейчас нет данных.');
  return {name:city.name,region:city.admin1||city.country,temp:Math.round(c.temperature_2m),
    feel:Math.round(c.apparent_temperature),weather:weatherLabel(c.weather_code),wind:c.wind_speed_10m,at:Date.now(),
    days:result.daily.time.map((day,i)=>({day,max:Math.round(result.daily.temperature_2m_max[i]),
    min:Math.round(result.daily.temperature_2m_min[i]),label:weatherLabel(result.daily.weather_code[i])}))};
}
async function currencies(get=request){
  const xml=await get('https://www.cbr.ru/scripts/XML_daily.asp',true);
  const rates={};
  const date=xml.match(/<ValCurs[^>]*Date="([^"]+)"/i)?.[1];
  for(const [,body] of xml.matchAll(/<Valute\b[^>]*>([\s\S]+?)<\/Valute>/gi)){
    const read=tag=>body.match(new RegExp('<'+tag+'>([^<]+)<','i'))?.[1];
    const code=read('CharCode');
    if(!['USD','EUR','CNY','JPY','GBP','KZT','TRY','AED','BYN'].includes(code))continue;
    const value=Number(read('Value')?.replace(',','.'))/Number(read('Nominal'));
    if(Number.isFinite(value)&&value>0)rates[code]=value;
  }
  if(!date||!rates.USD)throw Error('Не удалось получить таблицу ЦБ.');
  return {date,rates,at:Date.now()};
}
function timerState(timer,now=Date.now()){
  const left=timer.until?Math.max(0,timer.until-now):timer.left||0;
  return {running:!!timer.until,left,total:timer.total||0,session:timer.session||'work',count:timer.count||0};
}
function timerCommand(t,cmd,n,now=Date.now()){
  if(cmd==='pause'){t.left=timerState(t,now).left;t.until=null;return}
  if(cmd==='resume'&&t.left&&!t.until){t.until=now+t.left;return}
  if(cmd==='reset'){t.until=null;t.left=t.total=0;return}
  if(!['work','rest'].includes(cmd))return;
  const seconds=Number(n);
  if(!Number.isFinite(seconds)||seconds<1||seconds>24*3600)throw Error('Выбери длительность до суток.');
  t.session=cmd;t.total=t.left=seconds*1000;t.until=now+t.total;
}
function fit(spec,area,index=0,island=false){
  const width=bounded(Math.round(spec.width),island?328:227,Math.min(850,area.width));
  const height=island?65:bounded(Math.round(spec.height),142,Math.min(area.height,890));
  const x=Number.isFinite(spec.x)?Math.round(spec.x):area.x+(island?Math.round((area.width-width)/2):18+index%4*36);
  const y=Number.isFinite(spec.y)?Math.round(spec.y):area.y+(island?8:85+index%5*61);
  return {x:bounded(x,area.x,area.x+area.width-width),y:bounded(y,area.y,area.y+area.height-height),width,height};
}
class Board{
  constructor(options){
    Object.assign(this,options);
    this.monitor=new Monitor();
    this.windows=new Map();this.geomTimers=new Map();
    this.state.widgets??={};
    this.state.todos??=[];
    this.state.focus??={count:0};
    this.state.tiles??=[];
    this.info=null;this.weather=null;this.rates=null;this.busy={};this.error={};
  }
  kind(id){return meta[id]||this.state.tiles.find(t=>t.id===id)&&[this.state.tiles.find(t=>t.id===id).name,312,226]}
  async show(id){
    const type=this.kind(id);
    if(!type||this.windows.has(id))return;
    const [label,width,height]=type;
    const saved=this.state.widgets[id]||{top:true};
    const display=Number.isFinite(saved.x)?this.screen.getDisplayNearestPoint({x:saved.x,y:saved.y}):this.screen.getPrimaryDisplay();
    const island=id==='island';
    const bounds=fit({width,height,...saved},display.workArea,this.windows.size,island);
    const w=this.buildWindow({...bounds,transparent:true,resizable:!island,skipTaskbar:true,minWidth:island?328:228,
      minHeight:island?65:142,maxWidth:850,maxHeight:island?65:890,hasShadow:false,title:'Vesper · '+label});
    this.state.widgets[id]={...saved,enabled:true,...bounds};
    this.windows.set(id,w);
    if(this.testing){w.setOpacity(0);w.setFocusable(false);w.setIgnoreMouseEvents(true)}
    const applyPin=()=>{
      if(w.isDestroyed())return;
      const top=this.state.widgets[id]?.top!==false;
      if(w.isAlwaysOnTop()!==top)w.setAlwaysOnTop(top,'floating');
    };
    w.on('show',applyPin);
    applyPin();
    w.setOpacity(this.testing?0:this.state.settings.glass||.97);
    w.on('closed',()=>{
      this.windows.delete(id);
      if(!this.closing&&this.state.widgets[id]){this.state.widgets[id].enabled=false;this.update()}
    });
    const onBounds=()=>{
      clearTimeout(this.geomTimers.get(id));
      this.geomTimers.set(id,setTimeout(()=>{
        if(w.isDestroyed()||!this.state.widgets[id])return;
        Object.assign(this.state.widgets[id],w.getBounds());this.save();
      },400));
    };
    w.on('moved',onBounds);w.on('resized',onBounds);
    await w.loadFile(path.join(__dirname,'..','Renderer','widget.html'),{query:{id}});
    applyPin();
    if(!this.testing&&!this.capturing&&!w.isDestroyed())w.showInactive();
    this.publish();
  }
  restore(){for(const [id,p] of Object.entries(this.state.widgets))if(p.enabled&&this.kind(id))void this.show(id).catch(()=>{})}
  owner(sender){for(const [id,w] of this.windows)if(!w.isDestroyed()&&sender===w.webContents)return id}
  capture(hide){
    this.capturing=hide;
    for(const w of this.windows.values())if(!w.isDestroyed()&&!this.testing)hide?w.hide():w.showInactive();
  }
  resize(sender,data){
    const id=this.owner(sender),w=this.windows.get(id);
    if(!w||id==='island')return;
    const bounds=w.getBounds();
    if(data==='start')this.resizeFrom={id,bounds,pt:this.screen.getCursorScreenPoint()};
    else if(data==='end')this.resizeFrom=null;
    else if(this.resizeFrom?.id===id){
      const base=this.resizeFrom,pos=this.screen.getCursorScreenPoint(),area=this.screen.getDisplayMatching(bounds).workArea;
      const shape=fit({...bounds,width:base.bounds.width+pos.x-base.pt.x,height:base.bounds.height+pos.y-base.pt.y},area);
      w.setBounds(shape,false);
    }
  }
  async refresh(key,force=false){
    if(this.busy[key])return;
    const city=this.state.settings.city;
    if(key==='weather'&&!city||key==='rates'&&!this.state.settings.rates)return;
    const refresh=key==='weather'?900000:14400000;
    if(!force&&this[key]?.at>Date.now()-refresh||(!force&&this.error[key]?.at>Date.now()-180000))return;
    this.busy[key]=true;
    try{
      const value=await (key==='weather'?forecast(city):currencies());
      if((key==='weather'&&city===this.state.settings.city)||(key==='rates'&&this.state.settings.rates))this[key]=value;
      delete this.error[key];
    }catch(e){this.error[key]={at:Date.now(),text:e.message}}finally{this.busy[key]=false;this.publish()}
  }
  page(id=''){
    const s=this.state;const {settings}=s;
    const has=key=>!id||id===key;
    const snapshot={status:this.status(),theme:settings.theme,glass:settings.glass,widget:s.widgets[id],
      isPlaying:!!this.desktop.media?.playing,
      timer:timerState(s.focus),name:settings.name};
    if(has('sys'))snapshot.monitor=this.monitor.reading;
    if(has('weather'))Object.assign(snapshot,{city:settings.city,weather:this.weather,weatherError:this.error.weather?.text});
    if(has('rates'))Object.assign(snapshot,{ratesEnabled:settings.rates,rates:this.rates,ratesError:this.error.rates?.text});
    if(has('tasks'))snapshot.todos=s.todos.slice(0,100);
    if(has('notes'))snapshot.notes=s.notes.slice(0,50);
    if(has('calendar')||has('island'))snapshot.events=s.events.filter(e=>!e.done).sort((a,b)=>a.due-b.due).slice(0,has('island')&&id?1:128);
    if(has('music')||has('island'))Object.assign(snapshot,{media:this.desktop.media,rhythm:this.desktop.rhythm});
    if(id.startsWith('tile-'))snapshot.tile=s.tiles.find(t=>t.id===id);
    return snapshot;
  }
  publish(){
    if(this.closing)return;
    for(const [id,w] of this.windows)if(!w.isDestroyed())this.notify(w,'board',this.page(id));
    if(this.active)this.notify(this.main,'board',this.page());
  }
  tick(){
    const t=this.state.focus;
    if(t.until&&t.until<=Date.now()){
      t.until=null;t.left=0;
      if(t.session==='work')t.count=(t.count||0)+1;
      this.alert(t.session==='rest'?'Перерыв закончился. Возвращаемся к делу?':'Время отдохнуть. Предлагаю размять плечи.');
      this.update();
    }
    const wants=id=>this.windows.has(id)||this.active&&(this.testing||this.main.isVisible()&&!this.main.isMinimized());
    if(wants('sys'))void this.monitor.sample();
    if(!this.testing&&(wants('music')||wants('island')))void this.desktop.nowPlaying();
    if(wants('weather'))void this.refresh('weather');
    if(wants('rates'))void this.refresh('rates');
    this.publish();
  }
  async command({op,id,value,detail}={},from=''){
    const s=this.state;
    if(from){
      if(!['get','pin','close','open','timer','media','todo','check','addNote','mic','stop','refresh'].includes(op))return;
      id=from;
    }
    if(op==='get'){
      if(!from){this.active=true;this.tick()}
      return this.page(from);
    }
    if(op==='leave'){this.active=false;return}
    if(op==='open'){this.go(['chat','planner','look','board'].includes(value)?value:'board');return}
    if(op==='mic')return this.voice.toggle();
    if(op==='stop')return this.stop();
    if(op==='media'){
      if(['play','prev','next','up','down','mute'].includes(value))this.voice.post({op:'media',key:value});
      return;
    }
    if(op==='widget'&&typeof id==='string'&&this.kind(id)){
      if(!this.windows.has(id))await this.show(id);
      else this.windows.get(id).close();
    }else if(op==='close'){this.windows.get(id)?.close();return}
    else if(op==='pin'&&this.windows.has(id)){
      const pref=s.widgets[id];pref.top=!pref.top;
      this.windows.get(id).setAlwaysOnTop(pref.top,'floating');
    }else if(op==='tile'){
      const name=clean(value,35),text=clean(detail,900);
      if(!name||!text)throw Error('Заполни название и текст.');
      if(s.tiles.length>=10)throw Error('Можно создать до десяти собственных карточек.');
      s.tiles.push({id:'tile-'+randomUUID(),name,text});
    }else if(op==='removeTile'&&s.tiles.some(t=>t.id===id)){
      this.windows.get(id)?.close();s.tiles=s.tiles.filter(t=>t.id!==id);delete s.widgets[id];
    }else if(op==='todo'||op==='addNote'){
      if(!clean(value))return;
      s[op==='todo'?'todos':'notes'].unshift({id:randomUUID(),text:clean(value,450),done:false,created:Date.now()});
    }else if(op==='check'){
      const item=s.todos.find(v=>v.id===value);
      if(item)item.done=!item.done;
    }else if(op==='discard'){s.todos=s.todos.filter(v=>v.id!==value)}
    else if(op==='timer')timerCommand(s.focus,value,detail);
    else if(op==='city'){
      s.settings.city=clean(value,80);this.weather=null;delete this.error.weather;void this.refresh('weather',true);
    }else if(op==='refresh'&&['weather','rates'].includes(value)){void this.refresh(value,true);return}
    else if(op==='rates'){
      s.settings.rates=!!value;this.rates=null;delete this.error.rates;
      if(value)void this.refresh('rates',true);
    }else if(op==='glass'&&Number.isFinite(value)){
      s.settings.glass=bounded(value,.52,1);
      if(!this.testing)for(const w of this.windows.values())w.setOpacity(s.settings.glass);
    }else return;
    this.update();this.publish();
  }
  close(){
    this.closing=true;
    for(const t of this.geomTimers.values())clearTimeout(t);
    for(const w of this.windows.values())if(!w.isDestroyed())w.destroy();
  }
}
module.exports={Board,Monitor,fit,weatherLabel,meta,forecast,currencies,timerState,timerCommand};

