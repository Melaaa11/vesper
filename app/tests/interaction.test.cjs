'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const {options,followSlot}=require('../Core/seating.cjs');
const {MusicGate}=require('../Core/music-gate.cjs');
const {Conductor}=require('../Core/music.cjs');
const {defaults,interpret}=require('../Core/skills.cjs');
const home={x:850,y:297,width:356,height:400};
const work={x:0,y:0,width:1600,height:1040};
const edge={id:'a',x:150,y:272,right:1400,bottom:894,adjustable:true};
test('seat uses clear portions of top edge, protects caption controls and moves with the frame',()=>{
  const front={x:690,right:1120,y:231,bottom:730,cover:true,id:'b'};
  const pick=options([front,edge],home,work).free[0];
  assert.equal(pick.side,'top');
  const centre=pick.x+pick.width/2;
  assert.ok(centre>=front.right+38||centre<=front.x-38);
  assert.ok(centre<edge.right-132);
  const a=followSlot({...edge,y:edge.y+35,x:edge.x+37,right:edge.right+37},{...pick,origin:home},work,.61);
  assert.ok(Math.abs(a.y-pick.y-35)<2);assert.ok(Math.abs(a.x-pick.x-37)<2);
});
test('shrink, lower rail and reversible adjustment on a negative-origin monitor',()=>{
  const work={x:-1920,y:-70,width:1920,height:1040};
  const home={x:-1620,y:220,width:356,height:400};
  const e={id:'b',x:-1830,right:-105,y:106,bottom:938,adjustable:true};
  const shrink=options([e],home,work).free[0];
  assert.equal(shrink.side,'top');assert.ok(shrink.height>=216&&shrink.height<400);
  const b={...e,y:-60,bottom:712};
  const lower=options([b],home,work).free[0];
  assert.equal(lower.side,'bottom');assert.equal(lower.height,400);
  assert(Math.abs(lower.y+lower.height*.61-712)<1);
  const huge={...e,y:-55};
  const trial=options([huge],home,work);
  assert.equal(trial.free.length,0);assert(trial.fit.length>0);
  assert(trial.fit.every(t=>t.top>=work.y&&t.bottom<=work.y+work.height&&t.bottom-t.top>=.68*(huge.bottom-huge.y)));
  assert.equal(options([{...huge,adjustable:false}],home,work).fit.length,0);
  assert.equal(options([{...huge,cover:true}],home,work).fit.length,0);
  assert.equal(options([huge],home,work,.61,true).fit.length,0);
});
test('speech, a call, notification, missing classifier and repeated identical measurements cannot start music',()=>{
  const gate=new MusicGate();let t=0;
  const speech={music:.39,speech:.92};
  const score={music:.94,speech:.18,style:'rap',rap:.35,styleScore:.35};
  function sample(s,src={},serial=t,media=null,settings={}){
    return gate.measure(.8,{score:{serial,speech:0,music:0,jingle:0,game:0,rap:0,...s}},src,media,t+=320,settings);
  }
  for(let i=0;i<70;i++){
    assert(!sample(speech).active);
    assert(!sample(score,{call:true}).active);
    assert(!sample(score,{system:true}).active);
    assert(!sample({...score,jingle:.7}).active);
    assert(!sample({},{}).active);
  }
  for(let i=0;i<16;i++)assert(!sample(score,{},23).active);
  gate.clear();
  for(let i=0;i<4;i++)assert(!sample(score).active);
  const on=sample(score);assert(on.active);assert.equal(on.style,'rap');
  assert(sample(speech).active);assert(!sample(speech).active);
  for(let i=0;i<9;i++)assert(!sample(score,{},t,null,{musicOnly:true}).active);
  for(let i=0;i<18;i++)assert(!sample(score,{},t,null,{spectrum:false}).active);
  const session={playing:true,type:'Music'};
  for(let i=0;i<18;i++)sample({}, {player:true},t,session,{spectrum:false});
  assert(sample({}, {player:true},t,session,{spectrum:false}).active);
  assert(!sample(score,{call:true,player:true},t,session,{spectrum:false}).active);
});
test('triple time, genre tags, moods and user selection have clear priorities, never turn speech into a dance',()=>{
  const c=new Conductor(),p={active:true,tempo:102,beat:0};
  let t=1000;
  const m=(evidence,media=null,settings={})=>c.measure(.3,null,p,t+=50,settings,media,evidence);
  assert.equal(m({active:true,triple:true,style:'rap'}).genre,'waltz');
  assert.equal(m({active:true,triple:true},{title:'Грустный вечер',playing:true,genres:['Rap']}).genre,'rap');
  assert.equal(m({active:true},{title:'Меланхолия',playing:true}).genre,'melancholy');
  assert.equal(m({active:true,triple:true},null,{musicStyle:'rock'}).genre,'rock');
  assert(!m({active:false},{type:'Music',playing:true,title:'Rap'},{musicStyle:'rock'}).active);
  for(const text of ['Стоп','Крул, перестань танцевать','Хватит танцевать','Останови танцы'])assert.deepEqual(interpret(text,defaults()).steps,['stopDance']);
});
