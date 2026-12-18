'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const path=require('node:path');
const fs=require('node:fs');
let model,Life,durations,Vector3,AnimationMixer;
test.before(async()=>{
  const {character}=await import('../Renderer/crimson.mjs');
  ({Life,durations}=await import('../Renderer/life.mjs'));
  ({Vector3,AnimationMixer}=await import('../Vendor/three/build/three.module.js'));
  const b=fs.readFileSync(path.resolve(__dirname,'../Assets/Crimson.glb'));
  model=await character(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
});
const mesh=name=>model.meshes.find(m=>m.name===name);
const bone=id=>model.bones[id].node;
const amount=(o,k)=>o.morphTargetInfluences[o.morphTargetDictionary[k]];
const steps=(l,seconds,data={},fps=60)=>{
  for(let i=0;i<seconds*fps;i++)l.update(1/fps,data);
  model.root.updateMatrixWorld(true);
};
test('the dress, hair, ribbons and cape move relative to their anchor, while feet keep contact',()=>{
  const l=new Life(model);
  const parts=[['PonytailL','Head'],['KnifePleats','Hips'],['VelvetTrain','Chest'],['TrailingRibbonL','Head'],['LaceCuffsR','ForearmR']];
  const samples=parts.map(()=>[]),ranges=[0,0,0,0,0];
  const v=new Vector3();
  for(let frame=0;frame<65;frame++){
    steps(l,.1);
    const footY=bone('FootL').getWorldPosition(new Vector3()).y;
    assert.ok(footY>.089&&footY<.1);
    parts.forEach(([name,root],j)=>{
      const m=mesh(name);
      m.skeleton.update();
      const inv=bone(root).matrixWorld.clone().invert();
      const points=samples[j];
      for(let i=0;i<m.geometry.attributes.position.count;i+=83){
        m.getVertexPosition(i,v).applyMatrix4(m.matrixWorld).applyMatrix4(inv);
        if(!points[i])points[i]=v.clone();
        ranges[j]=Math.max(ranges[j],points[i].distanceTo(v)*400/1.84);
      }
    });
  }
  console.log('relative displacement px',ranges.map(n=>Math.round(n)));
  assert.ok(ranges[0]>25&&ranges[1]>7&&ranges[2]>14&&ranges[3]>15&&ranges[4]>3);
});
test('an autonomous session includes separate scenes, independent smiles, eyelids and gaze',()=>{
  const events=[];
  const l=new Life(model,{autonomous:true,onAction:n=>events.push(n)});
  l.play('wave',true);
  let blink=0,smile=0,bat=0,folio=0;
  for(let i=0;i<116*30;i++){
    l.update(1/30);
    blink=Math.max(blink,amount(mesh('IrisL'),'Blink.L'));
    smile=Math.max(smile,amount(mesh('LipSync'),'Laugh'));
    bat=Math.max(bat,bone('Noctis').scale.x);
    folio=Math.max(folio,bone('Folio').scale.x);
  }
  for(const name of ['wave','hair','bat','book','giggle','sit','walk','tea','kitten','parasol','arcade'])assert.ok(events.includes(name),name);
  assert.ok(blink>.92&&smile>.14&&bat>.97&&folio>.97);
  l.behaviour.configure('manual');
  steps(l,23,{},30);
  assert.equal(l.action,'idle');
  steps(l,1,{x:.92,y:.37});
  const q=bone('GazeL').quaternion.clone();
  steps(l,1,{x:-.92,y:-.54});
  assert.ok(q.angleTo(bone('GazeL').quaternion)>.035);
  l.play('book');steps(l,2.4);
  assert.equal(l.action,'book');
});
test('sustained edge seating stays attached, turns a page and never shows the freestanding seat',()=>{
  const l=new Life(model,{autonomous:true});
  let previous,sawBook=false,sawMotion=false;
  for(let i=0;i<48*30;i++){
    l.update(1/30,{edge:true});
    const foot=bone('LowerLegL').quaternion;
    if(i>54){
      assert.ok(amount(mesh('KnifePleats'),'Seated')>.9);
      assert.equal(l.action,'sit');
      if(previous){
        const d=foot.angleTo(previous);
        assert.ok(d<.15,'leg phase discontinuity '+d);
        if(d>.018)sawMotion=true;
      }
    }
    previous=foot.clone();
    if(bone('Folio').scale.x>.9)sawBook=true;
    assert.ok(bone('Throne').scale.x<.001);
  }
  assert.ok(sawBook&&sawMotion);
  steps(l,1.67);
  assert.ok(amount(mesh('KnifePleats'),'Seated')<.06);
});
test('typing, touch and playback interrupt or release automatic activities',()=>{
  const l=new Life(model,{autonomous:true});
  steps(l,2.1,{writing:true});
  assert.equal(l.action,'keys');assert.ok(bone('Console').scale.x>.9);
  steps(l,1.8);
  assert.notEqual(l.action,'keys');
  steps(l,1.1,{listening:true});assert.equal(l.action,'listen');
  steps(l,1.1,{music:true,tempo:102});assert.equal(l.action,'dance');
  steps(l,.52,{held:true,wind:1});
  assert.equal(l.action,'idle');
  steps(l,1.39);
  steps(l,.21,{hover:true,petStroke:.8});
  assert.equal(l.action,'giggle');
});
test('quaternion interpolation stays on the same arc during each gesture and across interruptions',()=>{
  const l=new Life(model);
  const names=['ArmL','ArmR','ForearmL','ForearmR','HandL','HandR','Head','UpperLegL','LowerLegR'];
  let peak=0;
  for(const name of Object.keys(durations)){
    l.play(name);
    let last=null;
    for(let i=0;i<durations[name]*60;i++){
      l.update(1/60);
      const pose=names.map(id=>bone(id).quaternion.clone());
      if(last)for(let k=0;k<pose.length;k++)peak=Math.max(peak,pose[k].angleTo(last[k]));
      last=pose;
    }
  }
  console.log('peak joint step at 60 fps',Math.round(peak*180/Math.PI),'degrees');
  assert.ok(peak<.46,peak);
});
test('skinned props are present only for their own baked clips',()=>{
  const player=new AnimationMixer(model.root);
  const props={heart:'Locket',bat:'Noctis',book:'Folio',keys:'Console',sit:'Throne',tea:'Teacup',arcade:'Gamepad',parasol:'Parasol',kitten:'Mallow',letter:'Letter',clock:'Pocket'};
  for(const name of Object.values(props))bone(name).scale.setScalar(.00001);
  for(const clip of model.animations){
    const action=player.clipAction(clip);
    action.play();player.update(clip.duration*.44);
    for(const [name,id] of Object.entries(props)){
      const scale=bone(id).scale.x;
      assert.ok(name===clip.name||id==='Throne'&&clip.name==='sleep'?scale>.91:scale<.0005,clip.name+' / '+name);
    }
    action.stop();
  }
  player.stopAllAction();
});


test('direct communication, touch and drag always beat a sustained music signal, with a quiet interval before resuming',()=>{
  const l=new Life(model,{autonomous:true});
  const song={music:true,tempo:102,genre:'rap',beat:.84,energy:.5};
  const go=(t,params={},expected)=>{
    steps(l,t,{...song,...params});
    if(expected)assert.equal(l.action,expected,JSON.stringify(params));
  };
  go(1,{},'rap');
  go(.3,{listening:true},'listen');
  go(.12,{},'idle');
  go(1.7,{},'rap');
  go(.7,{speaking:true,speech:{open:.34}},'idle');
  go(.84,{},'idle');
  go(.6,{},'rap');
  go(.16,{writing:true},'keys');
  go(1.4,{thinking:true},'keys');
  go(.15,{interruptTo:l.time+.44},'idle');
  go(1.94,{},'rap');
  go(.16,{held:true},'idle');go(1.31,{},'rap');
  go(.27,{edge:true},'sit');go(1.96,{},'rap');
  go(.13,{hover:true,petStroke:.8},'giggle');
  go(2,{},'giggle');go(3.43,{},'rap');
  l.play('kitten');go(2.6,{},'kitten');
  l.play('waltz');go(.2,{speaking:true},'idle');
  l.play('melancholy');go(.18,{thinking:true},'keys');
  l.play('waltz');go(.21,{listening:true},'listen');
  go(1.79,{},'rap');go(.85,{music:false},'idle');
  l.play('rap');go(.4,{speaking:true,danceReply:l.time+2.6},'rap');
  go(.2,{interruptTo:l.time+.31},'idle');
  l.behaviour.configure('manual');
  go(1.6,{},'idle');
});
test('idle activities cannot silently start a dance, even when the shuffle bag cycles',async()=>{
  const {dances}=await import('../Renderer/choreography.mjs');
  const l=new Life(model,{autonomous:true});
  for(const mode of ['lively','quiet']){
    l.behaviour.configure(mode);
    for(let i=0;i<2000;i++){
      const n=l.behaviour.next();
      assert(!dances.includes(n)&&n!=='dance');
    }
  }
});
