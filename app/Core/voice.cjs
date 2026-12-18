const {spawn}=require('node:child_process');
const readline=require('node:readline');
const path=require('node:path');
const {Synth,splitText}=require('./synth.cjs');
const {normalize,spoken}=require('./skills.cjs');

class Voice {
  constructor(settings,send,ask){
    this.settings=settings;
    this.send=send;
    this.ask=ask;
    this.id=0;
    this.micId=0;
    this.mode='off';
    this.enabled=false;
    this.synth=new Synth();
  }
  start(){
    if(this.proc)return;
    const root=path.dirname(__dirname);
    const child=spawn(path.join(root,'Bridge','VesperVoice.exe'),[],{cwd:root,windowsHide:true,stdio:['pipe','pipe','ignore']});
    this.proc=child;
    child.stdin.on('error',()=>{});
    child.once('error',()=>this.send('toast','Голосовой модуль недоступен.'));
    child.on('exit',()=>{
      if(this.proc!==child)return;
      this.proc=null;
      this.enabled=false;
      this.setMode('off');
      this.send('toast','Голосовой модуль остановлен. Нажми микрофон для повтора.');
    });
    readline.createInterface({input:child.stdout}).on('line',line=>{
      if(!line.startsWith('{'))return;
      try{this.handle(JSON.parse(line))}catch(e){this.send('toast',e.message)}
    });
  }
  warm(){this.synth.warm()}
  async produce(job){
    const {id,controller,profile}=job;
    try{
      for(let index=0;index<job.parts.length;index++){
        const buffer=await this.synth.render(profile,job.parts[index],controller.signal);
        if(this.job!==job||this.id!==id)return;
        job.ready.push({type:'audio',id,wave:buffer.toString('base64'),shaped:true,engine:'qwen',rate:job.rate});
        if(index+1===job.parts.length)job.done=true;
        this.next(job);
      }
    }catch(error){
      if(this.job!==job||controller.signal.aborted)return;
      job.done=true;
      if(job.playing||job.ready.length){
        this.send('toast','Не удалось озвучить продолжение. Ответ остался в чате.');
        this.next(job);
      }else{
        this.job=null;
        this.send('toast','Включила резервный голос на эту реплику.');
        this.post(job.backup);
      }
    }
  }
  next(job){
    if(job!==this.job||job.playing)return;
    const packet=job.ready.shift();
    if(packet){
      job.playing=true;
      this.watch(job.id);
      this.handle(packet);
    }else if(job.done){
      this.job=null;
      this.finished(job.id);
    }else this.send('synthesizing',true);
  }
  watch(id){
    clearTimeout(this.guard);
    this.guard=setTimeout(()=>{
      if(id===this.id){
        this.silence();
        this.resume();
      }
    },130000);
  }
  post(command){
    this.start();
    if(this.proc?.stdin.writable)this.proc.stdin.write(JSON.stringify(command)+'\n');
  }
  handle(msg){
    if(msg.type==='error'){
      if(msg.source==='mic'){this.enabled=false;this.stopMic()}
      else this.finished(this.id);
      this.send('toast','Голос • '+msg.error);
    }
    if(msg.type==='audio'&&msg.id===this.id){
      this.send('audio',{...msg,pitch:this.settings.pitch,volume:this.settings.volume});
    }
    if(msg.id!==this.micId)return;
    if(msg.type==='listening')this.setMode(this.requested);
    if(msg.type!=='heard'||!['once','wake'].includes(this.mode))return;
    let text=msg.text;
    const first=normalize(text).split(' ')[0];
    const name=normalize(this.settings.name);
    const aliases=name==='крул'?['крул','круль','кру','кроу','круг','кролл','крол','круэл','круэлл']:[name];
    const exact=normalize(text).startsWith(name+' ')||normalize(text)===name;
    if(exact||aliases.includes(first)){
      text=text.split(' ').slice(exact?name.split(' ').length:1).join(' ');
      if(!text){this.listen('once');this.send('bubble','Слушаю тебя…');return}
    }else if(this.mode==='wake')return;
    this.stopMic();
    this.ask(text);
  }
  setMode(mode){this.mode=mode;this.send('mic',{mode,enabled:this.enabled})}
  listen(mode='once'){
    this.silence();
    this.stopMic();
    this.requested=mode;
    this.setMode('loading');
    this.post({op:'listen',id:++this.micId});
    if(mode==='once')this.micTimer=setTimeout(()=>{
      this.stopMic();
      this.send('toast','Не расслышала. Нажми на микрофон и попробуй снова.');
      this.resume();
    },18000);
  }
  stopMic(){
    clearTimeout(this.micTimer);
    this.micId++;
    if(this.proc)this.post({op:'stop'});
    this.setMode('off');
  }
  toggle(){
    if(this.mode==='off')this.listen();
    else {this.enabled=false;this.stopMic()}
  }
  wake(enabled){
    this.enabled=enabled;
    if(enabled)this.listen('wake');
    else this.stopMic();
  }
  silence(){
    ++this.id;
    this.job?.controller.abort();
    this.job=null;
    clearTimeout(this.guard);
    clearTimeout(this.resumeTimer);
    if(this.proc)this.post({op:'silence'});
    this.send('silence');
  }
  resume(){
    clearTimeout(this.resumeTimer);
    if(this.enabled)this.resumeTimer=setTimeout(()=>{
      if(this.enabled&&this.mode==='off')this.listen('wake');
    },550);
  }
  speak(message,force=false){
    this.silence();
    const text=spoken(message);
    if(!text||(!this.settings.voice&&!force))return this.resume();
    this.stopMic();
    this.send('synthesizing',true);
    const factor=Math.pow(2,this.settings.pitch/12);
    const id=this.id;
    this.watch(id);
    const backup={op:'speak',id,text,speed:this.settings.rate/factor};
    if(this.settings.speaker==='irina'){this.post(backup);return}
    const parts=splitText(text);
    if(!parts.length){this.finished(id);return}
    this.job={id,controller:new AbortController(),backup,profile:this.settings.speaker,rate:this.settings.rate,
      parts,ready:[],playing:false,done:false};
    void this.produce(this.job);
  }
  finished(id){
    if(id!==this.id)return;
    this.send('viseme',0);
    if(this.job?.id===id){
      this.job.playing=false;
      this.next(this.job);
      return;
    }
    clearTimeout(this.guard);
    this.send('synthesizing',false);
    this.resume();
  }
  close(){
    clearTimeout(this.micTimer);clearTimeout(this.guard);clearTimeout(this.resumeTimer);
    const child=this.proc;
    this.proc=null;
    child?.kill();
    this.job?.controller.abort();
    this.job=null;
  }
}
module.exports=Voice;
