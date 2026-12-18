import fs from 'node:fs';
import {character} from '../Vesper/Renderer/crimson.mjs';
import {Life} from '../Vesper/Renderer/life.mjs';
import {Vector3} from '../Vesper/Vendor/three/build/three.module.js';

const bytes=fs.readFileSync('Crimson.glb');
const model=await character(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
for(const [action,time] of [['idle',1.64],['heart',1.6],['wave',1.46],['turn',1.9],['bow',1.46]]){
 const life=new Life(model);
 life.play(action);
 for(let i=0;i<30*time;i++)life.update(1/30);
 model.root.updateMatrixWorld(true);
 const pos=x=>x.node.getWorldPosition(new Vector3()).toArray().map(n=>(100*n).toFixed(1)).join(',');
 console.log(action);
 for(const side of ['L','R']){
   console.log(['Arm','Forearm','Hand','Finger%10','Finger%12','Foot','Tress%9'].map(k=>k+'='+pos(model.bones[k.includes('%')?k.replace('%',side):k+side])).join('  '));
 }
}

