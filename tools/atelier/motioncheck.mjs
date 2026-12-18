import fs from 'node:fs';
import {character} from '../Vesper/Renderer/crimson.mjs';
import {Life,durations} from '../Vesper/Renderer/life.mjs';
import {Vector3,Matrix4,Quaternion} from '../Vesper/Vendor/three/build/three.module.js';
const raw=fs.readFileSync('../Vesper/Assets/Crimson.glb');
const m=await character(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
function pose(l,dt,inp={}){
  l.update(dt,inp);
  m.root.updateMatrixWorld(true);
  for(const s of new Set(m.meshes.map(o=>o.skeleton)))s.update();
}
const at=(name)=>m.bones[name].node.getWorldPosition(new Vector3());
const v=new Vector3(),p=new Vector3();
for(const name of (process.argv.slice(2).length?process.argv.slice(2):Object.keys(durations))){
  const l=new Life(m);
  const low={},high={},result={},prev={};
  const get=(k,x)=>{low[k]=Math.min(low[k]??x,x);high[k]=Math.max(high[k]??x,x);};
  l.play(name);
  const groups=[['PonytailL','Head'],['KnifePleats','Hips'],['VelvetTrain','Chest'],['VelvetBows','Hips'],['TrailingRibbonL','Head'],['LaceCuffsL','ForearmL']];
  const meshes=groups.map(([id])=>m.meshes.find(o=>o.name===id));
  for(let f=0;f<durations[name]*30;f++){
    pose(l,1/30);
    if(f<18)continue;
    if(f%2===0){
      for(const side of ['L','R']){
        const key='LacqueredShoes'+side;
        const obj=m.meshes.find(o=>o.name===key);
        let y=Infinity;
        for(let i=0;i<obj.geometry.attributes.position.count;i+=9){
          obj.getVertexPosition(i,v);
          y=Math.min(y,v.y);
        }
        get('sole'+side,y*100);
      }
      get('left-tip',at('TressL9').x*100);get('right-tip',at('TressR9').x*100);
    }
    if(f%5===0){
      let left=0,right=0;
      for(const [j,[id,parent]] of groups.entries()){
        const inverse=m.bones[parent].node.matrixWorld.clone().invert();
        const obj=meshes[j];
        const pts=prev[id]??=[];
        for(let i=0;i<obj.geometry.attributes.position.count;i+=61){
          obj.getVertexPosition(i,p);
          if(id.startsWith('Pony')){
            left=Math.min(p.x,left);right=Math.max(p.x,right);
          }
          p.applyMatrix4(inverse);
          if(!pts[i])pts[i]={low:p.clone(),high:p.clone()};
          const pt=pts[i];
          pt.low.min(p);pt.high.max(p);
        }
      }
      get('extentL',right*100);
      for(const eye of ['IrisR','LipSync']){
        const o=m.meshes.find(o=>o.name===eye);
        for(let i=0;i<o.morphTargetInfluences.length;i++)get(eye+i,o.morphTargetInfluences[i]);
      }
    }
  }
  for(const [id] of groups){
    const ranges=prev[id].filter(Boolean).map(({low,high})=>low.distanceTo(high)*400/1.82).sort((a,b)=>a-b);
    result[id]=+ranges[Math.floor(ranges.length*.93)].toFixed(1);
  }
  console.log(name, 'feet cm',low.soleL.toFixed(1),low.soleR.toFixed(1),'to',high.soleL.toFixed(1),high.soleR.toFixed(1),'span', Math.round(high.extentL), 'tip cm',Math.round(high['left-tip']-low['left-tip']),Math.round(high['right-tip']-low['right-tip']),'px',Object.values(result).join('/'));
}

