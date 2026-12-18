// Retain the Blender data and bake the runtime rig into portable glTF animation channels.
import fs from 'node:fs';
import {optimise} from './optimise.mjs';
import {character} from '../Vesper/Renderer/crimson.mjs';
import {Life,durations} from '../Vesper/Renderer/life.mjs';
import {propBones,movedBones,scaledBones} from '../Vesper/Renderer/gestures.mjs';
import {Quaternion} from '../Vesper/Vendor/three/build/three.module.js';

const raw=fs.readFileSync('Crimson.glb');
const end=20+raw.readUInt32LE(12);
const json=JSON.parse(raw.subarray(20,end));
const model=await character(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
const buffers=[optimise(json,raw.subarray(end+8))];
let offset=buffers[0].length;
function store(data,type,bounds){
  const byteOffset=offset;
  const bytes=Buffer.from(new Float32Array(data).buffer);
  buffers.push(bytes);
  offset+=bytes.length;
  const bufferView=json.bufferViews.push({buffer:0,byteOffset,byteLength:bytes.length})-1;
  return json.accessors.push({bufferView,type,componentType:5126,count:data.length/({VEC4:4,VEC3:3,SCALAR:1}[type]),...bounds})-1;
}

const scene=json.scenes[json.scene||0];
const rig=json.nodes.find(n=>n.name==='Krul_Rig');
if(rig.translation||rig.rotation||rig.scale||rig.matrix)throw Error('Apply rig object transforms before export.');
rig.children=rig.children.filter(i=>{
  if(json.nodes[i].skin===undefined)return true;
  scene.nodes.push(i);
  return false;
});
// De-duplicate texture references so renderers can share each GPU upload.
const textures=[],seen=new Map();
const remap=json.textures.map(t=>{
  const id=[t.source,t.sampler].join('/');
  if(!seen.has(id))seen.set(id,textures.push(t)-1);
  return seen.get(id);
});
for(const mat of json.materials){
  for(const reference of [mat.normalTexture,mat.pbrMetallicRoughness?.baseColorTexture,mat.pbrMetallicRoughness?.metallicRoughnessTexture])
    if(reference)reference.index=remap[reference.index];
}
json.textures=textures;
json.animations=[];
const trackSources=[];
json.nodes.forEach(({name,mesh},node)=>{
  const key=name?.replaceAll('.','');
  const bone=model.bones[key];
  if(bone){
    trackSources.push({node,path:'rotation',type:'VEC4',get:()=>bone.node.quaternion.clone().normalize().toArray(),base:bone.q.toArray()});
    if(movedBones.includes(key))trackSources.push({node,path:'translation',type:'VEC3',get:()=>bone.node.position.toArray(),base:bone.position.toArray()});
    if(scaledBones.includes(key)){
      const hidden=propBones.includes(key)?[.00001,.00001,.00001]:[1,1,1];
      json.nodes[node].scale=hidden;
      trackSources.push({node,path:'scale',type:'VEC3',get:()=>bone.node.scale.toArray(),base:hidden});
    }
  }
  if(mesh!==undefined){
    const object=model.meshes.find(m=>m.name===key);
    if(!object)throw Error('Missing mesh '+name);
    if(object.morphTargetInfluences?.length){
      trackSources.push({node,path:'weights',type:'SCALAR',get:()=>object.morphTargetInfluences.slice(),base:object.morphTargetInfluences.map(()=>0)});
    }
  }
});
const fps=24;
for(const [name,duration] of Object.entries(durations)){
  const life=new Life(model);
  const clip={name,channels:[],samplers:[]};
  const frameCount=Math.round(duration*fps);
  const times=Array.from({length:frameCount+1},(_,i)=>i*duration/frameCount);
  const input=store(times,'SCALAR',{min:[0],max:[duration]});
  const tracks=trackSources.map(s=>({...s,values:[]}));
  // Start with a relaxed pose, pre-rolling the damped chains.
  for(let f=0;f<18;f++)life.update(1/fps);
  life.play(name);
  for(let i=0;i<times.length;i++){
    const t=times[i];
    life.update(i?duration/frameCount:.0001,{x:.18*Math.sin(t*1.72),y:.07*Math.cos(t*1.33)});
    for(const track of tracks)track.values.push(track.get());
  }
  for(const {node,path,type,base,values} of tracks){
    const owner=json.nodes[node].name?.replaceAll('.','');
    const required={Locket:'heart',Folio:'book',Noctis:'bat',Console:'keys',Throne:'sit',Leaf:'book',FlutterL:'bat',FlutterR:'bat',TapL:'keys',TapR:'keys',...{"Teacup":"tea","Saucer":"tea","Mallow":"kitten","Gamepad":"arcade","Parasol":"parasol","Letter":"letter","Pocket":"clock","KitEyeL":"kitten","KitEyeR":"kitten","KitEarL":"kitten","KitEarR":"kitten","KitHead":"kitten","KitTail":"kitten","KitTailEnd":"kitten","PawL":"kitten","PawR":"kitten","Aroma0":"tea","Aroma1":"tea","Aroma2":"tea","Minute":"clock","Hour":"clock","StickL":"arcade","StickR":"arcade","CanopyPivot":"parasol","Bouquet":"bloom","SilkEndL":"bloom","SilkEndR":"bloom","Faerie0":"butterfly","Fritillary0L":"butterfly","Fritillary0R":"butterfly","Faerie1":"butterfly","Fritillary1L":"butterfly","Fritillary1R":"butterfly","Faerie2":"butterfly","Fritillary2L":"butterfly","Fritillary2R":"butterfly"}}[owner];
    if(required&&name!==required&&!(owner==='Throne'&&name==='sleep'))continue;
    if(values.every(vals=>vals.every((value,i)=>Math.abs(value-base[i])<.000008)))continue;
    for(let i=1;i<values.length;i++){
      const v=values[i],prev=values[i-1];
      const w=Math.min(1,Math.max(0,1-(duration-times[i])/(name==='idle'?1.1:.38)));
      const blend=w*w*(3-2*w);
      if(path==='rotation'){
        const q=new Quaternion().fromArray(v).slerp(new Quaternion().fromArray(values[0]),blend);
        values[i]=q.toArray().map(x=>q.dot(new Quaternion().fromArray(prev))<0?-x:x);
      }else if(blend)values[i]=v.map((x,j)=>x+(values[0][j]-x)*blend);
    }
    const output=store(values.flat(),type);
    const sampler=clip.samplers.push({input,output,interpolation:'LINEAR'})-1;
    clip.channels.push({sampler,target:{node,path}});
  }
  console.log(clip.name,clip.channels.length,'channels',frameCount,'frames');
  json.animations.push(clip);
}
json.asset.extras={author:'Vesper',title:'Crimson · Krul',source:'Blender 4.5 / Atelier'};
json.buffers[0].byteLength=offset;
const j=Buffer.from(JSON.stringify(json));
const header=Buffer.alloc(20),pad=Buffer.alloc((4-j.length%4)%4,32),binaryHeader=Buffer.alloc(8);
header.write('glTF');header.writeUInt32LE(2,4);
header.writeUInt32LE(28+j.length+pad.length+offset,8);
header.writeUInt32LE(j.length+pad.length,12);
header.write('JSON',16);
binaryHeader.writeUInt32LE(offset,0);binaryHeader.write('BIN\0',4);
const result=Buffer.concat([header,j,pad,binaryHeader,...buffers]);
const check=await character(result.buffer.slice(result.byteOffset,result.byteOffset+result.byteLength));
if(check.animations.length!==Object.keys(durations).length||Object.keys(check.bones).length<170)throw Error('Incomplete file');
fs.writeFileSync('../Vesper/Assets/Crimson.glb',result);
console.log('File',result.length,'bytes',check.meshes.length,'meshes',Object.keys(check.bones).length,'joints');

