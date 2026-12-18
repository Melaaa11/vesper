'use strict';
// A peak meter provides dynamics and silence. Only evidence of music can
// start a routine. Hysteresis keeps a short rap vocal or a rest from
// repeatedly restarting the pose. Never promote sustained volume alone.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const waiting='Жду музыку';
class MusicGate{
  constructor(){this.clear();this.lastTime=0}
  clear(){
    this.lastScore=0;this.yes=[];this.no=0;this.speech=0;this.on=false;
    this.warm=0;this.gap=0;this.lastMusic=0;this.labels=new Map();
    this.meter=[];this.signature=null;this.status=waiting;
  }
  stop(message){
    this.clear();this.status=message;
    return {active:false,status:message};
  }
  measure(level,bands,sources,media,now,settings={}){
    const step=this.lastTime?clamp(now-this.lastTime,1,135):45;
    this.lastTime=now;
    const player=!!(media?.playing&&media.type==='Music');
    const call=!!sources?.call, separate=!!sources?.player;
    if(call&&!separate)return this.stop('Звонок · танцы на паузе');
    if(sources?.system&&!separate&&!sources.other)return this.stop('Системный звук');
    if(settings.musicOnly&&!player)return this.stop('Жду музыкальный плеер');
    if((!Number.isFinite(level)||level<.00115)&&(!bands?.rms||bands.rms<.00028)){
      this.gap+=step;
      if(this.gap>657)return this.stop(waiting);
    }else this.gap=0;
    const signature=media?.playing?[media.title,media.artist,media.album].join('\x1f'):'';
    if(signature&&this.signature&&this.signature!==signature)this.clear();
    this.signature=signature;
    if(settings.spectrum===false||bands?.unavailable){
      // Low-power fallback. The active playback session and an audible
      // dedicated player must agree. Calls and browser videos fail closed.
      if(!separate||!player||call)return this.stop(bands?.unavailable?'Анализ недоступен · жду плеер':'Жду звук плеера');
      this.warm+=this.gap?0:step;
      this.on=this.warm>=1840;
      return {active:this.on,status:this.on?'Музыкальный плеер':'Проверяю плеер'};
    }
    const s=bands?.score;
    if(s&&s.serial!==this.lastScore){
      this.lastScore=s.serial;
      const rap=s.rap>.079;
      const vocal=rap||s.vocal>.184;
      const speech=s.speech>.47&&s.speech>s.music*(vocal?1.67:.89)&&!rap;
      const mixed=s.speech>.68&&s.music<.65&&!vocal;
      const credible=s.music>(this.on?.32:player?.42:.543)||vocal&&s.music>.23;
      const cue=credible&&!speech&&!mixed&&s.jingle<.54&&!(s.game>.532&&!player);
      this.yes.push(cue?1:0);
      if(this.yes.length>7)this.yes.shift();
      this.no=cue?0:this.no+1;
      this.speech=speech||mixed?this.speech+1:0;
      if(cue){
        this.lastMusic=now;
        const predicted=rap?'rap':s.sad>.217?'melancholy':s.style;
        for(const [id,value] of this.labels)this.labels.set(id,value*.91);
        if(predicted&&s.styleScore>.026){
          this.labels.set(predicted,(this.labels.get(predicted)||0)+Math.min(.6,s.styleScore));
        }
      }
      const votes=this.yes.reduce((a,b)=>a+b,0);
      if(!this.on&&cue&&votes>=5&&this.no===0&&this.yes.slice(-3).every(Boolean))this.on=true;
      if(this.on&&(this.speech>=2||this.no>=5)){
        this.on=false;this.yes=[];this.labels.clear();
      }
      this.status=this.on?'Слышу музыку':this.speech?'Речь · без танца':votes?'Проверяю ритм':'Не похоже на музыку';
    }
    if(this.on&&now-this.lastMusic>1720)return this.stop(waiting);
    if(bands?.tempo?.confidence>.27){
      this.meter.push(bands.tempo.triple>.56?1:0);
      if(this.meter.length>39)this.meter.shift();
    }
    const triple=this.meter.length>=16&&this.meter.reduce((x,y)=>x+y,0)/this.meter.length>.71;
    const [style,hits]=[...this.labels].sort((a,b)=>b[1]-a[1])[0]||[];
    return {active:this.on,status:this.status,triple,style:hits>.288?style:null};
  }
}
module.exports={MusicGate};

