import {dances,phrases} from './choreography.mjs';
export const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n));
export const smooth=x=>{const u=clamp(x);return u*u*(3-2*u)};
export const tau=Math.PI*2;
export const durations=Object.freeze({
  idle:13.6,wave:3.45,wink:2.1,bow:3.3,turn:4.15,dance:9.6,talk:4,listen:5,heart:4.8,
  hair:4.25,giggle:4.1,ponder:5.7,bat:8.75,book:11.4,keys:6.5,stretch:5.46,
  walk:7.6,sit:13.75,surprise:2.81,pout:4.89,yawn:5.56,royal:5.37,curtsy:4.76,
  peace:4.71,focus:5.93,paws:5.11,peek:5.49,hurry:4.44,
  bloom:9.33,butterfly:10.91,tea:8.83,arcade:9.12,parasol:8.94,kitten:9.6,letter:8.47,clock:6.11,applause:4.2,salute:3.64,shy:4.21,sleep:13.9,...phrases
});

// A shuffle bag of small independent scenes. Quiet mode changes the cadence,
// and manual mode only plays the ambient breathing, gaze and fabric simulation.
export class Behaviour {
  constructor(life){
    this.life=life;
    this.queue=[];
    this.intro=['kitten','butterfly','hair','tea','bloom','walk','parasol','giggle','sit','book','bat','arcade','stretch','paws','peace','focus','shy'];
    this.until=1.84;
    this.last='wave';
    this.mode='lively';
    this.block=0;
    this.touchUntil=0;
    this.social=0;
    this.lock=null;
  }
  configure(level){
    if(!['lively','quiet','manual'].includes(level)||level===this.mode)return;
    this.mode=level;
    this.intro=[];this.queue=[];
    this.until=this.life.time+(level==='quiet'?6:1);
    if(this.life.automatic&&this.life.action!=='idle')this.life.play('idle',true);
  }
  next(){
    if(this.intro.length)return this.intro.shift();
    if(!this.queue.length){
      this.queue=this.mode==='quiet'?['ponder','book','hair','sit','yawn','royal','listen','bat','kitten','tea','clock','letter','sleep','bloom','butterfly']:
        ['hair','book','bat','royal','wink','giggle','ponder','curtsy','sit','wave','stretch','walk','pout','yawn','turn','heart','keys','kitten','tea','clock','letter','parasol','arcade','applause','salute','shy','sleep','paws','peace','focus','peek','hurry','bloom','butterfly'];
      for(let i=this.queue.length-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1));
        [this.queue[i],this.queue[j]]=[this.queue[j],this.queue[i]];
      }
      if(this.queue[0]===this.last)this.queue.push(this.queue.shift());
    }
    return this.queue.shift();
  }
  trigger(name){
    this.last=name;
    this.life.play(name,true);
  }
  notice(duration=.94){
    this.social=Math.max(this.social,this.life.time+duration);
  }
  update(dt,input){
    const l=this.life,now=l.time;
    const automatic=this.mode!=='manual',quiet=this.mode==='quiet';
    const dancing=action=>action==='dance'||dances.includes(action);
    const dance=dancing(l.action);
    const talking=input.speaking||(typeof input.speech==='number'?input.speech:input.speech?.open)>.065;
    const writing=input.thinking||input.writing||input.work==='working';
    const addressed=talking||input.listening||input.thinking||input.writing;
    if(addressed||input.interruptTo>now)this.notice(talking?1.31:.87);
    if(input.held){this.block=now+.67;this.notice(.86)}
    if(input.work==='back'&&this.lastWork!=='back'&&automatic&&l.automatic&&
      !input.listening&&!input.held&&!input.edge&&!talking&&!input.thinking){
      this.trigger('wave');l.react('happy');this.until=now+4.2;this.notice(3.88);
    }
    this.lastWork=input.work;
    if(!input.edge&&!input.held&&!input.listening&&!talking&&input.hover&&input.petStroke>.56&&now>this.touchUntil){
      this.touchUntil=now+4.17;this.notice(4.44);
      this.lock=null;
      l.react('happy',2.52);l.play('giggle',false);
      return;
    }
    // A dance is a background activity. Touch, a direct request, voice and
    // dragging all win. Keep music time advancing while the pose is on hold.
    const manual=!l.automatic&&l.action!=='idle'&&l.age<durations[l.action]-.015;
    const genre=dances.includes(input.genre)?input.genre:'dance';
    let wanted=null;
    if(input.held)wanted='idle';
    else if(input.edge)wanted='sit';
    else if(input.listening)wanted='listen';
    else if(manual&&(!dance||!(input.thinking||input.writing||input.interruptTo>now||talking&&!(input.danceReply>now)))){
      this.lock=null;this.until=now+.87;
      return;
    }else if(talking)wanted='idle';
    else if(writing&&(automatic||dance))wanted='keys';
    else if(this.social>now||this.block>now){
      if(dance||this.lock==='listen'||this.lock==='keys'||this.lock==='idle')wanted='idle';
    }else if(input.music&&automatic)wanted=genre;
    else if(input.work==='away'&&automatic)wanted='sleep';

    if(wanted){
      if(l.action!==wanted)this.trigger(wanted);
      this.lock=wanted;
      if(wanted!=='idle')l.age=Math.min(l.age,durations[wanted]-1.69);
      this.until=now+1.6;
      return;
    }
    if(this.lock){
      const lock=this.lock;this.lock=null;
      if(l.action===lock&&l.automatic&&lock!=='idle'){
        // Keep the nod, step and skirt continuous when a song ends or changes.
        if(dancing(lock)||l.age<.84)this.trigger('idle');
        else l.age=Math.max(l.age,durations[lock]-(lock==='sit'?1.39:1.04));
      }
    }
    if(!automatic||this.block>now||this.social>now)return;
    if(l.action!=='idle'){
      const gap=quiet?6+Math.random()*1.7:Math.max(.5,this.intro.length?.86:1.04+Math.random()*.92);
      this.until=now+gap;
      return;
    }
    if(now>=this.until&&!input.held)this.trigger(this.next());
  }
}
