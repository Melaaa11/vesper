import * as T from '../Vendor/three/build/three.module.js';
import {GLTFLoader} from '../Vendor/three/examples/jsm/loaders/GLTFLoader.js';
import {VRMLoaderPlugin,VRMUtils} from '../Vendor/extras/vrm.mjs';
const V=(...v)=>new T.Vector3(...v),Q=()=>new T.Quaternion();
const getPos=n=>n.getWorldPosition(V()),rot=n=>n.getWorldQuaternion(Q());
const canon=v=>(v||'').toLowerCase().replace(/^mixamorig/,'').replace(/[^a-z0-9]/g,'');
const list=[
 ['Hips','hips',null,'pelvis'],['Spine','spine',null,'spine0'],
 ['Chest','chest',null,'spine1','spine2','upperchest'],['Neck','neck'],['Head','head']
];
for(const [side,word] of [['L','left'],['R','right']]){
  list.push(['Shoulder'+side,word+'Shoulder','Arm'+side],['Arm'+side,word+'UpperArm','Forearm'+side,word+'arm','upperarm'+side],
    ['Forearm'+side,word+'LowerArm','Hand'+side,word+'forearm','lowerarm'+side],['Hand'+side,word+'Hand','Finger'+side+'10'],
    ['UpperLeg'+side,word+'UpperLeg','LowerLeg'+side,word+'upleg',word+'thigh','thigh'+side],
    ['LowerLeg'+side,word+'LowerLeg','Foot'+side,word+'leg',word+'calf','shin'+side],['Foot'+side,word+'Foot','Toe'+side],
    ['Toe'+side,word+'Toes',null,word+'toebase'],['Gaze'+side,word+'Eye']);
  for(const [i,digit] of ['Index','Middle','Ring','Little'].entries()){
    for(const [k,part] of ['Proximal','Intermediate','Distal'].entries())
      list.push(['Finger'+side+i+k,word+digit+part,k<2?'Finger'+side+i+(k+1):null,word+'hand'+digit+(k+1)]);
  }
  list.push(['Thumb'+side,word+'ThumbProximal','ThumbTip'+side,word+'handthumb1'],
    ['ThumbTip'+side,word+'ThumbDistal',null,word+'handthumb3']);
}
function dispose(root){
  const textures=new Set();
  root.traverse(n=>{
    if(!n.isMesh)return;
    n.skeleton?.dispose();n.geometry.dispose();
    for(const m of [n.material].flat()){
      for(const value of Object.values(m))if(value?.isTexture)textures.add(value);
      m.dispose();
    }
  });
  for(const tex of textures){tex.image?.close?.();tex.dispose()}
  root.removeFromParent();
}
export async function makeGuest(bytes,model){
  // Local binary assets only. URI restrictions are checked in the main
  // process before a GLB reaches the renderer.
  const manager=new T.LoadingManager();
  manager.setURLModifier(u=>{if(u.startsWith('blob:')||u.startsWith('data:image/'))return u;throw Error('Внешняя текстура недоступна.')});
  const loader=new GLTFLoader(manager);
  loader.register(p=>new VRMLoaderPlugin(p));
  const gltf=await loader.parseAsync(bytes,'');
  const vrm=gltf.userData.vrm;
  const scene=gltf.scene;
  const root=new T.Group();
  root.add(scene);
  try{
    if(vrm)VRMUtils.rotateVRM0(vrm);
    const boneNames=new Map(),muscles={};
    const nodeList=[];
    scene.traverse(n=>{
      if(n.isBone)boneNames.set(canon(n.name),n);
      if(n.isMesh){
        n.frustumCulled=false;
        if(n.morphTargetDictionary)nodeList.push(n);
      }
    });
    for(const [source,human,_,...aliases] of list){
      const bone=vrm?.humanoid?.getNormalizedBoneNode(human)||
        [human,source,...aliases].map(s=>boneNames.get(canon(s))).find(Boolean);
      if(bone)muscles[source]=bone;
    }
    const required=['Hips','Spine','Head','ArmL','ArmR','ForearmL','ForearmR','HandL','HandR',
     'UpperLegL','UpperLegR','LowerLegL','LowerLegR','FootL','FootR'];
    const missing=required.filter(n=>!muscles[n]);
    if(missing.length)throw Error('Не нашла кости '+missing.slice(0,4).join(', ')+'. Проверь скелет модели.');
    root.updateMatrixWorld(true);
    if(getPos(muscles.ArmL).x<getPos(muscles.ArmR).x)root.rotation.y=Math.PI;
    root.updateMatrixWorld(true);
    const base=getPos(muscles.Hips);
    const bottom=(getPos(muscles.FootL).y+getPos(muscles.FootR).y)*.5;
    const height=getPos(muscles.Head).y-bottom;
    if(!Number.isFinite(height)||height<.001)throw Error('Проверь ориентацию скелета.');
    const ratio=1.272/height;
    root.scale.setScalar(ratio);
    root.position.set(-base.x*ratio,.091-bottom*ratio,-base.z*ratio);
    root.updateMatrixWorld(true);
    const hips=getPos(muscles.Hips);
    const joints=[];
    for(const [id,,child] of list){
      const target=muscles[id],src=model.bones[id];
      if(!src||!target)continue;
      const bind=rot(target);
      const adjust=Q();
      if(child&&muscles[child]&&model.bones[child]){
        const v=V().subVectors(getPos(muscles[child]),getPos(target));
        const ref=model.bones[child].position.clone().applyQuaternion(src.world);
        if(v.lengthSq()>1e-10&&ref.lengthSq()>1e-10)adjust.setFromUnitVectors(v.normalize(),ref.normalize());
      }
      const align=src.inverse.clone().multiply(adjust).multiply(bind);
      joints.push({src:src.node,target,align});
    }
    const expr=vrm?.expressionManager;
    const sourceMesh=model.meshes.find(m=>m.name==='IrisL');
    const mirror=model.meshes.find(m=>m.name==='IrisR');
    const mouth=model.meshes.find(m=>m.name==='LipSync');
    const amount=(m,key)=>m.morphTargetInfluences[m.morphTargetDictionary[key]]||0;
    const pose=(dt)=>{
      const A=Q(),B=Q();
      const p=getPos(model.bones.Hips.node).sub(model.bones.Hips.position).add(hips);
      muscles.Hips.position.copy(muscles.Hips.parent.worldToLocal(p));
      for(const {src,target,align} of joints){
        target.parent.getWorldQuaternion(A).invert();
        src.getWorldQuaternion(B);
        target.quaternion.copy(A).multiply(B).multiply(align).normalize();
      }
      if(expr){
        const values={
          blinkLeft:amount(sourceMesh,'Blink.L'),blinkRight:amount(mirror,'Blink.R'),
          happy:amount(sourceMesh,'Joy'),angry:amount(sourceMesh,'Angry'),sad:amount(sourceMesh,'Worry'),
          surprised:amount(sourceMesh,'Surprise'),relaxed:amount(sourceMesh,'Narrow')*.58,
          aa:amount(mouth,'AA')+.54*amount(mouth,'Laugh'),ee:amount(mouth,'EE'),oh:amount(mouth,'OH')
        };
        for(const [key,value] of Object.entries(values))if(expr.getExpression(key))expr.setValue(key,Math.min(value,1));
      }else{
        const values={blinkleft:amount(sourceMesh,'Blink.L'),blinkright:amount(mirror,'Blink.R'),
          happy:amount(sourceMesh,'Joy'),angry:amount(sourceMesh,'Angry'),aa:amount(mouth,'AA'),oh:amount(mouth,'OH'),
          mouthopen:amount(mouth,'AA'),jawopen:amount(mouth,'AA'),ee:amount(mouth,'EE')};
        for(const n of nodeList)for(const [k,v] of Object.entries(n.morphTargetDictionary)){
          const id=canon(k);
          if(values[id]!==undefined)n.morphTargetInfluences[v]=values[id];
        }
      }
      vrm?.update(Math.min(.042,dt));
      root.updateMatrixWorld(true);
    };
    return {root,pose,dispose:()=>dispose(root),count:joints.length,vrm:!!vrm};
  }catch(e){dispose(root);throw e}
}

