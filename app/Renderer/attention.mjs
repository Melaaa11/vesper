// Three independent response times: fixation, neck follow-through and the end
// of a spoken phrase. Seeded timing also makes a baked clip reproducible.
const clamp=(x,low=0,high=1)=>Math.max(low,Math.min(x,high));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
const follow=(a,b,hz,dt)=>a+(b-a)*(1-Math.exp(-hz*dt));
export class Attention {
  constructor(seed=73471){
    this.seed=seed;
    this.x=this.y=this.sx=this.sy=this.headX=this.headY=this.time=0;
    this.lastX=this.lastY=this.lastMoved=this.quiet=this.phrase=0;
    this.nextFocus=.64;this.nextBlink=2.18;this.blinkStart=-3;this.span=.195;
    this.utterance=false;this.accent=-5;this.beat=-2;this.strength=0;this.side=1;
    this.pauseAt=-2;this.followAt=.064;this.double=false;
  }
  random(){
    this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;
    return this.seed/4294967296;
  }
  tick(dt,input){
    const t=this.time+=dt;
    const x=clamp(input.x||0,-1,1),y=clamp(input.y||0,-1,1);
    const jump=Math.hypot(x-this.lastX,y-this.lastY);
    const level=typeof input.speech==='number'?input.speech:input.speech?.open||0;
    const speaking=!!input.speaking||level>.075;
    if(jump>.012){
      // A single large change starts a short delay. A continuous mouse drag
      // must not postpone neck movement indefinitely.
      if(jump>.51&&t-this.lastMoved>.13){
        this.followAt=t+.076;
        if(jump>1.2&&t-this.blinkStart>1.62)this.nextBlink=Math.min(this.nextBlink,t+.042);
      }
      this.lastX=x;this.lastY=y;this.lastMoved=t;
    }
    if(t>=this.nextFocus){
      const size=input.listening?.1:speaking?.18:clamp(.14+(t-this.lastMoved)*.087,.14,.56);
      this.sx=(this.random()-.5)*size*2;this.sy=(this.random()-.5)*size;
      this.nextFocus=t+.43+1.24*this.random();
      if(this.random()<.19)this.nextFocus=t+.17;
    }
    const contact=clamp((t-this.lastMoved-1.6)/3.2)*(speaking||input.listening?.73:.29);
    const tx=clamp(x*(1-contact)+this.sx,-1,1),ty=clamp(y*(1-contact)+this.sy,-1,1);
    this.x=follow(this.x,tx,31,dt);this.y=follow(this.y,ty,29,dt);
    if(t>=this.followAt){
      this.headX=follow(this.headX,x*(1-contact)+this.sx*.38,6.65,dt);
      this.headY=follow(this.headY,y*(1-contact)+this.sy*.41,6.1,dt);
    }
    if(speaking){
      if(!this.utterance){this.phrase=0;this.quiet=0;this.side*=-1}
      if(level>.089){
        if(this.quiet>.19||this.phrase===0){
          this.accent=t;this.side*=-1;
        }
        if(level>this.strength+.15&&t-this.beat>.45)this.beat=t;
        this.phrase+=dt;this.quiet=0;
      }else this.quiet+=dt;
      if(this.phrase>.15&&this.quiet>=.158&&this.quiet-dt<.158){
        this.pauseAt=t;
        if(t-this.blinkStart>1.27)this.nextBlink=t+.035;
      }
    }else if(this.utterance){
      this.pauseAt=t;
      if(t-this.blinkStart>1.7)this.nextBlink=t+.124;
    }
    this.utterance=speaking;
    this.strength=follow(this.strength,level,7.6,dt);
    if(t>=this.nextBlink){
      this.blinkStart=t;
      this.span=.154+this.random()*.073+(t-this.pauseAt<.33?.022:0);
      const again=!this.double&&this.random()<.135;
      this.nextBlink=t+(again?.37+this.random()*.084:2.08+this.random()*2.58);
      this.double=again;
    }
    const q=(t-this.blinkStart)/this.span;
    const blink=smooth(q/.35)*smooth((1-q)/.53);
    const pulse=(time,width)=>smooth(1-Math.abs(t-time-width)/width);
    const nod=pulse(this.accent,.196)*.068-pulse(this.accent+.21,.247)*.05
      +pulse(this.beat,.14)*.047+pulse(this.pauseAt,.294)*.066;
    const emphasis=pulse(this.accent,.283)*.72+pulse(this.beat,.198)*.28;
    const release=pulse(this.pauseAt,.47);
    return {eyeX:clamp(this.x+.43*(this.x-this.headX),-1,1),eyeY:clamp(this.y+.4*(this.y-this.headY),-1,1),
      turn:this.headX,nod,tilt:this.headY,blink,emphasis,release,side:this.side};
  }
}
