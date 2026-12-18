import * as T from '../Vendor/three/build/three.module.js';
import {tau,smooth,clamp} from './behaviour.mjs';

const sides=[['L',1],['R',-1]];
const point=()=>new T.Vector3();
const quat=()=>new T.Quaternion();
const {sin,cos}=Math;

/** The guides share acceleration from their moving attachment points.
 * Damped springs at 120 Hz let lighter ribbon tips lag behind heavy hair.
 * Angular limits and projections against arm capsules prevent chain collapse.
 */
export class Silk {
  constructor(life){
    this.life=life;
    this.samples=new Map();
    this.constraints=new Map();
    this.angular=0;
    this.lastHeading=0;
    this.yaw=0;
  }
  inertia(key,p,dt){
    let sample=this.samples.get(key);
    if(!sample){
      sample={p:p.clone(),v:point(),a:point()};
      this.samples.set(key,sample);
    }
    const v=p.clone().sub(sample.p).divideScalar(Math.max(dt,.008)).clampLength(0,2.4);
    sample.a.lerp(v.clone().sub(sample.v).divideScalar(Math.max(dt,.008)).clampLength(0,8),1-Math.exp(-11*dt));
    sample.v.lerp(v,1-Math.exp(-23*dt));
    sample.p.copy(p);
    return sample;
  }
  update(dt,c){
    const l=this.life,m=l.model,limb=l.limbs;
    const pose=m.rotate,t=l.time;
    const motion=limb.local('Head');
    const base=limb.local('Hips');
    const head=this.inertia('head',motion,dt);
    const pelvis=this.inertia('hips',base,dt);
    let angle=c.spin-this.lastHeading;
    this.lastHeading=c.spin;
    angle=Math.atan2(sin(angle),cos(angle));
    this.angular+=(clamp(angle/dt,-3.1,3.1)-this.angular)*(1-Math.exp(-10*dt));
    const yaw=l.spring('hair-turn',clamp((c.headTurn-this.yaw)/dt,-1.7,1.7),dt,134,19,1.72);
    this.yaw=c.headTurn;
    const wind=c.wind;
    const air=wind+.61*sin(t*1.72+.41)+.29*sin(t*2.85+.9)+.23*sin(.86*t);
    const friction=clamp(-head.a.x*.047-head.v.x*.12,-.193,.193);
    const updraft=clamp(pelvis.v.y*1.1,-.28,.28);
    const spin=l.spring('hair-spin',this.angular,dt,175,24,3.1);
    const idle=l.behaviour?.mode==='quiet'?.75:1;
    const end=clamp(.65*c.sit+.76*c.bow+.29*c.walk);
    for(const [lr,s] of sides){
      const offset=s*.62;
      const arm=this.inertia('wrist'+lr,limb.local('Hand'+lr),dt);
      const pulse=sin(2.84*t+offset);
      const wrist=l.spring('ruffle'+lr,.047*pulse+arm.a.x*.027+.12*arm.v.x+.041*air,dt,119,14,.21);
      pose('Cuff.'+lr,l.spring('wristPitch'+lr,.039*cos(3.21*t)-arm.a.z*.026-.12*arm.v.z,dt,97,13,.18),0,wrist);
      const hem=l.spring('hem'+lr,.092*air-.134*spin+.21*pelvis.v.x+.021*pelvis.a.z+.06*sin(3.12*t+s),dt,84,11,.249);
      pose('Jacket.'+lr,-.288*c.sit+.053*updraft-.071*c.bow,.042*s*sin(3.49*t),hem*(1-.58*c.sit)+s*.103*c.sit);
      const cord=l.spring('lace'+lr,.061*air+.23*friction-.074*spin+.032*sin(3*t+s),dt,91,9.2,.284);
      const cordEnd=l.spring('cord'+lr,.076*air+.49*cord-.122*spin+.071*sin(t*3.12+s),dt,53,6.4,.31);
      pose('Draw.'+lr,-.031-.094*c.bow-.083*Math.abs(spin),s*.051*pulse,cord);
      pose('DrawEnd.'+lr,-.037-.141*c.bow+.052*sin(2.81*t+s),.02*yaw,cordEnd);
      pose('Cotton.'+lr,-.451*c.sit-.049+.047*sin(t*3.49+s),-.073*s,hem+.51*cord);
      const pendant=l.spring('jewel'+lr,friction*.82+.079*air+.06*sin(3.54*t+s)-c.roll*.58,dt,96,7.8,.46);
      pose('Pendant.'+lr,.1*sin(3.37*t+s)+.14*c.bend,.049*yaw,pendant);
      const perk=.14*c.listen+.19*c.surprise+.167*c.held-.234*c.pout-.14*c.nap+
        .115*c.giggle*sin(11*t)+.154*c.heart+.054*sin(t*2.64+s*.37);
      const ear=l.spring('crest'+lr,perk+.31*friction*s+.096*c.touch,dt,119,10,.37);
      pose('Crest.'+lr,-.074*c.surprise,s*(.064*sin(t*3.23)+.131*c.bat*sin(6.7*t)),s*ear);
      pose('Earring.'+lr,-.44*c.bend+.126*sin(t*4.11+s),0,.87*pendant+.063*cos(t*4.27+s));
      const tuft=l.spring('tuft'+lr,.042*air+.046*sin(t*2.14+s)+.38*friction+s*.034+Math.max(0,s)*c.brush*.23,dt,101,12,.32);
      pose('Lock.'+lr,-.028-.064*c.bow-.016*cos(t*2.12+s),-.088*yaw,tuft);
      pose('LockEnd.'+lr,-.028-.03*cos(t*3.1+s),s*.051*pulse,l.spring('locktip'+lr,.82*tuft+.043*sin(3.45*t+s),dt,64,7.4,.34));
      let beforeX=0,beforeZ=0;
      for(let k=0;k<10;k++){
        const key='Tress.'+lr+'.'+k;
        const tip=k/9;
        const waft=sin(t*1.92-.62*k+offset)+.44*sin(t*3.04-.89*k+s);
        const flap=cos(t*1.61-.76*k+offset);
        const drag=(k===0?.056:.0082)*air*idle+(.033+.084*(1-tip))*friction;
        const swing=tip*.019+.014;
        const radial=(k===0?.021:.008)*s*Math.abs(spin);
        const bias=k===0?-c.roll*.96+s*.029+.013*waft+.331*friction:.17*beforeZ;
        const curl=k===0?-.92*c.bend-.05*head.v.z:.18*beforeX;
        const z=clamp(bias+drag+radial+swing*waft*idle+s*.012*end,-.53,.53);
        const x=clamp(curl+(k===0?.052:.018)*flap+.009*s*yaw+.012*s*spin+(.006+.013*tip)*updraft,-1.21,.56);
        beforeZ=l.spring(key+'Z',z,dt,111-7.9*k,15-.91*k,k===0?.53:.102);
        beforeX=l.spring(key+'X',x,dt,98-6.73*k,14-.78*k,k===0?1.19:.098);
        const torsion=k===0?l.spring('tress-turn'+lr,-.84*c.headTurn-.45*c.twist+.036*flap-.08*spin,dt,203,26,1.55):.009*s*waft;
        pose(key,beforeX,torsion,beforeZ);
        if(k>0){
          const wisp='Wisp.'+lr+'.'+k;
          const fine=l.spring(wisp+'z',.78*beforeZ+.012*air+.029*sin(t*2.47-.71*k+offset)+.014*friction,dt,76-4.39*k,10.6-.41*k,.126);
          const curl=l.spring(wisp+'x',.65*beforeX+.028*cos(t*2.57-.65*k+offset),dt,63-3.68*k,9.3-.43*k,.107);
          pose(wisp,curl,.013*sin(2*t-k),fine);
        }
      }
      for(let k=0;k<7;k++){
        const key='Streamer.'+lr+'.'+k;
        const flap=sin(t*3.53-k*.97+s*.42);
        const aim=k===0?-.847*c.roll+s*.041+air*.075+.74*friction:.031*air+.082*flap+.024*s*Math.abs(spin);
        const z=l.spring(key+'Z',aim,dt,88-8.3*k,11.8-.79*k,k===0?.48:.236);
        const x=l.spring(key+'X',k===0?-.83*c.bend:.074*cos(3.16*t-k*.96+s)+.046*s*spin,dt,79-7*k,10.1-.7*k,k===0?1.16:.21);
        pose(key,x,k===0?-.86*c.headTurn-.31*c.twist:.039*sin(3*t-k*.54),z);
      }
      let dragX=0,dragZ=0;
      for(let j=0;j<6;j++){
        const key='Sash'+lr+j;
        const x=l.spring(key+'pitch',.044*air+.048*sin(t*3.66-.62*j+s)+dragX*.36+.09*updraft-.05*s*spin,dt,114-10*j,13-.8*j,.224);
        const z=l.spring(key+'angle',s*(.041*cos(t*3.67-.79*j+s)+.046*air-.047*pelvis.a.y+.051*updraft)+dragZ*.29,dt,101-9*j,12-.9*j,.241);
        pose(key,x,.034*sin(4.21*t-.56*j)-.043*spin,z);
        dragX=x;dragZ=z;
      }
      const chest=l.spring('chestBow'+lr,.147*air+.087*sin(t*3.84+s*.62)+friction-.056*spin,dt,78,8,.52);
      pose('Cravat.'+lr,-.12-.07*s*pulse-.081*c.bow-.08*Math.abs(spin),s*.045*pulse,chest);
      const back=l.spring('rearBow'+lr,-.19*spin+.21*air-.22*pelvis.v.x+.14*sin(2.92*t+s),dt,53,7.2,.53);
      pose('TrainTie.'+lr,.17+.092*s*pulse+.26*c.sit+.12*Math.abs(spin),.047*s*pulse,back);
      for(const [owner,n] of sides){
        const name='WaistTie.'+owner+'.'+lr;
        const amount=l.spring(name,.16*air-.11*spin-.28*pelvis.v.x+.109*sin(2.84*t+.35*s+.96*n),dt,70,8.6,.47);
        pose(name,-.169-.093*sin(t*2.51+n)-.055*Math.abs(spin),n*.074*pulse,amount*(1-.59*c.sit));
      }
    }
    pose('Parting',-.012-.032*c.bow,0,l.spring('fringe',.019*air+.086*friction+.009*sin(t*3.33),dt,119,14,.041));
    pose('Cowlick',.25*cos(3.62*t),0,l.spring('curl',.23*sin(2.74*t)+.21*air+.21*friction,dt,67,6,.58));
    m.expression('ShoulderLace',clamp(.24+.185*sin(t*3.23)+.14*air+.23*c.stretch+.33*c.held+.16*Math.abs(spin)));
    this.skirt(dt,c,air,spin,pelvis,updraft,idle);
  }
  skirt(dt,c,air,spin,pelvis,updraft,idle){
    const l=this.life,t=l.time,pose=l.model.rotate;
    const wind=clamp(air-.75*pelvis.v.x-.22*pelvis.a.x,-2.16,2.16);
    for(let i=0;i<16;i++){
      const a=i/16*tau,x=sin(a),z=cos(a);
      const swing=.035*sin(t*2.44-2*a)+.026*sin(3*a+t*3.42)+.026*cos(t*1.38-a);
      const outward=.037+.067*Math.abs(spin)+.081*wind*x-.14*updraft-
         .051*pelvis.a.z*z+idle*swing+.027*sin(t*2.61+.28*a);
      const step=Math.max(0,Math.abs(c.step)*.172*(.68+.32*x*Math.sign(c.step)))*Math.max(0,z);
      const bounce=(c.dance+(c.performance||0))*(.072+.035*z+.045*sin(a*3+2*c.beat))+.064*c.curtsy*Math.abs(x);
      const seat=1-c.sit*(.33+.63*Math.max(0,z));
      const lift=(outward+bounce+step)*seat;
      const upper=l.spring('panel'+i,lift,dt,118,15,.284);
      const lower=l.spring('hem'+i,upper*.74+(.04*sin(a*3-t*3.71)+.035*wind*x+.033*c.bow)*seat,dt,64,8.6,.266);
      pose('Pleat.'+i,-upper*z,-.043*spin+.019*sin(a+t*1.94),upper*x);
      pose('Flounce.'+i,-lower*z,-.039*spin+.034*sin(2*a+t*2.55),lower*x);
    }
    const cape=l.spring('mantle',.063*Math.abs(spin)-.54*c.bow+.08+.049*sin(t*2.05)+.12*c.walk,dt,54,9,.53);
    const sway=l.spring('mantleSide',.072*wind+.046*sin(1.67*t),dt,48,8,.226);
    pose('Train',cape,-.087*spin,sway);
    pose('TrainEnd',l.spring('mantle-edge',cape*.67+.086*sin(t*2.58),dt,33,6,.32),0,l.spring('mantleDrag',sway+.068*wind,dt,29,5.8,.331));
  }
  collide(dt){
    const l=this.life;
    const b=l.model.bones;
    const pos=name=>b[name].node.getWorldPosition(point());
    const hips=pos('Hips');
    const master=b.Master.node.getWorldQuaternion(quat());
    const unspin=master.clone().invert();
    for(const [side] of sides){
      const shoulder=pos('Arm'+side),elbow=pos('Forearm'+side),wrist=pos('Hand'+side);
      const constraints=[[new T.Line3(shoulder,elbow),.139],[new T.Line3(elbow,wrist),.126]];
      for(const family of ['Tress','Wisp']){
        const key=family+side;
        for(let k=1;k<9;k++){
          const joint=b[key+k].node;
          const origin=pos(key+k),target=pos(key+(k+1));
          const start=target.clone().sub(origin).normalize();
          let touched=false;
          for(const [limb,r] of constraints){
            const q=limb.closestPointToPoint(target,true,point());
            const diff=target.clone().sub(q);
            const length=diff.length();
            if(length<r&&length>.00001){
              touched=true;
              target.addScaledVector(diff,(r-length)/length);
            }
          }
          const p=target.clone().sub(hips).applyQuaternion(unspin);
          if(p.y<.158&&p.y>-.366){
            const fade=smooth((.158-p.y)/.076)*smooth((p.y+.366)/.084);
            const xRadius=.201+.23*smooth((.146-p.y)/.32);
            const zRadius=xRadius*.797;
            const norm=Math.hypot(p.x/xRadius,p.z/zRadius);
            if(norm<1&&norm>.01){
              p.x+=p.x*(1/norm-1)*fade;p.z+=p.z*(1/norm-1)*fade;
              target.copy(p).applyQuaternion(master).add(hips);
              touched=true;
            }
          }
          const id=key+k;
          if(!touched&&!this.constraints.has(id))continue;
          const correction=quat();
          if(touched){
            const rotation=joint.parent.getWorldQuaternion(quat());
            const fix=quat().setFromUnitVectors(start,target.sub(origin).normalize());
            const angle=fix.angleTo(quat());
            if(angle>.156)fix.slerp(quat(),1-.156/angle);
            correction.copy(rotation).invert().multiply(fix).multiply(rotation);
          }
          const q=this.constraints.get(id)||quat();
          q.slerp(correction,1-Math.exp(-dt*16.5));
          if(!touched&&q.w>.9999999)this.constraints.delete(id);
          else this.constraints.set(id,q);
          joint.quaternion.premultiply(q).normalize();
        }
      }
    }
  }
}

