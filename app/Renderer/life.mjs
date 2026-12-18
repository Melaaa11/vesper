import {Behaviour,durations,smooth,clamp} from './behaviour.mjs';
import {Attention} from './attention.mjs';
import {Limbs} from './kinematics.mjs';
import {Silk} from './silk.mjs';
import {cues,face,torso} from './acting.mjs';
import {Inertia} from './inertia.mjs';
import {limbs,props,movedBones,scaledBones,propBones} from './gestures.mjs';

export {durations,clamp};
export class Life {
  constructor(model,{autonomous=false,onAction=null}={}){
    this.model=model;
    this.attention=new Attention();
    this.time=0;this.age=0;this.sceneTime=0;this.action='idle';this.phase=0;
    this.dynamics=new Map();
    this.limbs=new Limbs(model);
    this.silk=new Silk(this);
    this.inertia=new Inertia(model,movedBones,propBones);
    this.joints=Object.values(model.bones);
    this.mouth=model.meshes.find(m=>m.name==='LipSync');
    this.eyes={};
    for(const side of ['L','R'])this.eyes[side]=model.meshes.filter(m=>m.morphTargetDictionary?.['Blink.'+side]!==undefined||m.name==='Brow'+side);
    this.transition=0;this.seat=0;this.travel=0;this.step=0;
    this.automatic=true;
    this.onAction=onAction;
    if(autonomous)this.behaviour=new Behaviour(this);
  }
  play(name,automatic=false){
    if(!Object.hasOwn(durations,name))return false;
    if(this.time>0&&(this.action!=='idle'||this.transition>0)){
      this.source=this.joints.map(b=>b.node.quaternion.clone());
      this.oldPositions=movedBones.map(k=>this.model.bones[k].node.position.clone());
      this.oldScales=scaledBones.map(k=>this.model.bones[k].node.scale.clone());
      this.oldMorph=this.model.meshes.map(m=>m.morphTargetInfluences?.slice());
      this.fade=['sit','walk'].includes(this.action) ? .73 : this.behaviour?.lock===this.action ? .586 : .492;
      this.transition=this.fade;
    }
    this.action=name;this.age=0;this.sceneTime=0;this.automatic=automatic;
    if(this.behaviour&&!automatic)this.behaviour.until=this.time+durations[name]+.82;
    this.onAction?.(name,automatic);
    return true;
  }
  react(name,length=3.46){
    this.mood={name,start:this.time,end:this.time+length};
  }
  spring(id,goal,dt,stiffness=59,drag=10,limit=1){
    let state=this.dynamics.get(id);
    if(!state){
      state={p:0,v:0};
      this.dynamics.set(id,state);
    }
    const n=Math.max(1,Math.ceil(dt*120)),h=dt/n;
    for(let i=0;i<n;i++){
      state.v+=h*((goal-state.p)*stiffness-state.v*drag);
      state.p+=h*state.v;
      if(Math.abs(state.p)>limit){
        state.p=clamp(state.p,-limit,limit);state.v*=-.1;
      }
    }
    return state.p;
  }
  blend(dt){
    if(this.transition<=0)return;
    this.transition=Math.max(0,this.transition-dt);
    const alpha=smooth(this.transition/this.fade);
    for(let i=0;i<this.joints.length;i++)this.joints[i].node.quaternion.slerp(this.source[i],alpha);
    const b=this.model.bones;
    movedBones.forEach((name,i)=>b[name].node.position.lerp(this.oldPositions[i],alpha));
    scaledBones.forEach((name,i)=>b[name].node.scale.lerp(this.oldScales[i],alpha));
    this.oldMorph.forEach((prev,j)=>{
      if(!prev)return;
      const values=this.model.meshes[j].morphTargetInfluences;
      for(let i=0;i<prev.length;i++)values[i]+=(prev[i]-values[i])*alpha;
    });
  }
  update(dt,input={}){
    dt=clamp(dt,.00001,.09);
    this.time+=dt;this.age+=dt;this.sceneTime+=dt;
    this.behaviour?.update(dt,input);
    if(this.age>=durations[this.action]&&this.action!=='idle'){
      this.action='idle';this.age=0;this.sceneTime=0;this.automatic=true;this.onAction?.('idle',true);
    }
    const c=cues(this,dt,input);
    torso(this,c,input);
    face(this,c,dt);
    props(this,c,input);
    limbs(this,c,input);
    this.silk.update(dt,c);
    this.blend(dt);
    this.silk.collide(dt);
    this.inertia.update(dt,c);
  }
}
