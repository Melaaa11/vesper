import * as T from '../Vendor/three/build/three.module.js';

// Camera-relative studio rig. One depth pass handles the fringe shadow,
// cloth layers and contact between moving hands and accessories.
const profiles={
  rose: [[1.03,.984,1.008],[.148,.063,.098],[-.424,.655,.81],[.14,.242,.193]],
  moon: [[.838,.89,1.1],[.097,.159,.326],[.63,.454,.79],[.257,.244,.193]],
  honey:[[1.115,1.012,.888],[.245,.117,.037],[-.54,.468,.78],[.104,.219,.254]],
  silk: [[1.039,1.032,1.052],[.133,.096,.122],[-.278,.72,.86],[.094,.147,.122]],
  stage:[[1.026,.938,1.06],[.304,.119,.418],[-.59,.531,.719],[.273,.347,.247]]
};
const V=(...v)=>new T.Vector3(...v);
export function createLight(){
  return {
    uTint:{value:V(1,1,1)},uEdge:{value:V(.07,.03,.074)},uSun:{value:V(-.41,.63,.77).normalize()},
    uCut:{value:V()},uMap:{value:null},uSunMatrix:{value:new T.Matrix4()},uMask:{value:0},
    uBlur:{value:0},uFlush:{value:0},uGlitter:{value:0}
  };
}

export class StudioLighting{
  constructor(renderer,scene,camera,model){
    this.renderer=renderer;this.scene=scene;this.camera=camera;this.light=model.light;
    this.shadowCamera=new T.OrthographicCamera(-1.12,1.12,1.12,-1.12,.1,5.3);
    this.shift=new T.Matrix4().set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1);
    this.target=V(0,.873,0);this.lamp=V();
    this.material=new T.MeshDepthMaterial({side:T.DoubleSide,depthPacking:T.BasicDepthPacking});
    this.exposure=1;this.sensitive=false;this.size=0;
    this.configure({quality:'high',light:'rose'});
  }
  configure(s){
    this.profile=profiles[s.light]||profiles.rose;
    this.exposure=s.exposure??1;
    this.sensitive=!!s.musicLight;
    const resolution=s.quality==='eco'||s.shadows===false?0:s.quality==='ultra'?2048:1024;
    if(this.size===resolution)return;
    this.size=resolution;
    this.map?.dispose();this.map=null;
    this.light.uMap.value=null;this.light.uMask.value=0;
    if(this.size){
      this.map=new T.WebGLRenderTarget(this.size,this.size,{
        magFilter:T.NearestFilter,minFilter:T.NearestFilter,
        depthTexture:new T.DepthTexture(this.size,this.size,T.UnsignedIntType)
      });
      this.light.uMap.value=this.map.depthTexture;this.light.uBlur.value=1.13/this.size;
    }
  }
  prepare(input={},life,guest=false){
    const l=this.light,rig=this.profile;
    const energy=this.sensitive&&input.music?.052+.33*(input.intensity||0)+.16*(input.beat||0):0;
    const hue=.5+.5*Math.sin((life?.time||0)*1.46);
    l.uTint.value.fromArray(rig[0]).multiplyScalar(this.exposure);
    l.uEdge.value.fromArray(rig[1]);
    l.uEdge.value.x+=energy*(.51+.78*hue);l.uEdge.value.z+=energy*(1.31-.87*hue);
    l.uCut.value.fromArray(rig[3]);l.uSun.value.fromArray(rig[2]).normalize();
    l.uFlush.value=life?.blush||0;l.uGlitter.value=energy;
    l.uMask.value=0;
    if(!this.map||guest)return;
    const r=this.renderer,world=this.scene,cam=this.shadowCamera;
    this.camera.updateMatrixWorld(true);
    this.lamp.copy(l.uSun.value).transformDirection(this.camera.matrixWorld);
    cam.position.copy(this.target).addScaledVector(this.lamp,2.52);
    cam.lookAt(this.target);
    cam.updateMatrixWorld(true);
    l.uSunMatrix.value.copy(this.shift).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    const old=r.getRenderTarget(),before=world.overrideMaterial;
    try{
      world.overrideMaterial=this.material;r.setRenderTarget(this.map);r.clear();
      r.render(world,cam);
      l.uMask.value=1;
    }finally{world.overrideMaterial=before;r.setRenderTarget(old)}
  }
  dispose(){this.map?.dispose();this.material.dispose()}
}

