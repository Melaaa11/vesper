const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {setTimeout:pause}=require('node:timers/promises');
const {expand,splitText,waveBytes}=require('../Core/synth.cjs');
const {defaults,interpret}=require('../Core/skills.cjs');
const Voice=require('../Core/voice.cjs');

test('converts hours and minutes before Russian synthesis',()=>{
  assert.equal(expand('Сейчас 01:22.'),'Сейчас один час двадцать две минуты.');
  assert.equal(expand('11:00'),'одиннадцать часов ровно');
  assert.equal(expand('2 минуты'),'две минуты');
  const chunks=splitText('Я запомнила это. '.repeat(28));
  assert(chunks.length>=3&&chunks.every(v=>v.length<=132));
  assert.equal(chunks.join(' '),'Я запомнила это. '.repeat(28).trim());
  assert.throws(()=>waveBytes(Buffer.from('Not a wave')));
});

test('accepts a measured Vosk transcription of Krul, ignores an unrelated utterance',()=>{
  const text=[];
  const settings=defaults().settings;
  const voice=new Voice(settings,()=>{},s=>text.push(s));
  voice.mode='wake';
  voice.handle({type:'heard',id:0,text:'который сейчас час'});
  voice.handle({type:'heard',id:0,text:'круг который сейчас час'});
  assert.deepEqual(text,['который сейчас час']);
  assert.deepEqual(interpret(text[0],defaults()).steps,['time']);
  assert.deepEqual(interpret('улыбнись',defaults()).steps,['heart']);
  voice.close();
});

test('queues audio in order and interrupts a pending reply without resuming stale speech',async()=>{
  const audio=[];
  const voice=new Voice(defaults().settings,(k,v)=>{if(k==='audio')audio.push(v)},()=>{});
  voice.synth.render=async(_s,t)=>{await pause(15);return Buffer.from(t)};
  const text='Один длинный ответ разбит на несколько фраз. '.repeat(6);
  voice.speak('Не читать эту фразу.');
  voice.speak(text);
  await pause(120);
  const chunks=splitText(text);
  assert.equal(audio.length,1);
  for(const [i,t] of chunks.entries()){
    if(!audio[i])await pause(55);
    assert.equal(Buffer.from(audio[i].wave,'base64').toString('utf8'),t);
    voice.finished(audio[i].id);
  }
  assert.equal(voice.job,null);
  voice.speak(text);
  voice.silence();
  await pause(65);
  assert.equal(audio.length,chunks.length);
  voice.close();
});

test('loads the Blender export, all clips, facial shapes and all clothing states',async()=>{
  const {character,costume}=await import('../Renderer/crimson.mjs');
  const {Life,durations}=await import('../Renderer/life.mjs');
  const bytes=fs.readFileSync(path.resolve(__dirname,'../Assets/Crimson.glb'));
  const model=await character(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
  assert.deepEqual(model.animations.map(a=>a.name),Object.keys(durations));
  assert.equal(Object.keys(model.bones).length,226);
  assert.ok(!model.bones.neutral_bone);
  assert.ok(model.meshes.length>=102);
  for(const m of model.meshes){
    assert.ok(m.isSkinnedMesh,m.name);
    const w=m.geometry.attributes.skinWeight;
    for(let i=0;i<w.count;i++)assert.ok(Math.abs(w.getX(i)+w.getY(i)+w.getZ(i)+w.getW(i)-1)<.0002);
  }
  const dress=model.meshes.find(m=>m.name==='TailoredVelvet');
  const original=dress.geometry.attributes.color.array.slice();
  costume(model,'snow',false,true);
  assert.notDeepEqual(dress.geometry.attributes.color.array,original);
  assert.equal(model.meshes.find(m=>m.name==='Nightwings').visible,false);
  assert.equal(model.meshes.find(m=>m.name==='VelvetTrain').visible,true);
  costume(model,'lilac',true,true);
  costume(model,'ruby',true,false);
  assert.deepEqual(dress.geometry.attributes.color.array,original);
  assert.equal(model.meshes.find(m=>m.name==='VelvetTrain').visible,false);
  const life=new Life(model);
  const mouth=model.meshes.find(m=>m.name==='LipSync');
  const value=name=>mouth.morphTargetInfluences[mouth.morphTargetDictionary[name]];
  let visible=0;
  for(const [action,duration] of Object.entries(durations)){
    life.play(action);
    for(let frame=0;frame<duration*30;frame++){
      life.update(1/30,{x:Math.cos(frame*.07),y:Math.sin(frame*.05),wind:.6*Math.cos(frame*.16),
        speech:action==='talk'?{open:.76,round:.42,spread:.21}:0});
      if(value('OH')>.01)visible++;
      for(const b of Object.values(model.bones))assert.ok(Math.abs(b.node.quaternion.length()-1)<.0001);
      for(const m of model.meshes)if(m.morphTargetInfluences)assert(m.morphTargetInfluences.every(Number.isFinite));
    }
  }
  assert.ok(visible>50);
  life.play('turn');
  for(let i=0;i<60;i++)life.update(1/30);
  const last=model.bones.Master.node.quaternion.clone();
  life.play('wave');life.update(1/30);
  assert.ok(last.angleTo(model.bones.Master.node.quaternion)<.2,'transition jumped');
});

