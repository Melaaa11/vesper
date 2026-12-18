import fs from 'node:fs';
import {character} from '../Vesper/Renderer/crimson.mjs';
import {Life,durations} from '../Vesper/Renderer/life.mjs';
import {Vector3,Quaternion} from '../Vesper/Vendor/three/build/three.module.js';
const raw=fs.readFileSync('Crimson.glb');
const m=await character(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
const b=m.bones;
const watch=Object.keys(b).filter(n=>/^(Hips|Spine|Shoulder|Arm|Forearm|Hand|Head|UpperLeg|LowerLeg|Foot|Tress|Wisp|Cravat|Streamer|Master|Cuff|Gaze|Chest|Train|Finger)/.test(n));
const posWatch=Object.keys(b).filter(n=>/^(Hand|Forearm|Foot|TressL9|TressR9|Finger[LR]12|GazeL)$/.test(n)||/^(Hand|Forearm|Foot)[LR]$/.test(n));
const fps=60;
for(const name of (process.argv.slice(2).length?process.argv.slice(2):Object.keys(durations))){
  const l=new Life(m,{autonomous:name==='edge'});
  let peaks={},posPeaks={},prev={},posPrev={};
  if(name!=='edge')l.play(name);
  for(let f=0;f<(durations[name]||48)*fps;f++){
    l.update(1/fps,name==='edge'?{edge:true}:{});
    m.root.updateMatrixWorld(true);
    for(const n of watch){
      const q=b[n].node.quaternion;
      if(f>2){
        const d=q.angleTo(prev[n])*180/Math.PI;
        if(!peaks[n]||d>peaks[n].d)peaks[n]={d,t:f/fps};
      }
      prev[n]=q.clone();
    }
    for(const n of posWatch){
      const p=b[n].node.getWorldPosition(new Vector3());
      if(f>2){
        const d=p.distanceTo(posPrev[n])*100;
        if(!posPeaks[n]||d>posPeaks[n].d)posPeaks[n]={d,t:f/fps};
      }
      posPrev[n]=p;
    }
  }
  const format=a=>Object.entries(a).sort((a,b)=>b[1].d-a[1].d).slice(0,3).map(([k,v])=>k+'='+v.d.toFixed(1)+'@'+v.t.toFixed(2)).join(' ');
  console.log(name,format(peaks),' / ',format(posPeaks));
}

