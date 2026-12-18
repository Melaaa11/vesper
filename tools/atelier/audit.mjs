import fs from 'node:fs';
import {character} from '../Vesper/Renderer/crimson.mjs';
import {Life,durations} from '../Vesper/Renderer/life.mjs';
import {Vector3,Box3} from '../Vesper/Vendor/three/build/three.module.js';
const bytes=fs.readFileSync('../Vesper/Assets/Crimson.glb');
const model=await character(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
function pose(action,time,x=0,y=0){
  const life=new Life(model);
  life.play(action);
  for(let i=0;i<Math.round(30*time);i++)life.update(1/30,{x,y});
  model.root.updateMatrixWorld(true);
  for(const m of model.meshes)m.skeleton.update();
}
function assess(action,detect){
 const box=new Box3();
 const p=new Vector3(),v=new Vector3(),max=[];
 for(const m of model.meshes){
   const b=new Box3(),index=m.geometry.index,c=m.geometry.attributes.position.count;
   let longest=0,dest=[],n=0;
   const pts=[];
   for(let i=0;i<c;i++){
     m.getVertexPosition(i,p).applyMatrix4(m.matrixWorld);
     if(!isFinite(p.x+p.y+p.z))throw Error(m.name);
     b.expandByPoint(p);
     if(detect&&Math.abs(p.x)<.018&&p.y>.10&&p.y<.16)n++;
     if(detect)pts.push(p.clone());
   }
   if(detect){
    for(let i=0;i<index.count;i+=3){
      for(let k=0;k<3;k++){
        const a=pts[index.getX(i+k)],b=pts[index.getX(i+(k+1)%3)];
        if(a.distanceTo(b)>longest){longest=a.distanceTo(b);dest=[a,b]}
      }
    }
    const coords=dest.map(v=>v.toArray().map(val=>Math.round(val*1000)/10).join(',')).join(' / ');
    if(longest>.088||n)max.push(m.name+' '+longest.toFixed(3)+' '+coords+' hits='+n);
   }
   box.union(b);
 }
 console.log(action,...[...box.min,...box.max].map(n=>n.toFixed(2)));
 if(detect)console.log(max.join('\n'));
}
pose('turn',2.064);assess('reverse',true);
for(const [a,d] of Object.entries(durations)){
 pose(a,d*.42);
 assess(a,false);
}

