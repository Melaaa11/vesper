import {Stage} from './stage.mjs';
const api=window.vesper;
const canvas=document.querySelector('canvas'),bubble=document.querySelector('div');
const stage=await Stage.create(canvas);
stage.start(60);
stage.angle=.12;
let lastPose=0,walking=false,lastLine=0,seated=false;
stage.afterFrame=now=>{
  const sit=stage.motion.action==='sit'&&stage.motion.automatic;
  if(sit&&!seated&&!stage.input.edge&&!drag)api.live('perch');
  seated=sit;
  const walk=stage.motion.action==='walk',line=stage.seatLine||.61;
  if((walk&&now-lastPose>13)||walk!==walking||Math.abs(line-lastLine)>.004){
    api.live('pose',{walk,travel:stage.motion.travel,line});
    lastPose=now;walking=walk;lastLine=line;
  }
};
let point={x:-400,y:-400},drag=null,hover=false,style='',timer,oneClick;
const mask=document.createElement('canvas');
mask.width=115;mask.height=150;
const ctx=mask.getContext('2d',{willReadFrequently:true});
let last=0;
const draw=stage.draw.bind(stage);
stage.draw=()=>{
  draw();
  const now=performance.now();
  if(now-last>115){
    ctx.clearRect(0,0,115,150);
    ctx.drawImage(canvas,0,0,115,150);
    last=now;
    hitTest();
  }
};
function hitTest(){
  if(drag)return;
  const u=point.x/innerWidth,v=point.y/innerHeight;
  const over=u>=0&&v>=0&&u<1&&v<1&&ctx.getImageData(Math.floor(u*115),Math.floor(v*150),1,1).data[3]>45;
  if(over!==hover){
    hover=over;stage.input.hover=over;api.live('hit',over);
    if(over&&stage.motion.time>(stage.motion.behaviour.lastHover||-4)+3.6){
      stage.motion.react('sly',2.24);
      stage.motion.behaviour.lastHover=stage.motion.time;
    }
  }
}
function look(p){
  stage.input.held=!!p.moving;
  if(Number.isFinite(point.sx)&&(drag||hover)){
    const force=Math.max(-1.6,Math.min(1.6,(p.sx-point.sx)*(drag?.037:.023)));
    if(Math.abs(force)>.027)stage.input.wind=force;
    if(!drag&&p.y<innerHeight*.27){
      stage.input.petStroke=Math.min(1,(stage.input.petStroke||0)+Math.abs(force)*.53);
    }
  }
  point=p;hitTest();
  stage.input.x=Math.tanh((p.x-innerWidth*.5)/340);
  stage.input.y=Math.tanh((innerHeight*.19-p.y)/300);
}
function show(text,duration=7000){
  clearTimeout(timer);
  bubble.textContent=text;
  bubble.style.display=text?'block':'none';
  timer=setTimeout(()=>bubble.style.display='none',duration);
}
function dress(settings){
  const key=settings.style+settings.pins+settings.cape+settings.court+settings.crown+settings.roses+settings.cityLook;
  if(style!==key){stage.style(settings);style=key}
  else stage.configure(settings);
}
canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  drag=[e.screenX,e.screenY];
  canvas.setPointerCapture(e.pointerId);
  api.live('down');
});
canvas.addEventListener('lostpointercapture',()=>{
  drag=null;stage.input.held=false;api.live('up');hitTest();
});
canvas.addEventListener('pointerup',e=>{
  if(!drag||Math.hypot(e.screenX-drag[0],e.screenY-drag[1])>5)return;
  clearTimeout(oneClick);
  oneClick=setTimeout(()=>{
    if(stage.input.edge)api.run('stand');
    else stage.touch(e.clientX/innerWidth,e.clientY/innerHeight);
  },300);
});
canvas.addEventListener('dblclick',()=>{clearTimeout(oneClick);api.run('show')});
canvas.addEventListener('contextmenu',e=>{e.preventDefault();api.live('menu')});
api.listen((event,data)=>{
  if(event==='settings')dress(data);
  if(event==='bubble')show(data,data.length>90?12000:6500);
  if(event==='cursor')look(data);
  stage.event(event,data);
  if(event==='activity')stage.active=data.pet;
  if(event==='mic'){
    stage.input.listening=data.mode==='once'||data.mode==='loading'&& !data.enabled;
    if(data.mode==='once')show('Слушаю…',18000);
    else if(data.mode==='off'&&bubble.textContent==='Слушаю…')show('');
  }
});
const initial=await api.run('init');
dress(initial.settings);
if(initial.settings.animation!=='manual')stage.motion.play('wave',true);
document.body.dataset.ready='true';
api.live('ready');
