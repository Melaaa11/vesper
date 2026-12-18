const test=require('node:test');
const assert=require('node:assert/strict');
const {metadata,Conductor,names,infer}=require('../Core/music.cjs');
const {Pulse}=require('../Core/desktop.cjs');
const {defaults,interpret}=require('../Core/skills.cjs');
test('matching thirteen different genre tags and the Cyrillic aliases',()=>{
  const example={rap:'Rap',melancholy:'Melancholy',folk:'Celtic folk',phonk:'Brazilian phonk',electro:'Progressive house',rock:'Heavy metal',hiphop:'Hip-hop',idol:'k-pop',waltz:'Классическая музыка',lofi:'Lo-fi Beats',latin:'Salsa',swing:'Jazz',breaks:'Drum & Bass'};
  for(const [genre,tag] of Object.entries(example)){
    assert.equal(metadata({playing:true,genres:[tag],title:'Pop'}).genre,genre);
  }
  assert.equal(metadata({playing:true,title:'Музыка для отдыха · лоу-фай'}).genre,'lofi');
  assert.equal(metadata({playing:false,title:'Rock'}),null);
  assert.deepEqual(interpret('Станцуй хип-хоп',defaults()).steps,['hiphop']);
  assert.equal(Object.keys(names).length,13);
});
test('sustained beats, style override, pause, release and missing session',()=>{
  let t=1000;const tracker=new Conductor(),p=new Pulse();
  const run=(n,settings={},media=null,quiet=false)=>{
    let v;
    for(let i=0;i<n;i++,t+=50){
      const value=quiet?0:i%10===0?.81:.03;
      v=tracker.measure(value,null,p.push(value,t),t,settings,media);
    }
    return v;
  };
  const bpm=run(140);
  assert.equal(bpm.tempo,120);assert.ok(bpm.active);assert.equal(bpm.genre,'electro');
  assert.equal(run(55,{musicOnly:true},{type:'Video',playing:true}).active,false);
  assert.equal(run(13,{}, {title:'Swing',playing:true}).genre,'swing');
  assert.equal(run(4,{musicStyle:'rock'},{title:'Jazz',playing:true}).genre,'rock');
  assert.equal(run(46,{},null,true).active,false);
});
test('spectral features affect the fallback classification at identical tempo',()=>{
  assert.equal(infer({spectral:true,tempo:120,low:.48,mid:.31,high:.21,regular:.89}),'electro');
  assert.equal(infer({spectral:true,tempo:120,low:.12,mid:.57,high:.31,regular:.62,strength:.54}),'rock');
  assert.equal(infer({spectral:true,tempo:120,low:.3,mid:.52,high:.18,regular:.21}),'swing');
});

test('adaptive choreography detects breaks and lifts at two volume levels, resets per track',()=>{
  const {Dynamics}=require('../Core/music.cjs');
  for(const volume of [.22,.61]){
    const d=new Dynamics();
    function part(value,count){
      let out;
      for(let i=0;i<count;i++)out=d.sample(50,value*volume,.05,+!(i%10));
      return out;
    }
    assert.equal(part(1,140).passage,'pulse');
    const calm=part(.41,72);
    assert.equal(calm.passage,'rest');
    const hook=part(1.46,58);
    assert.equal(hook.passage,'lift');
    assert.ok(hook.intensity-calm.intensity>.5);
    d.reset();
    assert.equal(part(.68,39).passage,'pulse');
  }
});
