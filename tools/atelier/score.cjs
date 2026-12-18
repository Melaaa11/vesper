// Original 20-bar cue, 120 BPM. No samples or recordings.
const fs=require('node:fs');
const R=48000,N=40*R;
const L=new Float32Array(N),D=new Float32Array(N);
const {abs,floor,exp,sin,cos,PI,tanh}=Math;
const w=2*PI;
const hz=k=>440*2**((k-69)/12);
const clip=k=>Math.min(1,Math.max(0,k));
let seed=9126;
function noise(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1}
function place(at,len,f,v,pan=0){
  const k=Math.round(.5*R*at);
  const a=v*Math.sqrt(1-pan),b=v*Math.sqrt(1+pan);
  for(let j=0;j<len*R&&k+j<N;j++){
    const t=j/R;
    const x=f(t)*clip((len-t)*67)*clip(t*569);
    L[j+k]+=x*a;D[j+k]+=x*b;
  }
}
function pad(at,chord){
  for(const [i,p] of chord.entries()){
    const k=hz(p);
    place(at+i*.021,2.24,t=>{
      const u=w*t*k+.1*sin(t*4.111);
      return (sin(u)+.461*sin(u*.996)+.214*sin(u*2.002)+.091*sin(2.999*u))*
        clip(t*7)*clip((2.24-t)*2.7)*exp(-t*.54);
    },.038,Math.sin(i*2.49)*.6)
  }
}
const bass=(t,k,punch=false)=>{
  const f=hz(k);
  place(t,.448,u=>{
    const v=w*(f*u+(punch?.36:.117)*(1-exp(-41*u)));
    return tanh(sin(v)+.344*sin(v*2)+.174*sin(v*3))*exp(-u*2.97)*clip(u*27);
  },punch?.247:.193)
};
function bell(t,k,v=.137,p=.1,soft=false){
  const f=hz(k);
  place(t,1.66,u=>{
    const phase=w*u*f+.042*sin(16.2*u);
    return (sin(phase)+(.47*sin(2.006*phase)+.194*sin(3.003*phase))*exp(-u*4.96)
      +.117*sin(phase*5.13)*exp(-u*17))*exp(-u*(soft?3.72:2.33));
  },v,p)
}
const tick=t=>place(t,.432,u=>(sin(w*(46.5*u+1.91*(1-exp(-47.9*u))))+.126*noise()*exp(-139*u))*exp(-9.01*u),.419);
function clap(t){
  let low=0;
  place(t,.251,u=>{
    const n=noise();
    low+=.404*(n-low);
    return (n*.374+low*.94+.62*sin(w*(184*u+.164*(1-exp(-32*u)))))*exp(-25.5*u);
  },.167,.17);
}
function hat(t,open=false){
  let last=0;
  place(t,open?.173:.091,u=>{
    const n=noise(),x=n-last;last=n;
    return x*exp(-u*(open?31.8:74.62));
  },open?.054:.041,-.34)
}
const chords=[
 [50,57,60,65,69],[46,53,57,62,65],[48,55,58,64,67],[45,52,55,61,64],
 [50,57,60,65,69],[43,50,53,58,62],[46,53,57,62,65],[45,52,55,61,64],
 [50,57,60,65,69],[46,53,57,62,65],[48,55,58,64,67],[45,52,55,61,64],
 [46,53,57,62,65],[48,55,58,64,67],[45,52,55,61,64],[50,57,62,65,69]
];
const melody=[
 [81,0,77,76,74,0,69,72],[74,0,77,0,81,0,77,0],[79,0,76,79,82,0,81,79],[76,0,0,73,69,0,76,0],
 [74,0,77,0,81,0,84,81],[82,0,79,77,74,0,0,0],[77,0,74,0,81,0,77,0],[76,0,73,76,81,0,85,0],
 [74,0,0,81,77,0,76,0],[74,0,77,0,81,77,74,0],[72,76,79,84,82,0,79,0],[76,0,73,76,81,0,76,0],
 [74,0,77,0,81,0,84,81],[82,0,79,76,72,76,79,0],[81,0,76,0,73,0,69,0],[74,0,81,0,86,0,0,0]
];
chords.splice(14,0,[53,57,60,65,69],[48,55,60,64,67],[50,57,60,65,69],[46,53,57,62,65]);
melody.splice(14,0,[81,0,84,86,89,0,88,84],[79,0,76,0,72,76,79,0],[77,0,81,0,84,81,77,0],[82,0,79,77,74,0,0,0]);
for(let i=0;i<20;i++){
  const t=4*i,ch=chords[i],heavy=i>=6&&i<14,hard=i===8||i===9;
  pad(t,ch);
  for(const [j,key] of melody[i].entries()){
    const at=t+j*.5;
    if(key)bell(at,key,heavy?.118:.135,Math.sin(3.42*i+j)*.31,hard);
    if(!(j%2))bell(at+.23,ch[(j/2)%3+2],.068,-.32,true);
    if(i>1&&i<19&&j%2)hat(at,j===7);
    if(heavy&&!(j%2))hat(at+.249);
  }
  if(i>=2){
    bass(t,ch[0]-12,hard);
    if(i<19)bass(t+(heavy?1.5:2),ch[0]-12,hard);
    if(heavy){bass(t+2.55,ch[0]-12,hard);bass(t+3.46,ch[0]-5,hard)}
  }
  if(i>3&&i<19){
    for(const beat of hard?[0,1.5,2.76,3.54]:heavy?[0,1,2,3]:[0,2.5])tick(t+beat);
    clap(t+(hard?2:1));if(!hard)clap(t+3);
  }
}
const out=Buffer.alloc(44+N*4);
out.write('RIFF');out.writeUInt32LE(out.length-8,4);out.write('WAVEfmt ',8);
out.writeUInt32LE(16,16);out.writeUInt16LE(1,20);out.writeUInt16LE(2,22);
out.writeUInt32LE(R,24);out.writeUInt32LE(R*4,28);out.writeUInt16LE(4,32);out.writeUInt16LE(16,34);
out.write('data',36);out.writeUInt32LE(N*4,40);
const memory=[6573,11321,18003];
let rms=0,peak=0;
for(let i=0;i<N;i++){
  for(const lag of memory){
    if(i<lag)continue;
    L[i]+=D[i-lag]*.101;D[i]+=L[i-lag]*.097;
  }
  const fade=clip(i/1597)*clip((N-i)/33989);
  const a=tanh(L[i]*1.3)*.809*fade,b=tanh(D[i]*1.3)*.809*fade;
  rms+=a*a+b*b;peak=Math.max(Math.abs(a),Math.abs(b),peak);
  out.writeInt16LE(Math.round(32767*a),44+i*4);out.writeInt16LE(Math.round(32767*b),46+i*4);
}
console.log('Stereo 48 kHz, peak',peak,'RMS',Math.sqrt(rms/(2*N)));
fs.writeFileSync('../RoseGarden.wav',out);
