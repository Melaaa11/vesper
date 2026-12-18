// The last step of the rig is shared by the live avatar, the film and
// the exported Blender clips. Filter in quaternion space, never Euler angles.
const limits = [
  [/^(Arm|Forearm|Hand)[LR]$/,[26,7.64]],
  [/^(UpperLeg|LowerLeg|Foot)[LR]$/,[36,7.48]],
  [/^(Tress|Wisp|Streamer)[LR]/,[21,3.54]],
  [/^(Cuff|Sash|Train|WaistTie|Cravat|Crest|Pendant|Jacket|Draw|Cotton)/,[25,4.9]],
  [/^(Head|Neck|Chest|Spine)$/,[31,4.77]],
  [/^(Hips|Master)$/,[33,5.63]],
  [/^(Finger|Thumb)/,[34,8.58]],
  [/^(Pleat|Flounce)/,[31,2.4]],
  [/^(Parting|Lock|Earring|Cowlick)/,[36,5.1]],
  [/^(KitHead|Paw|KitTail|SilkEnd)/,[31,4.85]]
];
function channels(id){
  for(const [re,c] of limits)if(re.test(id))return c;
  return null;
}
export class Inertia{
  constructor(model,moved,props){
    this.twists=[];
    for(const [id,{node}] of Object.entries(model.bones)){
      const range=channels(id);
      if(!range)continue;
      this.twists.push({node,speed:range[0],cap:range[1],p:node.quaternion.clone(),q:node.quaternion.clone()});
    }
    const group=new Set(props);
    this.points=moved.filter(id=>!id.startsWith('Tap')).map(id=>{
      const node=model.bones[id].node;
      return {node,prop:group.has(id),p:node.position.clone(),q:node.position.clone()};
    });
  }
  update(dt,c){
    const first=!this.started;
    const phrase=c.performance||c.dance;
    this.started=true;
    const smooth=c.smoothness??1;
    // Keep relaxed poses soft without smearing a blink, lip movement or
    // the wing beats. The two stages maintain a finite acceleration.
    for(const row of this.twists){
      const target=row.node.quaternion;
      if(first){row.p.copy(target);row.q.copy(target);continue}
      const w=1-Math.exp(-dt*row.speed*(1.34-.18*phrase)/smooth);
      row.p.slerp(target,w);
      const step=row.q.angleTo(row.p);
      const delta=row.cap*dt/(1+.08*phrase);
      const rate=step<.00001?w:Math.min(w,delta/step);
      row.q.slerp(row.p,rate).normalize();
      target.copy(row.q);
    }
    const blend=1-Math.exp(-dt*42/smooth);
    for(const row of this.points){
      const p=row.node.position;
      if(first||row.prop&&row.node.scale.x<.002){row.p.copy(p);row.q.copy(p);continue}
      row.p.lerp(p,blend);row.q.lerp(row.p,blend);
      p.copy(row.q);
    }
  }
}

