import * as T from '../Vendor/three/build/three.module.js';

// All targets below are relative to the character's master bone, in metres.
// Solving in this space keeps a hand on its prop while the character turns.
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const Q=()=>new T.Quaternion();
function frame(direction,facing){
  const y=direction.clone().normalize();
  let x=V().crossVectors(y,facing);
  if(x.lengthSq()<1e-7)x.crossVectors(y,V(1,0,0));
  x.normalize();
  return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,V().crossVectors(x,y).normalize()));
}

export class Limbs {
  constructor(model){
    this.b=model.bones;
    this.chain=new Map();
    this.branches=new Map();this.frame=0;
    for(const side of ['L','R']){
      this.prepare('arm'+side,'Arm'+side,'Forearm'+side,'Hand'+side);
      this.prepare('leg'+side,'UpperLeg'+side,'LowerLeg'+side,'Foot'+side);
    }
    this.palm=frame(V(0,-.96,.28),V(0,0,1)).invert();
  }
  prepare(key,top,mid,tip){
    const a=this.b[top],b=this.b[mid],c=this.b[tip];
    const start=b.position.clone().applyQuaternion(a.world);
    const end=c.position.clone().applyQuaternion(b.world);
    const l1=start.length(),l2=end.length();
    this.chain.set(key,{a,b,c,start:start.normalize(),end:end.normalize(),l1,l2});
  }
  // Spherical interpolation with a continuous choice of rotation arc. A frame-by-
  // frame shortest path can reverse the elbow by 180 degrees during a hair brush.
  steer(node,destination,amount,key){
    if(!key)return node.quaternion.slerp(destination,amount).normalize();
    const relative=node.quaternion.clone().invert().multiply(destination).normalize();
    const old=this.branches.get(key);
    const dot=old&&old.frame===this.frame-1?relative.dot(old.rotation):relative.w;
    if(dot<0)relative.set(-relative.x,-relative.y,-relative.z,-relative.w);
    this.branches.set(key,{rotation:relative,frame:this.frame});
    const v=Math.hypot(relative.x,relative.y,relative.z);
    const angle=Math.atan2(v,relative.w)*amount;
    if(v<1e-7)return node.quaternion.slerp(destination,amount).normalize();
    const k=Math.sin(angle)/v;
    node.quaternion.multiply(new T.Quaternion(k*relative.x,k*relative.y,k*relative.z,Math.cos(angle))).normalize();
  }
  align(key,target,pole,blend,direction,back,footEuler,id=''){
    if(blend<.00015)return;
    const {a,b,c,start,end,l1,l2}=this.chain.get(key);
    const root=this.b.Master.node;
    const origin=root.worldToLocal(a.node.getWorldPosition(V()));
    const axis=V(...target).sub(origin);
    const length=l1+l2;
    const extent=axis.length();
    const softness=direction?.048:.017;
    const span=Math.max(Math.abs(l1-l2)+.0001,extent>length-softness?
      length-.00012-softness*Math.exp(-(extent-(length-softness))/softness):extent);
    axis.normalize();
    const distance=(span*span+l1*l1-l2*l2)/(2*span);
    const high=Math.sqrt(Math.max(0,l1*l1-distance*distance));
    const bend=V(...pole).sub(origin);
    bend.addScaledVector(axis,-bend.dot(axis));
    if(bend.lengthSq()<1e-8)bend.copy(V(0,0,1));
    bend.normalize();
    const upper=axis.clone().multiplyScalar(distance).addScaledVector(bend,high).normalize();
    const lower=axis.multiplyScalar(span-distance).addScaledVector(bend,-high).normalize();
    const roll=Q().setFromUnitVectors(start,upper);
    const one=roll.clone().multiply(a.world);
    const two=Q().setFromUnitVectors(end.clone().applyQuaternion(roll),lower).multiply(roll).multiply(b.world);
    const parent=a.node.parent.getWorldQuaternion(Q()).invert().multiply(root.getWorldQuaternion(Q()));
    this.steer(a.node,parent.multiply(one),blend,id&&id+'upper');
    this.steer(b.node,one.clone().invert().multiply(two),blend,id&&id+'lower');
    let last;
    if(direction){
      last=frame(V(...direction),V(...back)).multiply(this.palm).multiply(c.world);
    }else if(footEuler){
      last=Q().setFromEuler(new T.Euler(...footEuler)).multiply(c.world);
    }
    if(last)this.steer(c.node,two.clone().invert().multiply(last),blend,id&&id+'end');
  }
  hand(name,weight,position,elbow,point,normal,id){
    this.align('arm'+name,position,elbow,weight,point,normal||[0,0,1],null,name+id);
  }
  leg(name,weight,position,knee,rotation){
    this.align('leg'+name,position,knee,weight,null,null,rotation);
  }
  local(name){
    return this.b.Master.node.worldToLocal(this.b[name].node.getWorldPosition(V()));
  }
}

