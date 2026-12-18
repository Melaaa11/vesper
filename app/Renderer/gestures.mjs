import {clamp,smooth,tau} from './behaviour.mjs';
import {activityArms,activityProps,toys} from './repertoire.mjs';
import {sides} from './acting.mjs';

const {sin,cos,max,min,abs,PI}=Math;
export const propBones=['Folio','Noctis','Console','Throne','Locket',...toys];
export const scaledBones=[...propBones,'KitEyeL','KitEyeR'];
export const movedBones=['Hips',...propBones,'TapL','TapR'];
const minScale=.00001;

export function props(l,c,input){
  const m=l.model,pose=m.rotate;
  const {age,t,flit}=c;
  function place(id,weight,x,y,z,rx,ry,rz){
    const node=m.bones[id].node;
    node.scale.setScalar(max(minScale,weight));
    node.position.set(x,y,z);
    pose(id,rx,ry,rz);
  }
  activityProps(l,c,place);
  const gift=smooth((c.heart-.18)/.77);
  place('Locket',gift*(.971+.054*sin(t*8.15)),.023*sin(2.46*t)*gift,1.176+.046*gift+.017*sin(4.16*t),.314,0,.55*sin(t*2.13),.139*cos(t*2.93));
  c.bookY=1.062-.137*c.sit+.009*sin(2.2*age)+.008*c.read;
  c.bookZ=.324-.014*c.read+.017*c.sit;
  c.bookX=-.032+.023*sin(age*.76);
  const showBook=smooth((c.book-.16)/.82);
  place('Folio',showBook,c.bookX,c.bookY-.135*(1-showBook),c.bookZ,.59+.067*sin(1.7*age),-.106+.095*sin(age*1.25),.049*sin(age*1.92));
  pose('Leaf',0,c.book*(.073+2.52*c.page),0);
  c.keysY=1.008+.004*sin(t*4.11);
  c.tap=sin(t*12.01);
  const showKeys=smooth((c.keys-.08)/.92);
  place('Console',showKeys,.013,c.keysY-.131*(1-showKeys),.303,.35,-.054,.031*sin(t*.94));
  for(const [lr,s] of sides){
    const key=m.bones['Tap'+lr];
    key.node.position.copy(key.position);
    key.node.position.y-=.0058*max(0,s*c.tap)*c.keys;
  }
  const fade=smooth((c.bat-.06)/.83);
  c.catchX=.314+.032*cos(age*2.35);
  c.catchY=1.189+.025*sin(2.38*age);
  c.catchZ=.284+.014*sin(1.94*age);
  const flap=sin(28.7*t)*(1-c.catch*.76);
  const touch=c.catch;
  const batX=c.batX*(1-touch)+touch*c.catchX;
  const batY=c.batY*(1-touch)+(c.catchY+.045)*touch;
  const batZ=c.batZ*(1-touch)+touch*c.catchZ;
  place('Noctis',fade,batX,batY+.006*flap,batZ,.1+.064*flap,-.668*sin(flit)*(1-touch)-.42*touch,.153*cos(flit)+.072*sin(t*6.23));
  for(const [lr,s] of sides)pose('Flutter.'+lr,.23*flap,0,s*(.29+flap*.81-.34*touch));
  const perch=smooth((c.sit-.042)/.72)*(input.edge?0:1);
  place('Throne',perch,0,.604-.18*(1-perch)+.003*sin(1.7*t),.013,0,0,.024*sin(1.69*t));
  m.expression('Seated',smooth(c.sit));
  for(const [lr,s] of sides){
    const grip=c.curtsy*(.91+.079*sin(3.11*age+s))+.17*c.dance*max(0,s*c.beat);
    m.expression('Gather.'+lr,clamp(grip));
    const armHigh=max(c.focusPose,c.paws,c.peek,.69*c.shy,.42*c.heart,.53*c.giggle,.51*c.book,.73*c.applause,.47*c.keys,
      .68*c.kit,.45*c.tea,.41*c.stretch,.4*c.surprise,.36*c.arcade,.95*c.parasol,.68*c.butterfly,.72*c.bloom,.37*(c.performance||0),
      s>0?max(c.hurry,.61*c.brush,.37*c.bat):max(c.peace,.68*c.wave,.53*c.salute,.41*c.yawn));
    m.expression('SleeveSlide.'+lr,clamp(l.spring('sleeve'+lr,armHigh,c.dt,141,16,1)));
  }
  l.seat=c.sit;
  l.travel=c.travel;
  l.step=c.step;
}

export function limbs(l,c,input){
  const m=l.model,pose=m.rotate;
  const {age,t,slow,beat,bar,weight,breath}=c;
  const anchor=l.limbs.local('Head');
  l.limbs.frame++;
  for(const [lr,s] of sides){
    const left=s>0?1:0,right=1-left;
    const wave=c.wave*right;
    const dance=c.dance*(.5+.5*beat*s);
    const lag=l.spring('lift'+lr,wave,c.dt,91,17);
    const lift=.081*dance+.077*wave+.061*c.heart+.076*c.stretch+.045*c.surprise;
    const drift=.058*sin(t*1.55+s);
    pose('Shoulder.'+lr,.011*breath,.025*s,s*(lift+.016*breath));
    pose('Arm.'+lr,-.069+.06*wave-.12*dance-.42*c.bow+.29*s*c.step,
      s*(.098-.65*wave+.063*slow-.18*dance),s*(.074+.046*s+drift+wave*.84+dance*.87+.28*c.held));
    pose('Forearm.'+lr,-.119+.11*lag-.19*dance+s*.073*breath-.14*abs(c.step),
      s*(.09+.12*lag),s*(-.113+.054*slow+lag*(1.98+.29*sin(t*8.81))+dance*.63));
    pose('Hand.'+lr,.13-lag*.24+.062*sin(t*2.7),s*(.33-.28*lag),s*(-.054+.068*slow+lag*.21*sin(t*8.7-.41)));
    let curl=.22,fingers=0,request=0;
    function reach(amount,at,pole,dir,normal,fold=.16,spread=0){
      request++;
      if(amount<=.0001)return;
      l.limbs.hand(lr,clamp(amount),at,pole,dir,normal,request);
      curl+=(fold-curl)*amount;
      fingers+=(spread-fingers)*amount;
    }
    const cheer=(.5+.5*beat*s);
    reach(c.danceLift,[s*(.226+.075*bar),1.316+.148*cheer,.195+.051*bar],
      [s*.51,1.176,.071],[-s*.52,.91,.26],[0,-.17,-1],.12,.71);
    reach(c.danceSweep,[s*(.323+.128*cheer),1.142+s*.131*bar,.239-.127*cheer],
      [s*.43,1.014,.042],[s*.73,.43+.62*s*bar,.48],[0,-.91,.37],.16,.41);
    reach(c.danceFinish,[s*.126+.051*bar,1.172+.039*beat,.247],
      [s*.42,.996,.128],[-s*.61,.91,.159],[.02,.16,-1],.14,.46);
    const hip=max(c.peace*left,c.hurry*right,c.strut*left,c.pout*.34,c.royal*right,c.wink*left,c.wave*left*.91,c.brush*right*.85,c.bat*right*.86,c.think*left*.77,c.giggle*left*.86);
    const anchorHip=m.bones.Hips.node.position;
    reach(hip,[anchorHip.x+s*.159,anchorHip.y+.157,m.city?.177:.119],[s*.52,1.027,-.13],[-s*.73,-.84,.12],[s*.24,.03,1],.21);
    reach(c.bow,[s*.057,.893,.213],[s*.38,.86,.06],[-s*.91,-.76,.11],[s*.24,.01,1],.15);
    reach(c.curtsy,[s*.338,.799-.082*c.dip,.141],[s*.46,.944,-.014],[-s*.43,-.97,.13],[s*.46,0,.85],.28);
    reach(c.heart,[s*(.113+.018*sin(3.21*age)),1.113+.012*sin(4.16*t),.264],[s*.44,.958,.14],[-s*.81,.38,.61],[.06,-.88,.21],.18,.27);
    reach(c.giggle*right,[anchor.x-.117,anchor.y-.057,anchor.z+.16],[-.38,.981,.29],[.81,.69,-.19],[-.39,.14,1],.18);
    reach(c.yawn*right,[anchor.x-.084,anchor.y-.093,anchor.z+.162],[-.36,.975,.22],[.56,.84,-.09],[0,.12,1],.38);
    reach(c.think*right,[anchor.x-.108,anchor.y-.093,anchor.z+.143],[-.31,1.003,.25],[.67,.81,-.12],[-.54,0,1],.57);
    const brushing=smooth(((c.onEdge?c.onEdgeTime-23.8:age)-.96)/2.16);
    reach(c.brush*left,[anchor.x+.163+.047*brushing,anchor.y+.021-.183*brushing,anchor.z+.104-.091*brushing],
       [.44,1.04,.29],[-.38-.12*brushing,.97,.081],[.32,.08,1],.14,.6);
    reach(c.listen*left,[anchor.x+.173,anchor.y+.021,anchor.z+.092],[.43,.973,.13],[-.19,.97,.061],[.65,.04,1],.15,.42);
    reach(c.stretch,[s*(.205+.087*sin(age*1.74))+.054*sin(2.13*age),1.558+.019*s*cos(age*1.71),.124],
      [s*.52,1.351,.026],[-s*(.26+.54*cos(1.82*age)),.98,-.21],[0,.01,-1],.09,.86);
    reach(c.surprise,[s*.202,1.249+.033*sin(t*5.73+s),.297],[s*.43,.897,.061],[-s*.39,.95,.12],[s*.057,.21,-1],.05,.96);
    reach(c.royal*left,[.31+.048*cos(2.31*age),1.132+.065*sin(age*1.59),.274],[.417,.945,.131],
      [.721,.27+.31*cos(age*2.31),.83],[0,-1,.21],.21,.37);
    reach(c.pout,[-s*.053,1.039+s*.055,.184+s*.023],[s*.39,.95,.056],[-s*.96,.14,-.12],[0,-.17,1],.41);
    reach(c.book,[c.bookX+s*.181,c.bookY-.093+.02*s+.01*c.pageTurn,c.bookZ-.051],[s*.37,.949,.08],
      [-s*.63,.59,.65],[s*.71,-.54,-.27],.45);
    reach(c.pageTurn*left,[c.bookX+.072-.153*c.page,c.bookY+.006,c.bookZ-.139],[.39,.972,.023],
      [-.63,.69,.32],[.56,.14,.7],.31);
    const tap=c.tap*s;
    reach(c.keys,[.01+s*(.088+.021*cos(age*4.78+s)),c.keysY+.111-.02*tap,.22+.023*sin(4.7*t+s)],
      [s*.37,.937,.091],[s*.07,-.32-.19*tap,.92],[0,.94,.33],.26,.27);
    reach(c.bat*left,[c.catchX-.052,c.catchY-.028,c.catchZ-.054],[.49,.914,.17],
      [.62,.176+.076*cos(age*2.8),.8],[.16,-1,.18],.099,.58);
    reach(c.sit*(1-max(c.book,c.brush*left)),[s*.17,.835+.008*s*cos(age*2.17),.24],[s*.39,.748,.073],[-s*.69,-.447,.88],[0,.91,.2],.106);
    activityArms(c,s,anchor,reach);
    if(c.routine){
      const h=c.routine.hands[s];
      const shoulder=l.limbs.local('Arm'+lr);
      h.pole[2]=shoulder.z-.076;
      h.pole[1]=Math.min(shoulder.y-.128,h.pole[1]);
      const dz=h.pos[2]-shoulder.z;
      h.pos[2]=shoulder.z+.163+.5*(dz-.163+Math.sqrt((dz-.163)**2+.0025));
      reach(c.routine.amount,h.pos,h.pole,h.point,h.normal,h.curl,h.spread);
    }
    // The wrist targets stay relative to the moving face. The two folded
    // fingers in the V pose have a separate curl curve below.
    const peace=c.peace*right;
    reach(peace,[anchor.x-.158+.012*sin(t*3.47),anchor.y-.006,anchor.z+.189],
      [-.391,.999,.198],[-.177,.974,.128],[0,0,-1],.13,.91);
    const pointBeat=.022*cos(age*5.61+s*.34)*c.indicate;
    reach(c.focusPose,[anchor.x+s*(.311-.019*c.indicate+pointBeat*.58),anchor.y+.091+.035*c.indicate+s*.007+.013*cos(age*3.79+s),anchor.z+.142+.026*sin(age*2.15+s)],
      [s*.51,1.186,.088],[-s*.98,.113+.157*sin(age*3.51+s*.22),-.09],[s*.07,.826,.482],.678,.04);
    reach(c.paws,[anchor.x+s*(.144+.013*s*c.pawBeat),anchor.y-.104+.046*s*c.pawBeat,anchor.z+.232+.031*s*c.pawBeat],
      [s*.341,.929,.067],[-s*.311,.926-.482*s*c.pawBeat,.814],[0,.8,-.4],.619,.105);
    const reveal=c.reveal;
    reach(c.peek,[anchor.x+s*(.091+.117*reveal),anchor.y+.008-.029*reveal,anchor.z+.193+.034*reveal],
      [s*.34,.958,.123],[s*(-.437+.731*reveal),.94,.102],[s*.14,.06,1],.082,.071+.83*reveal);
    reach(c.hurry*left,[.321-.039*c.call,1.193+.036*c.call,.265-.034*c.call],
      [.44,.941,.116],[-.216,.82,.59-.91*c.call],[.04,-.23,-.83],.089+.596*c.call,.17);
    const sway=c.talk*(.51+.43*s*sin(t*2.31))*c.idle;
    const free=max(0,1-max(c.play,c.wave,c.book,c.sit,c.keys,c.giggle,c.bat,c.royal,c.brush,c.stretch,c.dance,c.think,c.curtsy,c.walk,c.bow,c.heart,c.listen,c.pout,c.surprise,c.yawn,c.held));
    reach(max(sway,c.talk*free*(.58+.39*s*sin(2.72*t))),[s*(.212+.045*sin(t*3.13)),1.035+.067*cos(t*3.64+s),.247],[s*.44,.891,.037],
       [s*.58,.56+.42*sin(t*3.69),.71],[s*.04,-.79,.27],.15,.38);
    for(let f=0;f<4;f++){
      for(let k=0;k<3;k++){
        const fingerTap=c.arcade*(f===0?.098:.012)*sin(t*16.32+s*2.83)+c.keys*.196*sin(t*14.37+s*1.31+f*1.84+k*.24);
        const point=f===0?max(c.focusPose,c.think*right*.73,(c.routine?.hands[s]?.pointing||0)*(c.performance||0)):0;
        let fold=clamp((curl+.056*(f-1.6)+.036*sin(t*2.81+f*.42)+fingerTap)*(1-.91*lag)*(1-point),-.17,.83);
        fold=fold*(1-peace)+peace*(f<2?.026:.918);
        if(c.focusPose>0)fold=fold*(1-c.focusPose)+c.focusPose*(f===0?(k===2?.072:-.029):(.773-.033*f));
        const salute=s*peace*(k===0?(f===0?-.218:f===1?.26:0):0);
        const heart=c.heart*(f===0?.19:k===0?.074:.02);
        pose('Finger.'+lr+'.'+f+'.'+k,fold*(k===1?1.29:.81),s*heart,
          salute+s*(f-1.5)*(.014+.052*lag+.046*fingers));
      }
    }
    pose('Thumb.'+lr,.083+.424*peace-.29*c.heart+c.arcade*(.26+.14*s*c.tapGame),s*(.072+.34*c.heart),s*(.086-.28*wave-.24*fingers+.186*c.focusPose+.257*peace));
    pose('ThumbTip.'+lr,.078+.24*curl,0,s*.14);
    // Flat planted feet, a heel-to-toe stride and a separate freely swinging seated pose.
    const walk=c.walk,phase=age*tau*1.14+(s<0?PI:0);
    const kick=max(0,cos(phase));
    const stride=sin(phase);
    const footUp=walk*kick*.089;
    const footFwd=walk*stride*.147;
    const shift=c.strut*s*.013;
    const swingFoot=c.dance*max(0,s*beat);
    const bob=.103*c.peace*left+.028*c.paws*max(0,s*c.pawBeat)+swingFoot*(.057+.026*c.danceLift)+c.held*(.073+.043*sin(t*4.65+s));
    const sitSwing=sin(age*3.81+s*1.29);
    pose('UpperLeg.'+lr,-1.364+.029*s+.019*sin(2.31*age+s),-.088*s,-s*.019);
    pose('LowerLeg.'+lr,1.39+.32*sitSwing+.039*s,0,-.037*s);
    pose('Foot.'+lr,.23-.219*sitSwing,.144*s,.043*s*cos(4.31*age));
    const px=s*(.067+.02*c.dance+.089*swingFoot-.014*c.curtsy)+shift-.018*c.royal*right;
    const pz=-.009-.193*c.peace*left+.037*s+.045*s*c.strut+.039*c.royal*left+footFwd+.098*swingFoot-.103*c.curtsy*left+.08*c.held*s;
    const ankle=.521*c.peace*left+walk*(-.21*stride+.14*kick)-.27*swingFoot+.13*c.curtsy*left+.114*c.stretch+.31*c.held;
    const support=walk*(1-kick)*max(.149*ankle,-.061*ankle,0);
    const y=.0925+support+footUp+bob+.018*c.curtsy*left+.019*c.stretch;
    const pos=[px,y,pz],rotation=[ankle,.167*s-.032*c.twist+.084*c.dance*s,.029*c.held*s];
    if(c.routine){
      const f=c.routine.feet[s],w=c.routine.amount;
      for(let j=0;j<3;j++){
        pos[j]+=(f[j]+(j===1?.0925:0)-pos[j])*w;
        rotation[j]+=(f[j+3]-rotation[j])*w;
      }
    }
    l.limbs.leg(lr,1-c.sit,pos,[s*.152,.44,.68],rotation);
  }
}


