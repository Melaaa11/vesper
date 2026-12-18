// Retain the Blender data and bake the runtime rig into portable glTF animation channels.
import fs from 'node:fs';
import {optimise} from './optimise.mjs';
import {character} from '../Vesper/Renderer/crimson.mjs';
import {Life,durations} from '../Vesper/Renderer/life.mjs';
import {propBones,movedBones,scaledBones} from '../Vesper/Renderer/gestures.mjs';
import {Quaternion} from '../Vesper/Vendor/three/build/three.module.js';

const raw=fs.readFileSync('Citywear.glb');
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
json.asset.extras={author:'Vesper',title:'Citywear · Krul',source:'Blender 4.5 / Atelier'};
json.buffers[0].byteLength=offset;
const j=Buffer.from(JSON.stringify(json));
const header=Buffer.alloc(20),pad=Buffer.alloc((4-j.length%4)%4,32),binaryHeader=Buffer.alloc(8);
header.write('glTF');header.writeUInt32LE(2,4);
header.writeUInt32LE(28+j.length+pad.length+offset,8);
header.writeUInt32LE(j.length+pad.length,12);
header.write('JSON',16);
binaryHeader.writeUInt32LE(offset,0);binaryHeader.write('BIN\0',4);
const result=Buffer.concat([header,j,pad,binaryHeader,...buffers]);
fs.writeFileSync('../Vesper/Assets/Citywear.glb',result);
