import {musicPose} from './choreography.mjs';
import {activity} from './repertoire.mjs';
import {durations,clamp,smooth,tau} from './behaviour.mjs';

const {sin,cos,max,min,abs,PI}=Math;
export const sides=[['L',1],['R',-1]];

export function cues(l,dt,input){
  const age=l.sceneTime;
  const t=l.time,action=l.action;
  const duration=durations[action];
  const a=(key,rise=.65,fall=.72)=>key===action?smooth(l.age/rise)*smooth((duration-l.age)/fall):0;
  const c={t,age,action,dt,smoothness:clamp(input.smoothness??1,.75,1.52),expression:input.expression||'',progress:clamp(age/duration),
    wave:a('wave',.81,.93),wink:a('wink',.41,.63),dance:a('dance',.76,.83),
    bow:a('bow',1.22,1.37),heart:a('heart',1.07,1.03),listen:a('listen'),
    brush:a('hair',1.14,1.28),giggle:a('giggle',.78,.76),think:a('ponder',1.19,1.12),
    bat:a('bat',1.36,1.29),book:a('book',1.32,1.14),keys:a('keys',.9,.95),
    stretch:a('stretch',1.57,1.74),walk:a('walk',.84,.89),sit:a('sit',1.54,1.38),
    surprise:a('surprise',.31,1.02),pout:a('pout',.94,.97),yawn:a('yawn',1.18,1.51),
    royal:a('royal',1.21,.97),curtsy:a('curtsy',1.46,1.37),wind:clamp(input.wind||0,-2,2)
  };
  activity(c,a);
  c.sit=max(c.sit,c.rest);
  const seatedCycle=(age+2.7)%34.8;
  c.onEdge=!!input.edge;
  if(c.sit>.97&&input.edge&&l.behaviour?.mode!=='manual'){
    const scene=(start,end)=>smooth((seatedCycle-start)/1.31)*smooth((end-seatedCycle)/1.19);
    c.book=scene(7.7,18.3);
    c.brush=scene(23.8,28.7);
    c.wink=scene(29.5,32.4);
    c.onEdgeTime=seatedCycle;
  }
  c.held=l.spring('held',input.held?1:0,dt,110,15);
  c.listen=max(c.listen,l.spring('attentive',input.listening?1:0,dt,72,13));
  c.touch=l.spring('over',input.hover?1:0,dt,88,16);
  const focus=c.focus=l.attention.tick(dt,input);
  c.gazeX=l.spring('gaze-x',focus.turn,dt,235,24,1);
  c.gazeY=l.spring('gaze-y',focus.tilt,dt,225,24,1);
  c.breath=sin(t*tau/3.51);
  c.slow=sin(t*.94);
  c.weight=sin(t*.72+.5);
  l.phase+=dt*tau*(input.music&&input.tempo?clamp(input.tempo/120,.55,1.53):.89);
  c.beat=sin(l.phase);
  c.bar=cos(l.phase);
  c.pulse=l.spring('peak',clamp(input.beat||0),dt,207,18,1);
  const section=age%9.6;
  c.danceLift=c.dance*smooth((section-1.21)/.78)*smooth((4.04-section)/.77);
  c.danceSweep=c.dance*smooth((section-3.59)/.76)*smooth((6.93-section)/.74);
  c.danceFinish=c.dance*smooth((section-6.64)/.81)*smooth((9.45-section)/.86);
  c.spin=action==='turn'?tau*smooth(c.progress):0;
  c.spin+=c.dance*(.26*sin(l.phase*.5)+.57*c.danceSweep*sin(2.14*section));
  c.spin+=c.sit*(input.edge?.21:.35)+c.book*.17-c.royal*.22+c.held*.16*sin(4*t);
  // One outward pass and one return. Feet and the outer desktop window use the same phase.
  const leg=smooth((age-.52)/2.93)-smooth((age-4.12)/2.93);
  c.travel=c.walk*leg;
  c.direction=(input.direction===-1?-1:1);
  c.stride=sin(age*tau*1.14);
  c.walk*=1-.86*smooth((age-3.36)/.39)*smooth((4.25-age)/.43);
  c.step=c.walk*c.stride;
  c.spin+=a('walk',.71,.78)*c.direction*(1.12-2.24*smooth((age-3.38)/.82));
  musicPose(l,c,a,input);
  c.speech=input.speech;
  const voice=typeof input.speech==='number'?input.speech:input.speech?.open||0;
  const preview=a('talk')*(.47+.36*sin(t*16.36)+.12*sin(t*28));
  c.open=l.spring('speaking',max(voice,preview),dt,670,39,1);
  c.talk=l.spring('talking',max((input.speaking||voice>.05)?1:0,a('talk')),dt,76,15,1);
  c.dip=c.curtsy*(.77+.23*sin(age*2.36+1.66));
  const readingAge=c.onEdge&&c.book?c.onEdgeTime-7.7:age;
  c.read=c.book*(1-smooth((readingAge-6.55)/.71)*smooth((8.75-readingAge)/.69));
  c.page=smooth((readingAge-3.56)/1.15);
  c.pageTurn=c.book*sin(c.page*PI);
  c.laugh=c.giggle*(.6+.4*sin(age*14.7));
  c.nap=c.yawn*smooth((age-1.11)/.66)*smooth((4.26-age)/.9);
  c.idle=1-max(c.play,c.wave,c.heart,c.dance,c.think,c.sit,c.book,c.walk,c.stretch,c.bat,c.giggle,c.royal,c.pout,c.keys,c.surprise,c.yawn,c.bow,c.curtsy,c.held,c.brush,c.talk);
  c.strut=c.idle*smooth(.42+.68*sin(t*.71+.74));
  c.scowl=c.pout*(.64+.32*sin(age*1.88));
  c.catch=smooth((age-2.89)/1.33)*smooth((6.4-age)/.72);
  c.pet=c.bat*smooth((age-3.34)/1.04)*smooth((6.49-age)/.85);
  c.flit=age*2.12;
  c.batX=.43*cos(c.flit-.29);
  c.batY=1.38+.146*sin(c.flit+.54)+.026*sin(7.21*age);
  c.batZ=.16+.131*cos(c.flit+.81);
  c.gazeHold=max(c.observe,c.read,c.keys,c.bat,c.nap,c.think*.86,c.pout*.62);
  c.saccade=.32*sin(1.61*t+.48)+.18*sin(2.94*t);
  return c;
}

export function torso(l,c,input){
  const m=l.model,pose=m.rotate;
  const {t,age,slow,weight,beat,bar,breath,held,wind}=c;
  const glance=(1-c.gazeHold);
  const roll=c.extraRoll+.054*slow+.039+.12*beat*c.dance-.091*c.wave+.086*c.wink+.064*c.strut+.11*c.listen+
    .142*c.think-.077*c.giggle-.066*c.pout+.102*c.sit+.081*c.brush-.058*c.book-.038*c.walk*c.stride-.11*wind*held;
  c.twist=c.extraYaw-.079+.088*cos(t*.83)+c.dance*.43*bar-.11*c.wave+.19*c.strut-.24*c.pout+
    .17*c.book-.23*c.royal-.22*c.brush+.16*c.step+.1*c.talk*sin(t*1.96)+.08*c.sit*slow;
  const hipX=(c.grooveX||0)+.011-.031*weight-.055*c.dance*beat-.024*c.royal+.028*c.strut+.03*c.pout+.019*c.walk*cos(age*7.16)+.041*held*wind;
  const hipY=(c.grooveY||0)+.009+.005*(1+sin(t*1.69))+.035*c.dance*bar*bar+.014*c.dance*c.pulse+.025*c.bow+
    .093*c.dip+.139*c.sit+.02*c.walk*(1-c.stride*c.stride)-.014*c.stretch-.032*held;
  const hipZ=(c.grooveZ||0)+.021*c.dance*bar-.038*c.dip-.061*c.bow-.031*c.sit;
  pose('Master',0,c.spin,0);
  const hips=m.bones.Hips;
  hips.node.position.copy(hips.position);
  hips.node.position.x+=hipX;hips.node.position.y-=hipY;hips.node.position.z+=hipZ;
  const pelvisTilt=-.029+roll*.23+.024*weight;
  const pelvisPitch=.018-.038*c.sit;
  pose('Hips',pelvisPitch,.27*c.twist,pelvisTilt);
  const spine=(c.grooveBend||0)+.29*c.bow+.12*c.dip-.029-.016*breath+.061*c.keys+.039*c.giggle-.068*c.stretch+.035*c.sit;
  const chest=.204*c.bow-.027*breath-.04*c.open+.079*c.giggle+.043*c.laugh+.038*c.listen+.064*c.read-.079*c.yawn-.091*c.surprise;
  const chestRoll=.017+roll*.41-.014*weight-.073*c.strut+.049*c.stretch*sin(age*2.1);
  const spineRoll=.042+roll*.36-.046*c.think-.08*c.sit;
  pose('Spine',spine,.31*c.twist,spineRoll);
  pose('Chest',chest,.42*c.twist,chestRoll);
  pose('Neck',.083*c.bow+.012*breath,-.11*c.twist,-.041-.014*weight);
  const headTilt=c.extraTilt+c.focus.side*(.051*c.focus.emphasis-.077*c.focus.release)*glance+.052*slow+.153*c.listen-.191*c.wink-.123*c.wave+.121*c.heart+.021-.119*c.dance*beat-
     .216*c.think+.124*c.brush-.131*c.giggle-.128*c.pout+.096*c.book+.111*c.yawn+.104*c.touch-.15*c.surprise+.057*c.talk*cos(t*3.06)+.097*c.sit*sin(age*1.17);
  let batAim=(1-c.catch)*c.batX+c.catch*.351;
  const headTurn=c.extraTurn+(.339*c.gazeX+.084+.104*cos(t*.92)+.047*c.saccade)*glance-.77*c.twist-
    .18*c.wave+.18*c.think-.35*c.pout+.14*c.brush-.135*c.royal-.089*c.sit+.081*c.read*sin(age*2.52)+.088*c.keys*sin(age*1.96)+
    c.bat*(1.28*batAim)-.19*c.step+.086*c.giggle;
  const bend=c.extraBend+c.focus.nod*glance+.219*c.bow+.045*c.listen+.035*breath-.183*c.gazeY*glance+.023*cos(t*1.77)+.065*c.talk*cos(t*6.92)-
    .12*c.royal+.178*c.dip+.324*c.read+.183*c.keys+.22*c.giggle-.111*c.surprise-.164*c.stretch-.26*c.nap-.104*c.think-
    .074*c.pout+.143*c.brush+.071*c.dance*sin(2*l.phase)+c.bat*(.24*c.catch+.11*sin(c.flit+1.92))+.064*c.sit*sin(1.62*age);
  pose('Head',bend,headTurn,headTilt);
  c.bend=pelvisPitch+spine+chest+.083*c.bow+.012*breath+bend;
  c.roll=pelvisTilt+chestRoll+spineRoll-.041-.014*weight+headTilt;
  c.headTurn=headTurn;
  c.eyeX=clamp(-.661*c.flowerLook+c.butterfly*(-.57+c.launch*(.57+.774*cos(1.34*c.glide-1.89)))+.65*c.kit-.73*c.clock+.61*c.letter*sin(3.81*age)+(c.focus.eyeX+.21*c.saccade)*glance+c.read*.91*sin(2.58*age)+.34*c.keys*sin(1.94*age)+c.bat*batAim*1.93+.49*c.think-.63*c.pout,-1,1);
  c.eyeY=clamp(-.71*c.flowerLook+c.butterfly*(-.53+c.launch*(.51+.422*sin(2.68*c.glide+.44)))-.67*c.observe+.61*c.present+.47*c.sip+c.focus.eyeY*glance+.094*cos(t*1.85)-.89*c.read-.82*c.keys+.54*c.think-.59*c.pet,-1,1);
}

export function face(l,c,dt){
  const {t,age}=c,model=l.model;
  const blink=c.focus.blink*(1-c.peace*smooth(1-abs(age-2.37)/1.167))*(1-c.wink);
  const expression=c.expression;
  const talk=expression?0:clamp(c.open);
  const round=clamp(l.spring('round',c.speech?.round??.25*(.5+.5*cos(t*25.03)),dt,620,43,1));
  const ee=clamp(l.spring('spread',c.speech?.spread??.19*(.5+.5*sin(t*16.8)),dt,620,43,1));
  const oh=round/max(1,round+ee),spread=ee/max(1,round+ee);
  // Separate palettes for eyelids and mouth allow a smile or an angry brow during speech.
  const mood=l.mood?.name||'';
  const power=l.mood?smooth((l.mood.end-t)/.8)*smooth((t-l.mood.start)/.41):0;
  const accent=name=>mood===name?power:0;
  const soft=c.idle*(.084+.081*sin(.91*t))+c.strut*.106;
  let smile=max(c.extraSmile,c.heart,.88*c.danceFinish,.95*c.giggle,.93*c.stretch,c.dance*smooth((c.beat-.41)/.48)*.74,.94*c.pet,accent('happy')*.72);
  let anger=max(c.scowl,accent('angry')*.84);
  let wonder=max(c.peek*c.reveal*.62,c.focus.emphasis*.46,c.surprise,c.listen*.51,c.touch*.19,c.held*.8,accent('surprise')*.74,c.bat*(1-c.catch)*.47);
  let worry=max(c.yawn*.6,c.think*.63,c.pout*(1-c.scowl),accent('sad'));
  let sly=max(c.musicSly||0,.78*c.parasol,.6*c.salute,.51*c.present,c.royal*.88,c.wink*.74,c.brush*.56,c.wave*.42,c.sit*(.48+.38*sin(1.4*age)),soft,c.talk*.43,accent('sly')*.91);
  let narrow=max(.39*c.tea,.45*c.clock,.309*c.arcade,.132+.076*sin(.97*t),.269*c.focusPose,.55*c.bow,.57*c.read,.43*c.keys,.37*c.sit*cos(age*1.72),.77*c.royal,.57*c.pout,.51*c.dip,.75*c.nap,0);
  l.blush=l.spring('blush',clamp(max(.72*c.bloom,.47*c.butterfly,.67*c.focusPose,.78*c.peace,.76*c.paws,c.peek*c.reveal,c.shy,.74*c.heart,.62*c.giggle,.46*c.pout,.51*c.touch,.61*c.kit,.57*accent('happy'))),dt,26,9);
  let shut=max(c.musicEyes||0,c.rest,.927*c.sip,blink,c.nap*.99,c.bow*.97,c.dip*.79);
  let wink=clamp(c.peace*smooth(1-abs(age-2.37)/1.07)+c.salute*smooth(1-abs(age-1.83)/.52)+c.wink+.85*c.wave*smooth(1-abs(age-1.91)/.39));
  if(expression){
    smile=expression==='joy'?1:0;
    anger=0;wonder=expression==='wonder'?.99:expression==='bright'?.21:0;
    worry=expression==='shy'?.58:0;
    sly=expression==='sly'?.87:0;
    narrow=expression==='sly'?.63:0;
    shut=expression==='dream'?1:0;
    wink=expression==='wink'?1:0;
    c.eyeX=.1;c.eyeY=expression==='shy'?-.61:.02;
    l.blush=expression==='shy'?1:expression==='dream'?.25:.63;
  }
  const closedHappy=smooth((smile-.19)/.55);
  for(const [lr,s] of sides){
    const closed=max(shut,s>0?wink:0)*(1-closedHappy);
    const rest=max(0,1-closedHappy-closed);
    const denom=max(1,sly+narrow+anger+worry+wonder);
    for(const obj of l.eyes[lr]){
      const v=obj.morphTargetInfluences,d=obj.morphTargetDictionary;
      const set=(key,amount)=>{if(d[key]!==undefined)v[d[key]]=clamp(amount)};
      set('Joy',closedHappy);
      set('Blink.'+lr,closed);
      set('Narrow',narrow*rest/denom);
      set('Surprise',wonder*rest/denom);
      set('Worry',worry*rest/denom);
      set('Angry',anger*rest/denom);
      set('Sly',(sly+max(0,s*c.focus.side)*c.focus.release*.37)*rest/denom);
    }
    const scale=rest*(1-.59*narrow);
    model.rotate('Gaze.'+lr,-.063*c.eyeY*scale,.087*c.eyeX*scale,0);
  }
  const weights={
    Joy:max(smile,.49*c.wave,.53*c.dance),
    Narrow:narrow*.43,
    Grin:max(.247*c.focusPose,c.bloom*.77*c.offer,c.butterfly*.61,c.peace*.83,c.paws*.69,c.peek*c.reveal*.94,.091*c.idle,c.focus.release*.54,(c.performance||0)*.62,c.wave*.67,c.touch*.38,c.heart*.61,c.sit*.48,c.brush*.44,accent('happy')),
    Surprise:max(c.surprise,c.held*.61,accent('surprise')),
    Sly:sly,
    Angry:anger*.52,
    Worry:max(worry*.69,c.action==='melancholy'?.31*(c.performance||0):0),
    Pout:max(c.pout*.88,c.think*.34),
    Laugh:max(c.nap,c.giggle*(.62+c.laugh*.67),.39*c.stretch),
    Sleep:max(c.rest,c.sip,c.bow*.9,c.read,c.keys*.7),
  };
  if(expression){
    for(const k in weights)weights[k]=0;
    Object.assign(weights,({joy:{Joy:.64,Laugh:.41},bright:{Grin:.85,Joy:.15},wink:{Grin:.9,Sly:.1},
      shy:{Worry:.18,Joy:.29},sly:{Grin:.26,Sly:.86},wonder:{Surprise:.92},dream:{Sleep:1}})[expression]);
  }
  const total=max(1,Object.values(weights).reduce((a,b)=>a+b,0));
  const mouth=l.mouth;
  const write=(key,value)=>{const index=mouth.morphTargetDictionary[key];if(index!==undefined)mouth.morphTargetInfluences[index]=clamp(value)};
  for(const k in weights)write(k,weights[k]*(1-talk)/total);
  model.expression('Jaw',expression?(expression==='wonder'?.55:smile*.2):clamp(talk*(1-.38*spread)+.76*c.nap+.38*c.giggle+.63*c.surprise));
  model.expression('Cheeks',expression?clamp(smile+l.blush*.4):clamp(closedHappy+.52*sly+.59*c.pout));
  write('AA',talk*(1-oh-spread));write('EE',talk*spread);write('OH',talk*oh);
}

