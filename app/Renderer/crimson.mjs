import * as T from '../Vendor/three/build/three.module.js';
import {createLight} from './lighting.mjs';
import {GLTFLoader} from '../Vendor/three/examples/jsm/loaders/GLTFLoader.js';

export function dressMaterial(part,light=createLight()){
  const kind=part.userData.finish;
  const source=part.material;
  const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,map:source.map||null});
  const texture=!!(source.map&&source.normalMap&&source.roughnessMap);
  if(texture){
    for(const tex of [source.map,source.normalMap,source.roughnessMap])tex.anisotropy=4;
    mat.userData.silkNormal=source.normalMap;
    mat.userData.lustre=source.roughnessMap;
  }
  mat.name=part.material.name;
  if(kind==='ink')return mat;
  const face=part.name==='Porcelain';
  const hand=part.userData.section==='Hands';
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,light);
    if(texture){
      shader.uniforms.uWeave={value:source.normalMap};
      shader.uniforms.uLustre={value:source.roughnessMap};
    }
    shader.vertexShader='uniform mat4 uSunMatrix; varying vec4 vLightClip; varying vec3 vSurface; varying vec3 vView; varying vec2 vThreads;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vLightClip=uSunMatrix*modelMatrix*vec4(transformed,1.);
      vec3 surface = normal;
      #ifdef USE_SKINNING
        mat4 pose = skinWeight.x*boneMatX+skinWeight.y*boneMatY+skinWeight.z*boneMatZ+skinWeight.w*boneMatW;
        surface=mat3(bindMatrixInverse*pose*bindMatrix)*surface;
      #endif
      vSurface=normalize(normalMatrix*surface);vView=mvPosition.xyz;vThreads=uv;`);
    shader.fragmentShader='uniform vec3 uSun,uTint,uEdge,uCut; uniform float uBlur,uMask,uFlush,uGlitter; uniform sampler2D uMap; varying vec4 vLightClip; varying vec3 vSurface; varying vec3 vView; varying vec2 vThreads; uniform sampler2D uWeave; uniform sampler2D uLustre;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 norm=normalize(vSurface);
      if(!gl_FrontFacing)norm=-norm;
      float gloss=0.;float gold=0.;vec3 fibre=vec3(0.,1.,0.);
      ${texture?`
        vec3 dx=dFdx(vView),dy=dFdy(vView);
        vec2 tx=dFdx(vThreads),ty=dFdy(vThreads);
        vec3 P=cross(dy,norm),Q=cross(norm,dx);
        vec3 S=P*tx.x+Q*ty.x,T=P*tx.y+Q*ty.y;
        float denom=inversesqrt(max(max(dot(S,S),dot(T,T)),1.e-16));
        vec3 local=texture2D(uWeave,vThreads).xyz*2.-1.;
        if(dot(T,T)>1.e-16)fibre=normalize(T);
        norm=normalize(norm*max(local.z,.27)+.71*denom*(S*local.x+T*local.y));
        vec2 response=texture2D(uLustre,vThreads).gb;
        gloss=1.-response.x;gold=response.y;
      `:''}
      float sun=dot(norm,uSun);
      float shade=0.;
      if(uMask>.5){
        vec3 p=vLightClip.xyz/max(.0001,vLightClip.w);
        vec2 uv=p.xy;
        float z=p.z-.0004-uBlur*(.36+1.24*(1.-max(0.,sun)));
        for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
          float sampleZ=texture2D(uMap,uv+vec2(float(i),float(j))*uBlur).r;
          shade+=smoothstep(.0,.0013,z-sampleZ)*(i==0?.5:.25)*(j==0?.5:.25);
        }
        shade*=smoothstep(-.1,.4,sun);
      }
      float border=1.-abs(norm.z);
      float rim=pow(clamp(border,0.,1.),4.);
      float intensity=.54+.17*smoothstep(-.4,.56,sun)+.29*smoothstep(.02,.16,sun);
      float keyRim=pow(clamp(dot(norm,normalize(vec3(.69,.46,-.57))),0.,1.),2.);
      float frost=pow(clamp(dot(norm,normalize(vec3(.91,.18,.11))),0.,1.),3.);
      vec3 c=outgoingLight;
      float bounce=max(0.,dot(norm,normalize(vec3(-.25,.285,1.))));
      float highlight=pow(bounce,9.+gloss*34.);
      ${texture?`
        c*=1.078;
        c+=highlight*(.009+.093*gloss*gloss)*vec3(1.,.79,.92);
        c+=gold*(.069+.18*highlight)*vec3(1.,.6,.41);
      `:''}
      ${kind==='skin'?`
        float soften=smoothstep(-.55,.48,sun);
        float fillLight=mix(soften,smoothstep(-.16,.22,sun),${face?'.14':'.31'});
        c*=mix(vec3(.879,.661,.734),vec3(1.028,.99,.988),fillLight);
        c*=1.-${hand?'.221':'.096'}*rim;
        c+=vec3(.081,.036,.027)*frost;
        c+=vec3(.034,.009,.009)*pow(max(0.,norm.z),3.);
        ${hand?'c*=vec3(1.0,.95,.95)-.109*(1.-max(0.,norm.z));':''}
      `:kind==='hair'?`
        c*=mix(vec3(.79,.49,.59),vec3(1.03,.984,1.015),smoothstep(-.33,.18,sun));
        vec3 h=normalize(uSun+vec3(0.,0.,1.62));
        float a=abs(dot(h,fibre));
        float sheen=pow(max(0.,1.-a*a),32.)*smoothstep(.11,.76,sun);
        float layer=pow(abs(dot(fibre,normalize(vec3(-.31,-.27,.93)))),2.);
        float sparkle=pow(max(0.,1.-layer),55.)*smoothstep(.13,.96,sun);
        c*=vec3(.951,.923,.962);
        c+=vec3(.106,.079,.095)*sheen*(.45+gloss);
        c+=vec3(.109,.069,.061)*smoothstep(.48,.97,sparkle)*gloss;
        c*=1.-.077*(1.-smoothstep(-.06,.34,sun));
        c+=vec3(.141,.105,.147)*frost;
        c=mix(c,vec3(.083,.017,.041),rim*.48);
      `:kind==='metal'||kind==='ruby'?`
        c*=.64+.44*sun;
        c+=vec3(.94,.77,.53)*(.84*pow(max(0.,dot(norm,normalize(vec3(-.32,.37,1.)))),25.)+.45*rim);
      `:`
        c*=intensity;
        c+=vec3(.046,.018,.036)*pow(1.-abs(norm.z),2.)*(.46+gloss);
        c+=vec3(.049,.018,.036)*rim+vec3(.072,.032,.066)*frost;
        c+=vec3(.054,.031,.064)*keyRim;
        c+=vec3(.081,.053,.085)*pow(max(0.,dot(norm,normalize(vec3(-.22,.5,1.)))),19.)*${kind==='satin'?'1.':'.24'};
      `}
      c*=uTint*(vec3(1.)-shade*uCut);
      c+=uEdge*(.44*rim+.615*keyRim+.41*frost)*smoothstep(.0,.16,.03+c.r+c.b);
      ${face?`
        float x=min(vThreads.x,1.-vThreads.x);
        vec2 cheek=(vec2(x,vThreads.y)-vec2(.1,.253))/vec2(.064,.062);
        float blush=exp(-dot(cheek,cheek));
        c=mix(c,vec3(1.,.181,.289),blush*(uFlush*.411+.022));
      ` : ''}
      outgoingLight=c;
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey=()=>kind+(texture?'_textured':'_flat')+(face?'_face':hand?'_hand':'');
  return mat;
}

export async function character(url,citySource=null){
  const loader=new GLTFLoader();
  // Offline animation baking and rig checks don't require a browser GPU.
  // Keep the material layout but don't decode the PNGs in Node.js.
  if(typeof document==='undefined')loader.register(()=>({
    name:'VESPER_offline',loadTexture(){return Promise.resolve(new T.Texture())}
  }));
  const asset=url instanceof ArrayBuffer ? await loader.parseAsync(url,'') : await loader.loadAsync(url);
  const root=asset.scene;
  root.updateMatrixWorld(true);
  if(!citySource&&typeof document!=='undefined'&&typeof url==='string'&&url.endsWith('Crimson.glb')){
    citySource=url.slice(0,-11)+'Citywear.glb';
  }
  if(citySource){
    const garment=citySource instanceof ArrayBuffer?await loader.parseAsync(citySource,''):await loader.loadAsync(citySource);
    const suits=[];
    let skeleton;
    root.traverse(n=>{if(n.isSkinnedMesh)skeleton??=n.skeleton});
    garment.scene.traverse(n=>{if(n.isSkinnedMesh)suits.push(n)});
    for(const piece of suits){
      const ids=piece.skeleton.bones;
      if(ids.length!==skeleton.bones.length||ids.some((b,i)=>b.name!==skeleton.bones[i].name))throw Error('Городской комплект не подходит к этому скелету.');
      piece.bind(skeleton,piece.bindMatrix);
      root.add(piece);piece.visible=false;
    }
  }
  const bones={},meshes=[],light=createLight();
  root.traverse(p=>{
    if(p.isBone){
      const world=p.getWorldQuaternion(new T.Quaternion());
      bones[p.name]={node:p,world,inverse:world.clone().invert(),q:p.quaternion.clone(),position:p.position.clone()};
    }
    if(!p.isMesh)return;
    const original=p.material;
    p.material=dressMaterial(p,light);
    original.dispose();
    p.frustumCulled=false;
    meshes.push(p);
  });
  const temp=new T.Quaternion(),euler=new T.Euler();
  function rotate(name,x,y,z){
    const bone=bones[name.replaceAll('.','')];
    if(!bone)return;
    temp.setFromEuler(euler.set(x,y,z,'XYZ'));
    bone.node.quaternion.copy(bone.q).multiply(bone.inverse).multiply(temp).multiply(bone.world);
  }
  const targets=new Map();
  for(const obj of meshes){
    for(const [key,index] of Object.entries(obj.morphTargetDictionary||{})){
      if(!targets.has(key))targets.set(key,[]);
      targets.get(key).push([obj.morphTargetInfluences,index]);
    }
  }
  function expression(key,value){
    for(const [values,index] of targets.get(key)||[])values[index]=value;
  }
  return {root,bones,meshes,rotate,expression,light,animations:asset.animations};
}

export function costume(model,look='ruby',pins=true,cape=false,crown=false,court=false,roses=true,city=false){
  const light=look==='snow',violet=look==='lilac',emerald=look==='emerald',noir=look==='noir';
  for(const mesh of model.meshes){
    const {section,finish}=mesh.userData;
    if(section==='City'){mesh.visible=city;continue}
    if(section==='Accessory')mesh.visible=pins;
    if(section==='Dress')mesh.visible=!city||/^(TrailingRibbon|Signet|RingStone)/.test(mesh.name);
    if(section==='Boots')mesh.visible=!city;
    if(section==='Brooches')mesh.visible=!city&&roses;
    if(section==='Cape')mesh.visible=cape&&!city;
    if(section==='Roses')mesh.visible=roses;
    if(section==='Crown')mesh.visible=crown;
    if(section==='Court')mesh.visible=court&&!city;
    if(look===model.palette||!['Dress','Cape','Boots','Crown','Court','Roses','Brooches'].includes(section))continue;
    const attr=mesh.geometry.getAttribute('color');
    if(!attr)continue;
    if(!mesh.source)mesh.source=attr.clone();
    const src=mesh.source;
    if(!light&&!violet&&!emerald&&!noir)attr.copyArray(src.array);
    else for(let i=0;i<attr.count;i++){
      const r=src.getX(i),g=src.getY(i),b=src.getZ(i);
      const bright=Math.max(r,g,b);
      const gold=finish==='metal';
      const accent=finish==='ruby'||(r>g*2.7&&r>b*1.6);
      if(emerald){
        if(gold)attr.setXYZ(i,r,g*1.04,b*.97);
        else if(accent)attr.setXYZ(i,.039*r,.661*r,.461*r);
        else if(bright>.38)attr.setXYZ(i,.83*r,g*1.13,b*1.19);
        else attr.setXYZ(i,r*.46,g*1.54,b*1.09);
      }else if(noir){
        if(gold)attr.setXYZ(i,.64*r,.78*r,.96*r);
        else if(accent)attr.setXYZ(i,.11*r,.18*r,.57*r);
        else if(bright>.38)attr.setXYZ(i,.75*r,.86*r,.94*r);
        else attr.setXYZ(i,r*.38,g*.69,b*.77);
      }else if(gold)attr.setXYZ(i,light?g*.88:r,light?r*.84:g*1.09,light?r:b*1.3);
      else if(accent)attr.setXYZ(i,light?r*.13:r*.55,light?r*.64:r*.155,r*.99);
      else if(bright>.38)attr.setXYZ(i,r*.95,Math.min(1,g*1.13),Math.min(1,b*1.29));
      else if(light&&section!=='Boots'&&!/Foundation|SecondFlounce|Cord|Lining|WineSatin|ShoulderBraid/.test(mesh.name)){
        const value=Math.min(.99,.31+Math.sqrt(bright)*2.46);
        attr.setXYZ(i,value*.78,value*.9,value);
      }else if(light)attr.setXYZ(i,g*.88,b*1.4,b*2.34);
      else attr.setXYZ(i,r*1.29,g*1.46,b*2.49);
    }
    attr.needsUpdate=true;
  }
  model.palette=look;model.city=city;
}
