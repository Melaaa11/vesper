'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const {walkPlan,anchorAt,chooseEdge,Pulse,Desktop}=require('../Core/desktop.cjs');
const {interpret,defaults}=require('../Core/skills.cjs');
const {emotion,motions}=require('../Core/gestures.cjs');
test('the 50 named actions and seating are callable in Russian',()=>{
  const state=defaults();
  for(const [key,[,spoken]] of Object.entries(motions)){
    assert.deepEqual(interpret('Крул, '+spoken+'!',state).steps,[key]);
  }
  assert.deepEqual(interpret('поиграй с мышкой',state).steps,['bat']);
  assert.deepEqual(interpret('сядь на край окна',state).steps,['dock']);
  assert.deepEqual(interpret('присядь',state).steps,['sit']);
  assert.deepEqual(interpret('встань',state).steps,['stand']);
  assert.deepEqual(interpret('танцуй под музыку',state).steps,['musicOn']);
  assert.deepEqual(interpret('не танцуй под музыку',state).steps,['musicOff']);
  assert.equal(emotion('Это неожиданно!'),'surprise');
  assert.equal(emotion('Ничего не получилось'),'sad');
  assert.equal(emotion('Отлично получилось'),'happy');
  assert.equal(emotion('Я имею в виду 4'),null);
});
test('a walk stays within one monitor, including negative origins',()=>{
  for(const area of [{x:-1920,y:-140,width:1920,height:1040},{x:0,y:0,width:1164,height:690}]){
    for(const f of [0,.16,.41,.5,.75,.9,1]){
      const home={x:Math.round(area.x+f*(area.width-340)),y:area.y+100,width:340,height:381};
      const route=walkPlan(home,area);
      const end=route.x+route.distance*route.direction;
      assert.ok(end>=area.x&&end+home.width<=area.x+area.width);
    }
  }
});
test('a nearby free upper edge wins, an unsafe or distant edge cannot capture a drag',()=>{
  const area={x:0,y:0,width:1600,height:960};
  const home={x:823,y:331,width:356,height:400};
  const near={id:'a',x:640,y:571,right:1300,bottom:894};
  const top={id:'b',x:20,y:12,right:1200,bottom:780,active:true};
  const low={id:'c',x:350,y:747,right:1100,bottom:931};
  assert.equal(chooseEdge([near,top,low],home,area).id,'a');
  assert.equal(chooseEdge([low],home,area),undefined);
  assert.equal(anchorAt(top,home,area),null);
  const position=anchorAt(near,home,area);
  assert.equal(position.y+244,571);
  assert.equal(anchorAt({...near,x:near.x+90},home,area,.61,position.offset).x,position.x+90);
});
test('do not latch on to a stale window after another drag starts',async()=>{
  let send;
  const host=new Desktop({pet:{isVisible:()=>true,isDestroyed:()=>false},settings:{windowSeat:true},
    bridge:{request:()=>new Promise(resolve=>send=resolve),close(){}},screen:{},emit(){}});
  const result=host.dock();
  host.cancel(false);send([]);
  assert.equal(await result,false);
  assert.equal(host.anchor,null);
  host.close();
});
test('a short sound is ignored, a sustained 120 bpm pulse activates and releases dance',()=>{
  let p=new Pulse(),out;
  for(let i=0;i<60;i++)out=p.push(i<9?.36:0,i*50);
  assert.equal(out.active,false);
  p=new Pulse();
  for(let i=0;i<144;i++)out=p.push(i%10===0?.81:.03,i*50);
  assert.equal(out.active,true);assert.equal(out.tempo,120);
  for(let i=144;i<178;i++)out=p.push(0,i*50);
  assert.equal(out.active,false);
  assert.equal(defaults().settings.rhythm,false);
});


test('optional shared typing follows activity timestamps only and releases after inactivity',()=>{
  const {WorkRhythm}=require('../Core/desktop.cjs');
  const w=new WorkRhythm();
  const fixed={x:355,y:297};
  const sample=(t,age=20,point=fixed)=>w.sample({self:false,age},point,t);
  for(let i=0;i<5;i++)assert.equal(sample(1000+i*330,23,{x:355+i*21,y:297}),'none');
  for(let i=0;i<5;i++)sample(3310+i*330);
  assert.equal(w.value,'working');
  assert.equal(sample(8400,3780),'none');
  assert.equal(sample(160000,149000),'away');
  assert.equal(sample(161280,174),'back');
  assert.equal(w.sample({self:true,age:82},fixed,161580),'none');
});
