const {MusicGate}=require('../Vesper/Core/music-gate.cjs');
const assert=require('node:assert/strict');
const data=require('../listening.json');
const run=(name,sources={},media=null)=>{
  const gate=new MusicGate();
  let active=false,events=[];
  for(const {ms,score,bands} of data[name]){
    const res=gate.measure(bands.rms?bands.rms*1.92:0,{...bands,score},sources,media,ms,{});
    if(res.active!==active)events.push([ms,active=res.active,res.style]);
  }
  console.log(name,JSON.stringify(sources),events);
  return events;
};
for(const name of ['voicecall','speech','sine','notification']){
  assert.equal(run(name).length,0,name);
  assert.equal(run(name,{call:true}).length,0,name);
}
for(const name of ['music','quiet'])assert.equal(run(name).length,1,name);
assert.equal(run('music',{call:true}).length,0);
assert.equal(run('music',{call:true,player:true},{playing:true,type:'Music'}).length,1);
const series=run('sequence');
assert.ok(series.length===2&&series[0][0]>12000&&series[0][0]<16000&&series[1][0]>26000&&series[1][0]<28200);
run('talkOnMusic');
const locked=data.music.filter(o=>o.ms>4200&&Math.abs(o.bands.tempo?.bpm-120)<2).length;
console.log('120bpm agreement',locked,'of',data.music.filter(o=>o.ms>4200).length);
assert.ok(locked>100);

