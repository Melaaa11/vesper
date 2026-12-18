const test=require('node:test');
const assert=require('node:assert/strict');
test('the eyes acquire a target before the neck, and the neck catches up',async()=>{
  const {Attention}=await import('../Renderer/attention.mjs');
  const a=new Attention();
  for(let i=0;i<24;i++)a.tick(1/60,{});
  let f;
  for(let i=0;i<4;i++)f=a.tick(1/60,{x:.92,y:-.74});
  assert.ok(f.eyeX>.81&&f.eyeY<-.68&&Math.abs(f.turn)<.01&&Math.abs(f.tilt)<.01);
  for(let i=0;i<42;i++)f=a.tick(1/60,{x:.92,y:-.74});
  assert.ok(f.turn>.8&&f.tilt<-.6);
});
test('speech pauses include an eyelid cue and head response',async()=>{
  const {Attention}=await import('../Renderer/attention.mjs');
  const a=new Attention();
  let blink=0,nod=0,release=0;
  for(let i=0;i<60;i++){
    const f=a.tick(1/60,{speaking:true,speech:i<20?{open:.49}:0});
    if(i>20){blink=Math.max(blink,f.blink);nod=Math.max(nod,f.nod);release=Math.max(release,f.release)}
  }
  assert.ok(blink>.98&&nod>.048&&release>.88);
});
