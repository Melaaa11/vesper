'use strict';
const {options,slot,followSlot}=require('./seating.cjs');
const {MusicGate}=require('./music-gate.cjs');
const {Conductor}=require('./music.cjs');
const {spawn}=require('node:child_process');
const path=require('node:path');
const readline=require('node:readline');
const limit=(n,min,max)=>Math.max(min,Math.min(max,n));

// Local bridge for geometry, numeric output features and an optional playback
// session. Never reads window text, microphone samples or screen contents.
class Orbit {
  constructor(file=path.join(__dirname,'..','Orbit','VesperMotion.exe'),excludePid=process.pid){
    this.file=file;this.excludePid=excludePid;this.queue=[];this.proc=null;
  }
  request(command){
    if(!this.proc){
      const proc=spawn(this.file,[String(this.excludePid)],{windowsHide:true,stdio:['pipe','pipe','ignore']});
      this.proc=proc;
      const lines=readline.createInterface({input:proc.stdout});
      const lost=()=>{
        if(this.proc!==proc)return;
        this.proc=null;
        for(const item of this.queue.splice(0))item.done(null);
      };
      proc.on('error',lost);proc.stdin.on('error',lost);proc.on('close',lost);
      lines.on('line',line=>{
        if(this.proc!==proc)return;
        const item=this.queue.shift();
        try{item?.done(JSON.parse(line))}catch{item?.done(null)}
      });
    }
    clearTimeout(this.idle);
    this.idle=setTimeout(()=>this.close(),10000);
    this.idle.unref?.();
    return new Promise(resolve=>{
      const timer=setTimeout(()=>this.close(),3700);
      this.queue.push({done:v=>{clearTimeout(timer);resolve(v)}});
      this.proc.stdin.write(command+'\n');
    });
  }
  close(){
    clearTimeout(this.idle);
    const child=this.proc;
    this.proc=null;
    for(const item of this.queue.splice(0))item.done(null);
    if(child&&!child.stdin.destroyed)child.stdin.end();
  }
}

function walkPlan(home,area){
  const left=home.x-area.x;
  const right=area.x+area.width-home.x-home.width;
  const direction=left>right?-1:1;
  return {x:home.x,y:home.y,direction,distance:limit(Math.max(left,right)-6,0,Math.round(home.height*1.02))};
}
function anchorAt(edge,home,area,line=.61,offset=null){
  const centre=limit(offset===null?home.x+home.width*.5:edge.x+offset,edge.x+34,edge.right-34);
  const x=limit(centre-home.width/2,area.x,area.x+area.width-home.width);
  const y=edge.y-home.height*line;
  if(y<area.y-3||y+home.height>area.y+area.height+3||centre<area.x||centre>area.x+area.width)return null;
  return {x:Math.round(x),y:Math.round(y),offset:centre-edge.x};
}
function chooseEdge(list,home,area,line=.61,near=true){
  const midX=home.x+home.width*.5,midY=home.y+home.height*line;
  const options=[];
  for(const window of list){
    if(window.right-window.x<192||window.bottom-window.y<88)continue;
    const dx=Math.abs(midX-limit(midX,window.x,window.right));
    const dy=Math.abs(window.y-midY);
    if(near&&(dy>Math.max(32,home.height*.103)||dx>16))continue;
    const xy=anchorAt(window,home,area,line);
    if(!xy)continue;
    const score=Math.hypot(dx,dy)-(window.active?(near?12:240):0);
    options.push({id:window.id,...xy,score});
  }
  return options.sort((a,b)=>a.score-b.score)[0];
}

class Pulse {
  constructor(){
    this.sustain=0;this.quiet=0;this.active=false;
    this.lastBeat=-1000;this.tempo=106;this.mean=0;this.previous=0;
    this.periods=[];this.last=null;
  }
  push(value,time){
    const dt=this.last===null?50:limit(time-this.last,1,200);
    this.last=time;
    const amplitude=Math.sqrt(limit(value,0,1));
    this.mean+=(amplitude-this.mean)*(1-Math.exp(-dt/640));
    let beat=0;
    if(amplitude>.041){
      this.quiet=0;
      this.sustain=Math.min(2500,this.sustain+dt);
    }else{
      this.quiet+=dt;
      this.sustain=Math.max(0,this.sustain-dt*.42);
    }
    if(this.sustain>1320)this.active=true;
    if(this.quiet>1490||this.sustain<65)this.active=false;
    const period=time-this.lastBeat;
    if(amplitude>.072&&amplitude>1.16*this.mean&&amplitude-this.previous>.038&&period>253){
      beat=limit(.49+(amplitude-this.mean)*2,0,1);
      if(period>303&&period<970){
        this.periods.push(period);
        if(this.periods.length>8)this.periods.shift();
        const sorted=this.periods.slice().sort((a,b)=>a-b);
        const median=sorted[Math.floor(sorted.length/2)];
        this.tempo=limit(60000/median,74,168);
      }
      this.lastBeat=time;
    }
    this.previous=amplitude;
    return {active:this.active,beat,tempo:Math.round(this.tempo)};
  }
}

class WorkRhythm{
  constructor(){this.value='none';this.history=[];this.stay=0;this.last=null;this.lastStamp=0}
  sample(data,cursor,now){
    if(!data||data.self||!Number.isFinite(data.age)){
      this.history=[];this.last=null;this.stay=0;
      return this.value='none';
    }
    const moved=!this.last||Math.hypot(cursor.x-this.last.x,cursor.y-this.last.y)>4;
    this.last=cursor;
    if(data.age>112000){this.history=[];return this.value='away'}
    if(this.value==='away'&&data.age<1700){
      this.stay=now+2810;
      return this.value='back';
    }
    if(this.value==='back'&&this.stay>now)return this.value;
    const stamp=now-data.age;
    this.history=this.history.filter(x=>now-x<2160);
    if(moved)this.history=[];
    else if(stamp>this.lastStamp+70&&data.age<305)this.history.push(stamp);
    this.lastStamp=stamp;
    if(this.history.length>=4)this.stay=now+1750;
    return this.value=this.stay>now&&!moved?'working':'none';
  }
}

class Desktop {
  constructor({pet,screen,settings,emit,muted,bridge=new Orbit()}){
    this.pet=pet;this.screen=screen;this.settings=settings;this.emit=emit;this.muted=muted;
    this.work=new WorkRhythm();
    this.bridge=bridge;this.anchor=null;this.patrol=null;this.lock=0;this.busy=false;
    this.line=.61;this.generation=0;this.lastFollow=0;this.active=false;
  }
  area(home){
    return this.screen.getDisplayNearestPoint({x:Math.round(home.x+home.width*.5),y:Math.round(home.y+home.height*.5)}).workArea;
  }
  toDip(w){
    const p=this.screen.screenToDipPoint({x:w.x,y:w.y});
    const q=this.screen.screenToDipPoint({x:w.right,y:w.bottom});
    return {...w,x:p.x,y:p.y,right:q.x,bottom:q.y};
  }
  move(x,y){
    if(this.pet.isDestroyed())return;
    const b=this.pet.getBounds();
    x=Math.round(x);y=Math.round(y);
    if(b.x!==x||b.y!==y)this.pet.setPosition(x,y,false);
  }
  resize(box){
    if(this.pet.isDestroyed())return;
    const b=this.pet.getBounds();
    const x=Math.round(box.x),y=Math.round(box.y),width=Math.round(box.width),height=Math.round(box.height);
    if(b.width!==width||b.height!==height)this.pet.setBounds({x,y,width,height},false);
    else this.move(x,y);
  }
  clearSlide(){
    if(this.sliding)clearInterval(this.sliding);
    this.sliding=null;this.destination=null;
  }
  slide(to,ms=0){
    this.clearSlide();
    if(!ms||this.pet.isDestroyed()||!this.settings.seatEase){this.resize(to);return}
    const from=this.pet.getBounds(),began=performance.now();
    const delta=Math.hypot(to.x-from.x,to.y-from.y)+Math.abs(to.height-from.height);
    if(delta<7){this.resize(to);return}
    this.destination=to;
    this.sliding=setInterval(()=>{
      if(this.pet.isDestroyed()){this.clearSlide();return}
      const u=limit((performance.now()-began)/ms,0,1);
      const ease=u*u*u*(10-15*u+6*u*u),b={};
      const current=this.destination;
      for(const k of ['x','y','width','height'])b[k]=from[k]+(current[k]-from[k])*ease;
      if(u===1)this.clearSlide();
      this.resize(b);
    },16);
    this.sliding.unref?.();
  }
  cancel(restore=true,ease=false){
    this.generation++;
    const previous=this.anchor;
    this.anchor=null;
    this.clearSlide();
    if(previous){
      if(restore)this.slide(previous.origin,ease?465:0);
      this.emit('edge',false);
    }
    if(this.patrol&&restore)this.move(this.patrol.x,this.patrol.y);
    this.patrol=null;
    if(previous?.adjusted){
      return this.bridge.request('restore').then(value=>{
        if(!this.closed&&(!value||value==='failed'||value==='busy'))this.emit('toast','Windows не смогла вернуть прежний размер окна.');
        return value;
      });
    }
  }
  async dock(near=false,{automatic=false}={}){
    if(!this.settings.windowSeat||this.pet.isDestroyed()||!this.pet.isVisible()||this.closed)return false;
    if(automatic&&(this.anchor||this.patrol||this.sliding||!this.settings.autoSeat||this.rhythm?.active||this.muted?.()))return false;
    const reset=this.cancel(true);
    const nonce=++this.generation;
    if(reset)await reset;
    const stale=()=>this.generation!==nonce||this.pet.isDestroyed()||!this.pet.isVisible()||this.closed;
    if(stale())return false;
    const result=await this.bridge.request('bounds');
    if(stale()||!Array.isArray(result))return false;
    const home=this.pet.getBounds(),area=this.area(home);
    const windows=result.map(w=>this.toDip(w));
    const places=options(windows,home,area,this.line,near);
    let pick=places.free[0],adjusted=false;
    if(!pick&&!automatic&&this.settings.adaptWindows&&places.fit.length){
      const choice=places.fit[0];
      const px=y=>this.screen.dipToScreenPoint({x:Math.round(choice.x+choice.width/2),y:Math.round(y)}).y;
      const frame=await this.bridge.request(['fit',choice.id,px(choice.top),px(choice.bottom)].join(' '));
      if(frame?.id===choice.id){
        adjusted=true;
        const placed=this.toDip(frame);
        pick=slot(placed,home,area,this.line,choice.side,windows.slice(0,windows.indexOf(choice.edge)),choice);
      }
    }
    if(!pick||stale()||automatic&&this.rhythm?.active){
      if(adjusted&&!this.closed)await this.bridge.request('restore');
      return false;
    }
    this.anchor={...pick,origin:home,adjusted,automatic,until:automatic?Date.now()+29700:0};
    this.slide(pick,near?315:608);
    this.emit('edge',true);
    if(adjusted)this.emit('bubble','Подогнала окно. Когда встану, верну его на место.');
    return true;
  }
  async follow(){
    if(!this.anchor||this.busy)return;
    const anchor=this.anchor;
    if(anchor.automatic&&(Date.now()>anchor.until||this.rhythm?.active||this.muted?.())){this.cancel(true,true);return}
    this.busy=true;
    try{
      const data=await this.bridge.request('follow '+anchor.id);
      if(this.anchor!==anchor||this.pet.isDestroyed())return;
      if(!data){this.cancel(true,true);return}
      const edge=this.toDip(data);
      const rail=anchor.side==='top'?edge.y:edge.bottom;
      const area=this.screen.getDisplayNearestPoint({x:Math.round(edge.x+anchor.offset),y:rail}).workArea;
      const xy=followSlot(edge,anchor,area,this.line);
      if(!xy){this.cancel(true,true);return}
      const corner=anchor.side!==xy.side;
      const moved=anchor.x!==xy.x||anchor.y!==xy.y||anchor.height!==xy.height;
      if(!moved)return;
      this.movingUntil=Date.now()+420;
      Object.assign(anchor,{x:xy.x,y:xy.y,height:xy.height,width:xy.width,side:xy.side,rail:xy.rail});
      if(this.sliding)this.destination=xy;
      else if(corner)this.slide(xy,520);
      else this.resize(xy);
    }finally{this.busy=false}
  }
  position(info,drag){
    if(!info||!Number.isFinite(info.travel)||!Number.isFinite(info.line))return;
    this.line=limit(info.line,.54,.67);
    if(drag||this.pet.isDestroyed())return;
    if(this.anchor||this.sliding)return;
    if(info.walk&&this.settings.roam&&this.pet.isVisible()){
      if(!this.patrol){
        const bounds=this.pet.getBounds();
        this.patrol=walkPlan(bounds,this.area(bounds));
        this.emit('direction',this.patrol.direction);
      }
      const route=this.patrol;
      this.move(route.x+route.direction*route.distance*limit(info.travel,0,1),route.y);
    }else if(this.patrol)this.cancel(true);
  }
  async matchWork(){
    if(this.activityPending)return;
    this.activityPending=true;
    try{
      const data=await this.bridge.request('activity');
      if(!this.settings.matchWork||this.pet.isDestroyed())return;
      const prev=this.work.value;
      const mode=this.work.sample(data,this.screen.getCursorScreenPoint(),Date.now());
      if(prev!==mode)this.emit('work',mode);
    }finally{this.activityPending=false}
  }
  tick(){
    if(this.settings.matchWork&&this.settings.animation!=='manual'&&!this.anchor){
      if(!this.lastCheck||Date.now()-this.lastCheck>288){this.lastCheck=Date.now();void this.matchWork()}
    }else if(this.work.value!=='none'){
      this.work=new WorkRhythm();this.emit('work','none');
    }
    if(this.anchor&&Date.now()-this.lastFollow>(Date.now()<this.movingUntil?12:43)&&!this.pet.isDestroyed()&&this.pet.isVisible()){
      this.lastFollow=Date.now();
      void this.follow();
    }
  }
  async nowPlaying(){
    if(!this.mediaPending&&(!this.checked||Date.now()-this.checked>970)){
      this.checked=Date.now();
      this.mediaPending=this.bridge.request('media').then(data=>{
        this.media=data||null;
      }).finally(()=>{this.mediaPending=null});
    }
    await this.mediaPending;
    return this.media||null;
  }
  music(on){
    clearInterval(this.levelTimer);
    const was=this.active;
    this.active=!!on;
    const monitor=new MusicGate();
    const tracker=this.conductor=new Conductor();
    this.pulse=new Pulse();
    if(!on){
      if(was)void this.bridge.request('mute');
      this.media=null;
      this.rhythm={active:false,tempo:106,beat:0};
      this.emit('rhythm',this.rhythm);
      return;
    }
    if(!this.settings.spectrum)void this.bridge.request('basic');
    let measuring=false,failures=0,prev=null,progress=0,notice=false;
    this.levelTimer=setInterval(async()=>{
      if(measuring||!this.active)return;
      measuring=true;
      try{
        const detailed=this.settings.spectrum!==false;
        const muted=this.muted();
        if(!muted)void this.nowPlaying();
        const sample=muted?0:await this.bridge.request(detailed?'spectrum':'levels');
        if(!this.active||tracker!==this.conductor)return;
        const level=sample?.peak??sample;
        const value=Number.isFinite(level)&&level>0?level:0;
        failures=level===null||level<0?failures+1:0;
        if(failures===3)this.emit('toast','Нет доступного выхода звука. Проверь устройство воспроизведения Windows.');
        if(detailed&&!muted&&!sample?.bands&&!notice){
          this.emit('toast','Пока нет анализа музыки. Танцы только по команде.');
          notice=true;
        }
        const now=Date.now();
        const pulse=this.pulse.push(value,now);
        const evidence=muted?monitor.stop('Слушаю тебя'):monitor.measure(value,sample?.bands,sample?.sources,this.media,now,this.settings);
        const info=tracker.measure(value,sample?.bands,pulse,now,this.settings,this.media,evidence);
        this.rhythm=info;
        if(!prev||prev.active!==info.active||prev.status!==info.status||(info.active&&(prev.genre!==info.genre||prev.passage!==info.passage||info.beat>0||now-progress>247))){
          progress=now;this.emit('rhythm',info);
        }
        prev=info;
      }finally{measuring=false}
    },45);
    this.levelTimer.unref?.();
  }
  close(){
    this.generation++;this.closed=true;this.active=false;this.clearSlide();this.anchor=null;
    clearInterval(this.levelTimer);this.bridge.close();
  }
}
module.exports={Orbit,Desktop,Pulse,WorkRhythm,walkPlan,anchorAt,chooseEdge};

