// Each routine is authored in beats. Root, counter-turn, head, wrists,
// elbow poles, foot plant and finger tension share one tempo clock.
export const tempos=Object.freeze({
  electro:128,rock:142,rap:88,melancholy:72,hiphop:92,idol:115,waltz:96,swing:134,lofi:78,latin:106,breaks:172,phonk:126,folk:119
});
export const dances=Object.keys(tempos);
export const phrases=Object.fromEntries(dances.map(k=>[k,(k==='waltz'?21:k==='breaks'?32:24)*60/tempos[k]+1.5]));
const {sin,cos,abs,min,max,PI}=Math,tau=PI*2;
const clip=(x,l=0,h=1)=>max(l,min(h,x));
const ease=t=>{t=clip(t);return t*t*(3-2*t)};
const shape=(t,a,b,d=.69)=>ease((t-a)/d)*ease((b-t)/d);
const add=(a,b,t)=>a+(b-a)*t;
const positive=x=>.5*(x+Math.sqrt(x*x+.0018));

export function musicPose(l,c,a,input){
  const key=c.action;
  c.routine=null;
  if(!Object.hasOwn(tempos,key))return;
  const amount=a(key,.83,.97);
  const preferred=tempos[key];
  if(l.song!==key||c.age<=c.dt+.0003){
    l.musicClock=-.74*preferred/60;l.song=key;l.bpm=preferred;l.correction=0;l.beatId=null;
  }
  let rate=input.music&&input.tempo?clip(input.tempo,56,198):preferred;
  if(rate>preferred*1.52)rate/=2;
  else if(rate<preferred*.67)rate*=2;
  rate=clip(rate,preferred*.725,preferred*1.37);
  l.bpm+=(rate-l.bpm)*(1-Math.exp(-c.dt*1.83));
  if(input.music&&Number.isFinite(input.musicPhase)){
    const delta=input.musicPhase+(l.time-input.phaseAt)*input.tempo/60-l.musicClock;
    const drift=delta-Math.round(delta);
    l.correction=clip(drift*.34,-.065,.065);
  }else if(input.music&&input.beatId&&input.beatId!==l.beatId){
    const shift=Math.round(l.musicClock)-l.musicClock;
    // Phase lock softly rather than snapping joints to a transient.
    l.correction=clip(shift*.35,-.091,.091);l.beatId=input.beatId;
  }
  const sync=l.correction*(1-Math.exp(-c.dt*4.18));
  l.correction-=sync;
  l.musicClock+=l.bpm*c.dt/60+sync;
  const n=l.musicClock;
  const b=n*tau,d=b*.5;
  const bar=(n+128)%16;
  const excitement=l.spring('drive',input.music?clip(input.intensity??.58):.58,c.dt,21,8.5);
  const soft=l.spring('calm',input.music&&input.passage==='rest'?1:0,c.dt,17,7.9);
  const lift=l.spring('lift',input.music&&input.passage==='lift'?1:0,c.dt,26,8.8);
  const chorus=(1-.84*soft)*max(shape(bar,3.8,12.25,1.31),lift*(.73+.27*cos(d*.5)));
  const fill=(1-.76*soft)*max(shape(bar,11.85,15.95,.85),lift*shape(bar,.92,3.51,.76));
  const k=sin(d),z=cos(d),s=sin(b),p=cos(b);
  const env=input.music?clip(input.energy??.64,.12,1):.72;
  const kick=c.pulse;
  const power=clip(.79+.29*env+.4*(excitement-.58)-.18*soft,.48,1.16);
  const body={x:0,drop:0,z:0,pitch:0,yaw:0,roll:0,spin:0,nod:0,tilt:0,turn:0,smile:0,smirk:0,blink:0,legs:0};
  const hands={},feet={};
  const aim=(side,x,y,z,dx,dy,dz,curl=.14,spread=.23,elbow=.449,height=.955,forward=.039,normal=[.08,.14,1])=>{
    hands[side]={pos:[side*x,y,z],pole:[side*elbow,height,forward-.218],point:[side*dx,dy,dz],normal:[side*normal[0],normal[1],normal[2]],curl,spread};
  };
  const shoe=(side,x,y,z,pitch=0,yaw=.2,roll=0)=>{
    feet[side]=[side*x,y,z,pitch,side*yaw,side*roll];
  };
  const move=value=>Object.assign(body,value);
  if(key==='electro'){
    // Shuffle, sweeping overhead then opening on the drop.
    move({x:.061*k,drop:.059*(.5+.5*p)+.018*kick,z:.019*z,pitch:.046+.05*s,
      yaw:.436*z,roll:.121*k,spin:.27*sin(d*.5),nod:.116*p,tilt:-.127*k,smile:.58*fill});
    for(const side of [1,-1]){
      const lead=.5+.5*side*k,up=positive(-side*k),hi=chorus*lead;
      aim(side,.239+.122*lead+.113*fill,1.128+.13*side*z+.269*hi+.083*fill,.282-.114*lead,
        -.051+.589*fill-.37*hi,.974-.374*fill,.06,.19+.29*(1-chorus),.59*chorus,.478,1.024+.18*hi,.044);
      shoe(side,.097+.075*up+.052*side*z,.091*up,.069*side*z+.128*up-.077*positive(side*k),-.22*up,.21+.17*side*z);
    }
  }else if(key==='rock'){
    // Wide grounded stance, air guitar, raised fist, a small headbang.
    const hit=.5+.5*sin(b-.81),raise=shape(bar,5.93,9.91,.81);
    move({x:.061*sin(d*.5),drop:.074+.036*p+.021*kick,z:-.038+.024*k,pitch:.09+.091*hit,
      yaw:.28+.25*z-.29*raise,roll:-.127+.102*k,spin:.24*sin(d*.25),nod:.216*sin(b-.96),tilt:.136*z,turn:-.203,smirk:.84,blink:.71*fill});
    aim(-1,add(.16+.064*cos(d),.282,raise),1.136+.118*k+.43*raise,.233-.12*raise,-.43,.68,.402,.74,.19,.503,1.06+.34*raise,.044);
    aim(1,.123+.046*s,.982+.137*hit+.166*fill,.259,-.88,.16+.49*fill,.079,.55,.13,.456,.921,.146);
    for(const side of [1,-1]){
      const stomp=positive(-p)*(.27+.73*positive(k*side));
      shoe(side,.183+.032*side*k,.064*stomp,.066*side+.078*stomp,-.19*stomp,.31);
    }
  }else if(key==='rap'){
    // A low two-step and a loose backbeat. A hand counts the words while
    // the other pulls the phrase back to the shoulder. Swap after four beats.
    const roll=sin(d*.5),drift=cos(d*.5),head=cos(b-.551);
    const call=.5+.5*sin(.25*b-.31);
    move({x:.076*sin(d-.1),drop:.068+.042*head+.008*kick,z:-.027+.026*roll,
      pitch:.067+.04*head,yaw:.438*cos(d-.51),roll:.108*sin(d+.39),
      spin:.183*drift,nod:.131*cos(b-.94),turn:-.196*drift,tilt:.076*roll,smirk:.74,smile:fill*.58});
    for(const side of [1,-1]){
      const lead=side>0?call:1-call,open=.5+.5*side*cos(d-.25),step=positive(-k*side);
      const send=lead*(.51+.49*sin(b-.49));
      const sweep=lead*chorus*open;
      aim(side,.163+.101*lead+.093*send+.042*sweep,1.007+.212*lead+.061*sin(b+side*.41)+.113*sweep,
          .166+.079*lead+.098*send,-.781+.522*send,.266+.65*open-.569*send,.56+.227*send,
          .42-.246*send,.17+.72*send,.446,.924+.108*lead,.137,[.441,-.28,.732]);
      hands[side].pointing=.141+.781*send;
      shoe(side,.128+.047*step-.037*side*drift,.067*step,.057*side*drift+.11*step-.047*k*side,-.174*step,.29+.103*side*drift);
    }
  }else if(key==='melancholy'){
    // Slow contemporary phrase. Hands over the heart, a side reach,
    // a trailing step, and an inward fold as the melody resolves.
    const bar8=(n+128)%8,arc=shape(bar8,1.02,6.83,1.89);
    const sway=sin(.25*b-.47),float=cos(.25*b-.47),lead=.5+.5*sin(.125*b-.25);
    const gather=.5+.5*cos(.25*b);
    move({x:.052*sway,drop:.019+.027*gather,z:-.015*float,pitch:.065-.117*arc+.081*gather,
      yaw:.367*float,roll:.115*sway,spin:.411*sin(.125*b),nod:.058+.147*gather-.195*arc,
      tilt:-.145*sway-.086,turn:-.242*float,blink:.91*(1-arc),smile:.36*arc,smirk:.09});
    for(const side of [1,-1]){
      const up=arc*(side>0?lead:1-lead),sigh=.5+.5*side*sway,lean=positive(-side*sway);
      const out=up*(.641+.359*sigh);
      aim(side,.039+.35*out+.038*sigh,1.137+sigh*.067+.316*up-.063*gather,
        .177+.096*up+.019*side,-.831+1.278*up,.702+.224*up,.22+.31*up,
        .177-.098*up,.186+.242*up,.406,.905+.259*up,.134,[.2,-.54*up,.979-.466*up]);
      shoe(side,.062+.059*lean,.031*lean,.084*side*float-.079*lean,.173*lean,.149+.087*side*float);
    }
  }else if(key==='hiphop'){
    // Bent-knee bounce and alternating, articulated forearm locks.
    const snap=Math.tanh(1.47*sin(d-.42)),isolate=Math.tanh(1.43*z);
    move({x:.073*snap,drop:.078+.029*p+.018*kick,z:-.024,pitch:.083+.068*cos(b-.41),yaw:-.49*isolate,
      roll:.127*snap,spin:.21*cos(d*.5),nod:-.144*sin(b-.31),turn:.16*isolate,tilt:-.159*snap,smirk:.71});
    for(const side of [1,-1]){
      const push=.5+.5*isolate*side,fold=chorus*(1-push),up=positive(-side*k);
      aim(side,.086+.279*push-.13*fold,1.024+.146*push+.168*fold+.05*s,.243+.096*push-.052*fold,
          -.89+.881*push, .28+.67*push,.21,.65-.46*fill,.49*fill,.47,.95+.19*fold,.047,[.23,-.27,.91]);
      shoe(side,.148+.065*up,.089*up,-.027+.148*up+.038*side*z,-.206*up,.23+.148*side*isolate);
    }
  }else if(key==='idol'){
    // Alternating heart at the cheeks, side point and open finish.
    const pop=.5+.5*sin(d*.5),pose=shape(bar,4.59,8.69,.914);
    move({x:.071*k,drop:.043*(.5+.5*p)+.013*kick,pitch:.039*sin(d),yaw:-.33*z,roll:.161*k,
      spin:.33*sin(d*.5),nod:.078*p,turn:.217*z,tilt:-.193*k,smile:.41+.48*pose,blink:.68*fill});
    for(const side of [1,-1]){
      const lead=.5+.5*side*k,up=positive(-side*k),high=side>0?pop:1-pop;
      aim(side,add(.136+.171*lead+.109*fill,.137,pose),add(1.038+.362*high+.117*lead,1.279,pose),
        .187+.071*pose,-.55+.97*fill,.913-.47*fill,.164,.15+.17*pose,.67-.41*pose,.437,1.022+.12*high,.112);
      shoe(side,.075+.066*up,.131*up,side*.021-.155*up,.31*up,.17+.18*up);
    }
  }else if(key==='waltz'){
    // Triple metre with rolling rise, a full turn and a trailing foot.
    const q=b/3,sw=sin(.5*q),r=cos(q);
    const turn=(n+144)%18;
    const spin=tau*ease((turn-9)/5.61);
    move({x:.078*sw,drop:.036*(.5+.5*r)-.009,pitch:-.054+.042*cos(q),
      yaw:.239*cos(.5*q),roll:.163*sw,spin:spin+.47*sin(q*.5),nod:-.103*cos(q),turn:-.183*sw,tilt:-.136*sw,smile:.4,smirk:.45});
    for(const side of [1,-1]){
      const lift=.5+.5*cos(.5*q+side*1.52),up=positive(-sw*side);
      aim(side,.395+.073*lift,1.032+.328*lift+.067*sin(q+.67*side),.149+.074*side*cos(.5*q),
          .89,.34+.43*lift,.39,.09,.38,.503,1.017+.136*lift,.043,[0,-.7,.34]);
      shoe(side,.058+.092*up,.025*(.5-.5*r)+.059*up,.161*side*cos(q*.5),.223*up,.19+.111*side*sw);
    }
  }else if(key==='swing'){
    // Swung eighths and opposing Charleston heel kicks.
    const shuffle=d+.32*sin(d*2+.3),v=sin(shuffle),h=cos(shuffle);
    move({x:.054*v,drop:.041+.029*cos(2*shuffle),pitch:.08+.061*h,yaw:.437*v,roll:.082*h,
      spin:.239*sin(d*.5),nod:.099*sin(2*shuffle),tilt:-.18*h,smile:.71,turn:.134*v});
    for(const side of [1,-1]){
      const up=positive(-side*v);
      aim(side,.274+.091*side*v,1.073+.124*side*h+.17*chorus,.193+.127*side*v,
        .511,.28+.26*side*h,.741,.11,.73,.45,.97+.13*chorus,.043,[.53,.61,.11]);
      shoe(side,.103+.047*up,.157*up,.24*up-.047*positive(side*v),-.319*up,.14+.39*side*h);
    }
  }else if(key==='lofi'){
    // Unhurried headphone gesture, small steps and relaxed elbows.
    const q=.5*d,v=sin(q),h=cos(q);
    move({x:.041*v,drop:.019+.012*p+.013*kick,pitch:.022+.018*k,yaw:.192*h,roll:.091*v,
      spin:.124*cos(q),nod:.143*cos(b-.47),tilt:-.129*v+.127,turn:-.134*h,blink:.91*chorus,smile:.39*fill});
    for(const side of [1,-1]){
      const lifted=side>0?1-fill:chorus;
      aim(side,add(.266,.196,lifted),add(.939+.067*v,1.341,lifted),.156+.024*cos(q+side),
        -.29,-.61+1.56*lifted,.299,.23,.22,.426,.92+.136*lifted,.12,[.47,.09,.86]);
      shoe(side,.074+.043*positive(-side*v),.036*positive(-side*v),.041*side+.026*h,.09*positive(-side*v),.19);
    }
  }else if(key==='latin'){
    // Quick-quick-slow footwork with a circular hand lead and counter-rotated shoulders.
    const q=d+.33*sin(b),v=sin(q),h=cos(q);
    move({x:.079*v,drop:.04+.023*cos(2*q-.32),z:.031*h,pitch:.021*cos(q),yaw:-.49*h,roll:.146*v,
      spin:.36*cos(.5*q),nod:.054*sin(b),turn:.277*h,tilt:-.158*v,smile:.45*fill,smirk:.72});
    for(const side of [1,-1]){
      const up=positive(-v*side),arc=.5+.5*side*cos(.5*d),lift=side>0?chorus:1-chorus;
      aim(side,.219+.191*arc,1.031+.105*v*side+.322*lift,.222-.093*h*side,
        .41-.81*lift,.71+.14*v*side,.354,.17,.45,.486,1.032+.103*lift,.094,[.68,.22,.56]);
      shoe(side,.066+.042*up,.073*up,side*h*.136-.027*up,.217*up,.213+.139*h*side);
    }
  }else if(key==='phonk'){
    // Low half-time shoulder hits, crossing steps, then a double-time combo.
    const rock=sin(.5*d),jerk=Math.tanh(1.42*cos(d)),shift=sin(d+.14);
    const punch=shape(bar,5.78,11.94,.83);
    move({x:.086*shift,drop:.071+.028*p+.037*kick,z:-.038+.017*z,pitch:.122+.052*jerk,
      yaw:.48*jerk,roll:-.136*shift,spin:.236*rock,nod:.153*cos(d-.11),tilt:.147*rock,turn:-.17*jerk,smirk:.82});
    for(const side of [1,-1]){
      const lead=.5+.5*side*jerk,up=positive(-side*k),hit=.5+.5*side*sin(b-.24);
      aim(side,.069+.226*lead+.041*shift,1.172-.202*lead+.174*hit*punch,
        .283+.07*hit*punch-.032*lead,-.742+.516*lead,.43+.214*punch,.29,.71-.23*fill,.16,
        .467,.98+.11*(1-lead),.16,[.067,-.71,.32]);
      shoe(side,.121+.092*side*rock-.089*up,.091*up,.044*up+.161*side*z+.025*k,-.245*up,.24+.117*lead);
    }
  }else if(key==='folk'){
    // Heel taps, high-arm promenade and a skipping turn finished with a bow.
    const step=sin(d),hit=cos(d),circle=tau*ease((bar-8)/5.76),arch=shape(bar,4.51,13.03,1.33);
    move({x:.066*step,drop:.036+.026*p-.016*arch+.056*fill,z:.03*hit,pitch:.046*step+.226*fill,
      yaw:.223*hit,roll:.121*step,spin:circle+.32*sin(.5*d),nod:.079*hit,tilt:-.119*step,smile:.58*arch+.86*fill});
    for(const side of [1,-1]){
      const up=positive(-side*step),cheer=.5+.5*side*hit;
      aim(side,.411-.218*arch+.081*cheer,1.112+.123*cheer+.36*arch-.276*fill,.166+.058*side*step,
        side>0?.69:.52,.214+.73*arch,.215,.126,.672,.476,1.023+.279*arch,.055,[.051,-.81,.37]);
      shoe(side,.074+.074*up,.079*up+.014*arch,.182*up-.066*positive(side*step),-.25*up,.208+.19*up);
    }
  }else if(key==='breaks'){
    // Double-time running man, skip and low, offbeat punches.
    const a=sin(d-.14),v=cos(d-.3),cross=shape(bar,9.13,13.71,.94);
    move({x:.043*a,drop:.053+.031*p+.017*kick,z:.026*v,pitch:.083+.047*z,yaw:.36*v,
      roll:.097*a,spin:-.29+.33*sin(d*.5),nod:.096*p,turn:-.181*v,tilt:-.106*k,smirk:.71});
    for(const side of [1,-1]){
      const up=positive(-side*a),punch=.5+.5*side*v;
      aim(side,.156+.148*punch-.16*cross,1.065+.143*side*a+.151*cross,.184+.131*punch,
        -.631+.429*punch,.669+.11*side*a,.44,.67,.15,.423,.96+.109*cross,.031);
      shoe(side,.112-.057*cross+.052*up,.142*up,.123*v*side+.089*up,-.27*up,.194+.127*v*side);
    }
  }
  if(input.music){
    // During a break keep the footwork, release the wrists and draw the
    // hands closer. When the arrangement builds, open up on alternate beats.
    const calm=clip(soft*.88+positive(.53-excitement)*.41);
    const drive=clip(lift*.84+positive(excitement-.61)*.37);
    const easeHands=key==='lofi'||key==='melancholy'?.56:key==='waltz'?.64:1;
    for(const side of [-1,1]){
      const arm=hands[side],foot=feet[side];
      const lead=.5+.5*side*k;
      arm.pos[0]=add(arm.pos[0],side*(.232+.03*lead),.69*calm*easeHands)+side*.047*drive*lead;
      arm.pos[1]=add(arm.pos[1],.91+.036*lead,.68*calm*easeHands)+drive*(.039+.094*lead)*easeHands;
      arm.pos[2]=add(arm.pos[2],.163,.63*calm);
      arm.pole[1]=add(arm.pole[1],.922,.5*calm)+.058*drive;
      arm.curl=add(arm.curl,.16,.71*calm);arm.spread=add(arm.spread,.49,drive*.63);
      foot[0]=add(foot[0],side*.086,calm*.49);
      foot[1]*=1-.73*calm+.16*drive;
      foot[2]*=1-.55*calm+.07*drive;
    }
    body.blink=max(body.blink,.55*calm*shape(bar,4.1,7.4));
    body.smile=max(body.smile,drive*.76*shape(bar,.6,3.6),.42*drive*shape(bar,10.2,12.71));
    body.tilt=add(body.tilt,.09+.052*sin(.5*d),.52*calm);
    body.pitch+=.035*drive*cos(b+.42);
  }
  // Target inertias keep the shoulder and elbow away from discontinuous
  // solutions, even when the tempo jumps by an octave on a new track.
  if(!l.followSong||l.followSong.key!==key||c.age<=c.dt+.0003)l.followSong={key,values:new Map()};
  const follow=(name,v,speed)=>{
    const memory=l.followSong.values;
    // Two causally linked low-pass stages have a continuous velocity at a
    // change of target. Clocks and motion remain independent of refresh rate.
    const f=1-Math.exp(-speed*1.47*c.dt);
    const u=add(memory.get(name+'-p')??v,v,f);
    const value=add(memory.get(name)??v,u,f);
    memory.set(name+'-p',u);memory.set(name,value);return value;
  };
  for(const s of [-1,1]){
    for(const slot of ['pos','pole','point','normal']){
      const h=hands[s][slot];
      for(let j=0;j<3;j++)h[j]=follow(slot+s+':'+j,h[j],slot==='pos'?13:11.5);
    }
    for(let i=0;i<6;i++)feet[s][i]=follow('sole'+s+i,feet[s][i],24);
  }
  for(const name of ['x','drop','z','pitch','yaw','roll','nod','turn','tilt'])body[name]=follow(name,body[name],name==='nod'?12:16);
  c.routine={key,amount,hands,feet};
  c.performance=amount;
  c.extraRoll+=body.roll*amount*power;
  c.extraYaw+=body.yaw*amount*power;
  c.extraTilt+=body.tilt*amount;
  c.extraTurn+=body.turn*amount;
  c.extraBend+=body.nod*amount*power;
  c.extraSmile=max(c.extraSmile,body.smile*amount);
  c.musicEyes=body.blink*amount;
  c.musicSly=body.smirk*amount;
  c.grooveX=body.x*amount*power;
  c.grooveY=body.drop*amount*power;
  c.grooveZ=body.z*amount;
  c.grooveBend=body.pitch*amount;
  c.play=max(c.play,amount);
  // Keep the branch of a turn continuous across ±π, including an early
  // release. The root will settle on the closest neutral orientation.
  const phi=Math.atan2(sin(body.spin),cos(body.spin));
  if(amount>.9999||l.releaseAngle==null||c.age<1)l.releaseAngle=phi;
  else l.releaseAngle+=Math.atan2(sin(phi-l.releaseAngle),cos(phi-l.releaseAngle));
  c.spin+=l.releaseAngle*amount;
  c.beat=k;
}

