import {clamp,smooth} from './behaviour.mjs';
import {Vector3} from '../Vendor/three/build/three.module.js';

const {sin,cos,max,abs,PI}=Math;
const box=(t,a,b,d=.69)=>smooth((t-a)/d)*smooth((b-t)/d);
const mix=(a,b,t)=>a+(b-a)*t;
export const toys=['Teacup','Saucer','Gamepad','Parasol','Mallow','Letter','Pocket','Bouquet','Faerie0','Faerie1','Faerie2'];
export function activity(c,a){
  const u=c.age,t=c.t;
  c.bloom=a('bloom',1.332,1.52);c.offer=box(u,3.54,8.35,1.31);
  c.butterfly=a('butterfly',1.057,1.18);c.launch=box(u,2.77,9.28,1.86);
  c.glide=u-3.04;
  c.flowerLook=c.bloom*box(u,1.08,4.84,1.16);
  c.floating=c.butterfly*c.launch;
  c.focusPose=a('focus',1.25,1.42);
  c.indicate=box(u,1.22,4.59,.884);
  c.peace=a('peace',.842,1.076);
  c.paws=a('paws',.961,1.07);
  c.peek=a('peek',1.04,1.32);
  c.hurry=a('hurry',.94,.97);
  c.reveal=box(u,2.09,5.51,.644);
  c.pawBeat=sin(5.831*u+.417);
  c.call=.5+.5*cos(u*6.529);
  c.tea=a('tea',1.33,1.31);
  c.arcade=a('arcade',1.04,1.16);
  c.parasol=a('parasol',1.41,1.58);
  c.kit=a('kitten',1.51,1.43);
  c.letter=a('letter',1.1,1.07);
  c.clock=a('clock',1.19,1.32);
  c.shy=a('shy',.86,1.14);
  c.applause=a('applause',.83,1.05);
  c.rest=a('sleep',1.71,1.86);
  c.salute=a('salute',.76,.98);
  c.sip=c.tea*box(u,2.1,6.42,1.46);
  c.snuggle=c.kit*box(u,2.28,7.53,1.23);
  c.stroke=(.5+.5*sin(u*3.79));
  c.victory=c.arcade*box(u,5.68,7.87,.57);
  c.tapGame=sin(t*16.72);
  c.present=c.letter*box(u,3.8,7.4,1.33);
  c.clap=c.applause*(.5+.5*cos(u*13.8));
  c.observe=max(c.tea,c.arcade,c.kit,c.letter,c.clock,c.rest);
  c.play=max(c.focusPose,c.bloom,c.butterfly,c.peace,c.paws,c.peek,c.hurry,c.observe,c.parasol,c.shy,c.applause,c.salute);
  c.extraRoll=.11*c.parasol-.09*c.kit+.091*c.arcade*sin(3.21*u)+.18*c.rest+.094*c.shy;
  c.extraYaw=.14*c.parasol-.086*c.kit-.144*c.letter+.086*c.arcade*sin(3*u)+.18*c.salute+.19*c.shy+.07*c.clock;
  c.extraBend=.19*c.tea-.27*c.sip+.093*c.kit+.074*c.snuggle+.089*c.shy+
    .153*c.letter-.17*c.present+.096*c.clock+.14*c.applause-.11*c.salute+
    .21*c.arcade-.42*c.victory+.034*c.parasol+.26*c.rest;
  c.extraTurn=.14*c.kit-.121*c.tea-.26*c.clock-.21*c.letter+.16*c.present-.27*c.shy+
    .2*c.arcade*cos(2.84*u)+.34*c.parasol*sin(1.37*u)-.098*c.rest;
  c.extraTilt=.091*c.kit+.14*c.clock-.061*c.tea+.071*c.victory-.18*c.shy+.29*c.rest-.21*c.salute;
  c.extraRoll+=-.159*c.peace+.137*c.paws*c.pawBeat+.057*c.peek-.071*c.hurry;
  c.extraYaw+=.262*c.peace-.196*c.paws*c.pawBeat+.15*c.reveal*c.peek-.29*c.hurry;
  c.extraBend+=-.071*c.peace+.049*c.paws*sin(11.62*u)+.178*c.peek*(1-c.reveal)-.084*c.hurry;
  c.extraTilt+=.114*c.peace+.211*c.paws*c.pawBeat-.171*c.reveal*c.peek-.112*c.hurry;
  c.extraTurn+=-.185*c.peace+.169*c.paws*c.pawBeat+.11*c.hurry;
  c.extraRoll+=c.focusPose*(-.156+.035*sin(2.62*u));
  c.extraYaw+=c.focusPose*(.058+.037*sin(2.62*u));
  c.extraTilt+=c.focusPose*(.069+.069*cos(2.02*u));
  c.extraTurn+=c.focusPose*(-.115+.091*cos(1.34*u));
  c.extraBend+=c.focusPose*(.034+.043*sin(4.28*u));
  c.extraTurn+=-.26*c.flowerLook+c.butterfly*(-.32+.81*c.launch*cos(1.34*c.glide-1.89));
  c.extraRoll+=-.074*c.bloom+.07*c.butterfly*cos(1.33*u);
  c.extraTilt+=.16*c.bloom*(1-c.offer)-.109*c.bloom*c.offer-.181*c.butterfly*cos(1.41*c.glide);
  c.extraBend+=c.bloom*(.16*(1-c.offer)-.104*c.offer)+c.butterfly*(.168-.294*c.launch);
  c.extraSmile=max(c.flowerLook*box(u,2.04,3.72,.683),c.butterfly*box(u,7.99,9.42,.61),c.victory,.76*c.applause,c.snuggle*box(u,3.91,5.69),.76*c.shy,
    c.paws*box(u,2.21,3.41,.4),c.peek*box(u,1.03,2.416,.381),c.peek*box(u,3.26,4.81,.46));
}
export function activityProps(l,c,place){
  const {age:u,t}=c,b=l.model.bones,pose=l.model.rotate;
  const show=w=>smooth((w-.12)/.86);
  const sip=c.sip;
  const mouth=b.Master.node.worldToLocal(b.Head.node.localToWorld(new Vector3(0,.035,.103)));
  c.cup=[mix(-.053+.014*sin(1.69*u),mouth.x-.002,sip),mix(1.191+.009*cos(t*2.83),mouth.y-.023,sip),
        mix(.259+.012*sin(2.02*u),mouth.z+.054,sip)];
  c.plate=[-.003+.017*sin(1.65*u),1.094+.011*cos(2.1*u)+.033*sip,.265+.011*cos(1.77*t)];
  place('Teacup',show(c.tea),...c.cup,-.41*sip,.096*sip,.047*sin(u*1.67));
  place('Saucer',show(c.tea),...c.plate,.037*sin(2.62*u),.07,.041*cos(u*1.71));
  for(let i=0;i<3;i++)pose('Aroma.'+i,.09*sin(t*4.32),.58*sin(t*1.83+i),.32*sin(t*2.24+i));
  const move=.061*sin(2.88*u),f=c.victory;
  c.pad=[move,1.033+.021*sin(4.81*t)+.225*f,.276+.033*sin(t*1.78)+.012*f];
  c.bank=.137*sin(3.54*u)+.052*sin(t*11.03);
  place('Gamepad',show(c.arcade),...c.pad,.43-.38*f,-move*1.68,c.bank);
  for(const [key,s] of [['L',1],['R',-1]]){
    pose('Stick.'+key,.27*sin(7.21*u+s),s*.17*cos(8.17*u),0);
  }
  // Wrist and canopy pivot move together. The separate ribs spin about the shaft.
  const swing=1-smooth((c.parasol-.47)/.503);
  c.handle=[.245+.013*cos(1.67*u)+swing*.071,1.287+.012*sin(2.02*u)-swing*.162,.201+.012*swing];
  l.roof=smooth((c.parasol-.025)/.79);
  const erect=smooth((c.parasol-.319)/.452);
  place('Parasol',erect,...c.handle,-.253+.021*sin(1.93*u)+swing*.385,-.089,.337+.037*sin(1.12*u)-swing*.716);
  const canopy=smooth((c.parasol-.822)/.173);
  l.model.expression('CanopyFold',(1-canopy)*smooth(c.parasol/.27));
  // Shallow arc outwards. The face follows the flowers, then finds the viewer again.
  c.flowers=[-.107*(1-c.offer)+.014*sin(u*2.35),1.012+.019*sin(u*1.98)+.111*c.offer,.249+.117*c.offer];
  place('Bouquet',show(c.bloom),...c.flowers,.069+.388*c.offer+.067*cos(t*1.97),.091*sin(2.37*u),.292*(1-c.offer)+.089*sin(2.43*u));
  for(const [side,s] of [['L',1],['R',-1]]){
    pose('SilkEnd.'+side,.138+.156*sin(4.44*u+s)+.321*c.offer,.16*sin(3.45*u),s*(.184+.092*cos(u*3.21+s)));
  }
  c.perch=[-.24+.025*cos(1.47*u),1.212+.034*sin(u*1.78)+c.launch*.041,.244+.021*cos(1.94*u)];
  for(let i=0;i<3;i++){
    const g=c.glide-i*.429,r=i===1?.49:.448,k=i===0?c.launch:1;
    const flap=sin((21.76+1.38*i)*u+1.67*i);
    const x=mix(c.perch[0]+.043,r*cos(1.34*g-1.89+i*1.83),k);
    // Each crossing follows a shallow arc below the chin, keeping the eyes visible.
    const clear=smooth((abs(x)-.067)/.168);
    const y=mix(c.perch[1]+.049,mix(1.174+.071*sin(2.06*g+i),1.304+.163*sin(2.68*g+.44+i*1.09)+.049*cos(3.3*g)+.061*i,clear),k);
    const z=mix(c.perch[2]+.086,.352+.099*sin(1.34*g-1.89+i*1.83)+.051*cos(g*3.19+i),k);
    const w=show(c.butterfly)*(i===0?1.091:(.856-.087*i)*box(u,3.46+.47*i,8.76+.53*i,1.16));
    place('Faerie'+i,w,x,y+.006*k*flap,z,-.58+.44*k+.149*sin(g*6.66),(.34+.53*k)*cos(3.3*g),-.27+.411*sin(4.36*g));
    for(const [side,s] of [['L',1],['R',-1]])pose('Fritillary'+i+'.'+side,0,s*(.42+.663*flap),s*(.101*flap));
  }
  pose('CanopyPivot',0,.82*sin(1.5*u)+.91*u,0);
  c.cat=[.145+.035*sin(1.21*u)-.087*c.snuggle,1.024+.013*sin(2.93*u)+.033*c.snuggle,.267+.018*sin(u*1.71)];
  place('Mallow',show(c.kit),...c.cat,-.034+.029*sin(u*3.65),-.141+.139*sin(2.43*u),.047*cos(u*2.49));
  pose('KitHead',-.11-.17*c.snuggle,-.38+.51*sin(u*1.86),.074+.15*cos(u*3.77));
  pose('KitTail',-.08,.49*sin(u*2.39),.11*sin(t*4.32));
  pose('KitTailEnd',.16*sin(t*4.17),-.33*sin(u*2.39-.81),.42*sin(t*2.22));
  for(const [key,s] of [['L',1],['R',-1]]){
    pose('KitEar.'+key,-.22*box(u,4.14+s*.07,4.54+s*.08,.16),.18*sin(u*2.89+s),s*(.113+.104*sin(t*4.62+s)));
    pose('Paw.'+key,-.31+.35*s*sin(4.61*u),0,s*(.16+.19*sin(3.11*u))+.25*c.snuggle);
    b['KitEye'+key].node.scale.y=max(.064,1-.94*box(u%3.03,1.41,1.78,.154)-.91*box(u,4.12,5.4,.31));
  }
  c.note=[-.059+.009*sin(u*2.2)+.066*c.present,1.162+.008*sin(u*3.17)+.038*c.present,.221+.156*c.present];
  place('Letter',show(c.letter),...c.note,.27-.2*c.present,.11*cos(u*2.77),-.05+.056*sin(t*2.64));
  c.fob=[-.256+.031*sin(2.6*u),1.237+.028*sin(u*2.1),.169+.017*cos(u*2.04)];
  place('Pocket',show(c.clock),...c.fob,.09,.19+.21*cos(u*2.5),-.089*sin(u*2.33));
  const now=(l.watchTime||0)+l.time-u;
  pose('Minute',0,0,-2*PI*((now+u)/3600%1));
  pose('Hour',0,0,-2*PI*((now+u)/43200%1));
}

export function activityArms(c,s,anchor,reach){
  const {t,age:u}=c,lo=s>0?1:0,hi=1-lo;
  let p=c.cup;
  reach(c.tea*hi,[p[0]-.147,p[1]-.027,p[2]-.032],[-.436,.974,.128],[.87,.37,.31],[-.284,.13,1],.58);
  p=c.plate;
  reach(c.tea*lo,[p[0]+.131,p[1]-.051,p[2]-.029],[.39,.94,.069],[-.91,.261,.38],[.061,-.88,.08],.14,.28);
  p=c.pad;
  reach(c.arcade,[p[0]+s*.151,p[1]-.054+c.bank*.107*s,p[2]-.027+c.tapGame*.005*s],
    [s*.419,.928+.076*c.victory,.04],[-s*.52,.432,.88],[s*.89,.06,.37],.48,.13);
  p=c.handle;
  reach(c.parasol*lo,[p[0]+.078,p[1]-.029,p[2]-.018],[.46,.84,-.191],[-.75,.328,.588],[.621,.074,.832],.796,.04);
  reach(c.parasol*hi,[-.339+.086*sin(2.73*u),1.008+.06*cos(u*2.12),.218],[-.39,.879,.04],[-.68,.37,.82],[0,-1,.21],.14,.69);
  p=c.flowers;
  reach(c.bloom,[p[0]+s*(.117-.022*c.offer),p[1]-.041+.017*s,p[2]-.062+.029*s],[s*.377,.926,.106],
    [-s*.838,.222+.163*s,.549],[s*.68,.082,.791],.358+.112*s,.072);
  p=c.perch;
  reach(c.butterfly*hi,[p[0]-.028,p[1]-.009,p[2]-.013],[-.475,.855,.041],
    [.613,.179+.117*sin(u*2.49),.91],[-.068,-.968,.17],.136,.47);
  reach(c.butterfly*lo,[.171-.158*c.launch,1.018+.089*c.launch,.181+.091*c.launch],[.483,.849,.023],
    [-.791,.412+.38*c.launch,.386],[.46,-.251,.929],.159,.24);
  p=c.cat;
  reach(c.kit*lo,[p[0]+.092,p[1]-.052,p[2]-.054],[.446,.903,.037],[-.81,.373,.54],[-.1,-.97,.26],.14,.31);
  reach(c.kit*hi,[p[0]-.162+.059*c.snuggle,p[1]+.019+.242*c.snuggle+.027*c.stroke,p[2]-.012+.018*c.stroke],
    [-.399,.923,.132],[.854+.073*c.snuggle,.23-.41*c.snuggle,.37-.49*c.stroke],[-.09,.92,.21],.21,.38);
  p=c.note;
  reach(c.letter,[p[0]+s*.162,p[1]-.065+s*.008,p[2]-.065],[s*.385,.92,.114],[-s*.59,.54,.56],[s*.61,-.3,.51],.26,.17);
  p=c.fob;
  reach(c.clock*hi,[p[0]-.018,p[1]+.108,p[2]-.077],[-.489,1.08,.071],[.22,.42,.916],[-.8,.23,.38],.55,.18);
  reach(c.clock*lo,[.137,1.011,.123],[.42,.97,-.12],[-.746,-.82,.13],[.23,.04,1],.19);
  reach(c.shy,[anchor.x+s*.143,anchor.y-.061+.017*sin(t*4.11+s),anchor.z+.161],
    [s*.364,.893,.213],[-s*.41,.91,-.17],[.17*s,.22,1],.17,.54);
  reach(c.salute*hi,[anchor.x-.18,anchor.y+.071,anchor.z+.137],[-.546,1.139,.137],[.904,.51,-.076],[-.18,.18,1],.07,.06);
  reach(c.salute*lo,[.179,1.006,.105],[.478,.94,-.16],[-.71,-.81,.16],[.27,0,1],.18);
  reach(c.applause,[s*(.042+.111*(1-c.clap)),1.124+.026*sin(t*5.1)+s*.014,.252+.015*c.clap],
    [s*.372,.882,.16],[-s*.23,.815,.649],[s*.87,.14,.12],.06,.08);
  reach(c.rest,[anchor.x-.171+s*.018,anchor.y-.097+s*.026,anchor.z+.124+s*.015],[s*.31,.91,.121],[-.35,.87,.09],[0,.06,1],.171,.04);
}

