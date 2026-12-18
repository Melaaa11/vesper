'use strict';
const fs=require('node:fs'),path=require('node:path');
const {spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..','..','outputs','Vesper','resources','app','VoiceDesign','Replies');
const speech=JSON.parse(fs.readFileSync('../cache-report.json'));
const ff=(args,samples)=>{
  const p=spawnSync('ffmpeg',['-hide_banner','-loglevel','error',...args,'-ac','1','-ar','48000','-f','s16le','pipe:1'],{input:samples,windowsHide:true,maxBuffer:40e6});
  if(p.status!==0)throw Error(p.stderr.toString());return p.stdout;
};
const lines=[];
for(let i=0;i<32;i++){
  const item=speech[i%5*(speech.length/5)+(i*19+3)%(speech.length/5)];
  const bytes=fs.readFileSync(path.join(root,item.file));
  lines.push(bytes.subarray(44),Buffer.alloc(i%2?12400:18804));
}
const talk=ff(['-f','s16le','-ac','1','-ar','24000','-i','pipe:0','-af','highpass=f=180,lowpass=f=4600,acompressor=threshold=0.1:ratio=4'],Buffer.concat(lines));
const song=ff(['-i','../RoseGarden.wav']);
const tones=ff(['-f','lavfi','-i','sine=frequency=250:duration=14:sample_rate=48000','-af','tremolo=f=2:d=0.95']);
const times=(k,n)=>Buffer.concat(Array.from({length:n},()=>k));
const dup=times(talk.subarray(0,48000*2*6),3);
const bell=times(Buffer.concat([song.subarray(0,20000),Buffer.alloc(67100)]),14);
const mix=(bytes,fn)=>{
  const data=Buffer.alloc(bytes.length);
  for(let i=0;i<data.length;i+=2)data.writeInt16LE(Math.round(Math.min(32767,Math.max(-32768,fn(bytes.readInt16LE(i),i)))),i);
  return data;
};
const samples={music:song,speech:talk,voicecall:dup,notification:bell,sine:tones,quiet:mix(song,v=>v*.084),
  talkOnMusic:mix(song,(v,i)=>.5*v+.92*talk.readInt16LE(i%talk.length)),
  sequence:Buffer.concat([talk.subarray(0,48000*2*12),song.subarray(0,48000*2*14),talk.subarray(0,48000*2*12),Buffer.alloc(48000*2*3)])};
const output={};
for(const [kind,input] of Object.entries(samples)){
  const start=Date.now();
  const p=spawnSync('../orbit-portable/VesperMotion.exe',['--calibrate','48000'],{input,windowsHide:true,maxBuffer:20e6});
  if(p.status!==0)throw Error(p.error?.message||p.stderr.toString());
  const list=output[kind]=p.stdout.toString().trim().split('\n').map(l=>JSON.parse(l));
  const stats=k=>{
    let vals=list.map(v=>v.score[k]).sort((a,b)=>a-b);
    return [0,.25,.5,.75,1].map(q=>Math.round(vals[Math.floor(q*(vals.length-1))]*1000)/1000).join('/');
  };
  console.log(kind,list.length,Date.now()-start,'ms, music',stats('music'),'speech',stats('speech'),'raw yes',list.filter(v=>v.score.music>.3).length);
}
fs.writeFileSync('../listening.json',JSON.stringify(output));

