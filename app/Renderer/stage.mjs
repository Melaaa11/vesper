import * as T from '../Vendor/three/build/three.module.js';
import {character,costume} from './crimson.mjs';
import {StudioLighting} from './lighting.mjs';
import {Life,clamp} from './life.mjs';

export class Stage {
  static async create(canvas,qa=false){
    try{
      const model=await character(new URL('../Assets/Crimson.glb',import.meta.url).href);
      return new Stage(canvas,model,qa);
    }catch(error){
      const warning=document.createElement('p');
      warning.textContent='Не удалось загрузить Крул. Проверь файл Assets/Crimson.glb и поддержку WebGL 2.';
      warning.style.cssText='position:absolute;inset:30% 10%;color:#fff;font:14px Manrope,sans-serif';
      canvas.after(warning);
      throw error;
    }
  }
  constructor(canvas,model,qa=false){
    this.canvas=canvas;
    this.renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:qa,powerPreference:'low-power'});
    this.renderer.setPixelRatio(qa?1:Math.min(devicePixelRatio,1.65));
    this.scene=new T.Scene();
    this.camera=new T.OrthographicCamera(-1,1,1,-1,.1,20);
    this.model=model;
    this.lighting=new StudioLighting(this.renderer,this.scene,this.camera,model);
    this.motion=new Life(model,{autonomous:true,onAction:(name,automatic)=>{
      this.canvas.dataset.action=name;
      this.onAction?.(name,automatic);
    }});
    this.canvas.dataset.action='idle';
    const time=new Date();
    this.motion.watchTime=time.getHours()*3600+time.getMinutes()*60+time.getSeconds();
    this.frames=0;
    this.desktop=canvas.id!=='model';
    this.motion.update(.001);
    this.scene.add(model.root);
    this.body=model.meshes.filter(m=>['City','Brooches','Boots','Accessory','Roses','Cape','Portrait','Crown','Court','Hands','Dress','Hair'].includes(m.userData.section));
    this.lights=new T.Group();
    const sun=new T.DirectionalLight(0xfff0e2,2.1);
    sun.position.set(-2,3,4);
    this.lights.add(new T.HemisphereLight(0xfff8ff,0xb4a7c7,1.94),sun);
    this.scene.add(this.lights);this.lights.visible=false;
    this.pendingId='';
    this.edges=model.meshes.filter(m=>/^(Ponytail|Fingers|PagodaCuffs|VelvetTrain|Nightwings|TrailingRibbon|NoctisWings|MoonSeat|Canopy|Overtunic)/.test(m.name));
    const helpers={Seat:'Throne',Tea:'Teacup',Florist:'Bouquet',Sunshade:'Parasol',Arcade:'Gamepad',Lanterns:'Faerie0',Kitten:'Mallow',Book:'Folio',Keys:'Console',Post:'Letter',Time:'Pocket',Familiar:'Noctis',Gift:'Locket'};
    this.helpers=model.meshes.filter(m=>helpers[m.userData.section]).map(m=>[m,model.bones[helpers[m.userData.section]].node]);
    this.point=new T.Vector3();
    this.extent=1.451;
    this.portraitX=0;this.portraitY=1.461;
    this.center=0;
    canvas.dataset.rig=String(Object.keys(model.bones).length);
    canvas.dataset.clips=String(model.animations.length);
    this.angle=0;this.zoom=1; this.tilt=0;
    this.input={x:0,y:0,speech:0,listening:false,thinking:false,held:false,edge:false,
      speaking:false,direction:1,wind:0,tempo:106,beat:0,music:false};
    this.resize();
    this.observer=new ResizeObserver(()=>this.resize());
    this.observer.observe(canvas);
  }
  resize(){
    const w=this.canvas.clientWidth,h=this.canvas.clientHeight;
    if(!w||!h)return;
    this.renderer.setSize(w,h,false);
    this.aspect=w/h;
    this.draw();
  }
  draw(){
    if(!this.aspect)return;
    for(const [part,pivot] of this.helpers)part.visible=pivot.scale.x>.0002;
    if(this.photo){this.photo.draw();return}
    // Sample the deforming silhouette to protect the ends of the hair and the moving hands.
    const sn=Math.sin(this.angle),cs=Math.cos(this.angle);
    this.frames++;
    if(this.frames%8===0)this.canvas.dataset.frame=String(this.frames);
    const step=clamp(this.renderDt||1/60,.003,.035);
    if(this.zoom<=1.05){
      this.model.root.updateMatrixWorld(true);
      this.edges[0].skeleton.update();
      let lo=-.48,hi=.48;
      const p=this.point;
      for(const m of this.edges){
        if(!m.visible)continue;
        const count=m.geometry.attributes.position.count;
        const step=m.name.startsWith('Ponytail')?37:23;
        for(let i=0;i<count;i+=step){
          m.getVertexPosition(i,p).applyMatrix4(m.matrixWorld);
          const x=p.x*cs-p.z*sn;
          lo=Math.min(lo,x);hi=Math.max(hi,x);
        }
      }
      this.lo=lo;this.hi=hi;
      const center=this.input.edge?0:clamp((hi+lo)/2,-.093,.093);
      const baseline=this.desktop?1.614:1.482;
      const span=2*Math.max(hi-this.center,this.center-lo);
      // A small margin stops single strands or a waving hand from
      // pumping the size of the whole character against a window edge.
      const wanted=Math.max(baseline,span+.139);
      const factor=1-Math.exp(-step*(wanted>this.extent?7.2:1.36));
      this.center+=clamp((center-this.center)*(1-Math.exp(-step*3.93)),-.188*step,.188*step);
      this.extent+=clamp((wanted-this.extent)*factor,-.184*step,.56*step);
      this.extent=Math.max(this.extent,span+.018);
    }
    const lift=(this.motion.roof||0)*clamp((1.5-this.zoom)/.42);
    const height=Math.max(1.84+lift*.196,this.extent/this.aspect);
    const d=height*.5/this.zoom;
    const follow=clamp((this.zoom-1.42)/.92);
    if(follow>0){
      const p=this.model.bones.Head.node.getWorldPosition(this.point);
      this.portraitX+=((p.x*cs-p.z*sn)-this.portraitX)*(1-Math.exp(-step*9.41));
      this.portraitY+=((p.y+.104)-this.portraitY)*(1-Math.exp(-step*8.92));
    }
    const target=Math.min(1.473,Math.max(.845+.101*lift,1.756-d+.206*lift))+(this.portraitY-1.461)*follow;
    this.seatLine=.5+(target-.645)/(2*d);
    const c=this.camera;
    c.top=d;c.bottom=-d;c.left=-d*this.aspect;c.right=-c.left;
    let offset=this.center*clamp(2-this.zoom)+this.portraitX*follow;
    if(!this.desktop&&this.zoom<=1.05&&this.motion.travel){
      const available=clamp(d*this.aspect-(this.hi||.48)+offset-.047,0,.61);
      offset-=this.motion.travel*available;
    }
    c.position.set(4*sn+offset*cs,target+this.tilt,4*cs-offset*sn);
    c.lookAt(offset*cs,target,-offset*sn);c.updateProjectionMatrix();
    this.lighting.prepare(this.input,this.motion,!!this.guest);
    this.renderer.render(this.scene,c);
    if(this.canvas.id==='model'){
      const bottom=10+81*(.5-(target+.003)/(2*d));
      const isFull=document.body.classList.contains('studioFocus');
      const close=this.zoom>1.17;
      if(close!==this.isClose){
        this.isClose=close;
        this.canvas.classList.toggle('closeFrame',close);
      }
      const level=(isFull?9+91*(.5-(target+.003)/(2*d)):bottom)-2.46;
      const shadow=this.canvas.parentElement.querySelector('.platform');
      shadow.style.bottom=Math.max(3,Math.min(31,level)).toFixed(1)+'%';
      shadow.style.opacity=(clamp(3.2-this.zoom*2)*(1-.73*this.motion.seat)).toFixed(2);
      shadow.style.translate=(-offset/(2*d*this.aspect)*this.canvas.clientWidth).toFixed(1)+'px';
    }
  }
  start(fps=30){
    let prev=performance.now(),last=prev,clock=1/fps,debt=0;
    const period=1000/fps;
    const frame=now=>{
      if(!this.active){prev=now;debt=0;return}
      const span=now-prev;
      if(span<Math.max(3,period*.61))return;
      // Pace motion using the display clock. Small compositor delays are
      // recovered over several frames instead of a single catch-up jump.
      const elapsed=Math.min(span/1000,.064);
      if(span>144){debt=0;clock=1/fps}
      clock+=.24*(elapsed-clock);
      const dt=clamp(clock+debt*.133,.003,.037);
      debt=clamp(debt+elapsed-dt,-.036,.077);
      this.renderDt=dt;
      if(this.photo){this.photo.animate(dt);this.draw();prev=now;return}
      if(this.input.wind)this.input.wind*=Math.exp(-dt*5.2);
      if(this.input.beat)this.input.beat*=Math.exp(-dt*6.4);
      if(this.input.petStroke)this.input.petStroke*=Math.exp(-dt*3.1);
      const steps=Math.max(1,Math.ceil(dt/.0181));
      for(let i=0;i<steps;i++)this.motion.update(dt/steps,this.input);
      if(this.guest)this.guest.pose(dt);
      prev=now;
      this.draw();
      this.afterFrame?.(now);
    };
    const tick=stamp=>{
      last=performance.now();this.frame=requestAnimationFrame(tick);
      frame(stamp);
    };
    this.active=true;
    this.frame=requestAnimationFrame(tick);
    // A transparent window can stop receiving Chromium frame callbacks during
    // display changes. Only use the timer if the compositor has really stopped.
    this.watchdog=setInterval(()=>{
      const now=performance.now();
      if(now-last>period*1.67)frame(now);
    },Math.max(9,Math.floor(period*.94)));
    window.addEventListener('pagehide',()=>{
      clearInterval(this.watchdog);cancelAnimationFrame(this.frame);this.observer.disconnect();this.lighting.dispose();
    },{once:true});
  }
  style(settings){
    costume(this.model,settings.style,settings.pins,settings.cape,settings.crown,settings.court,settings.roses,settings.cityLook);
    this.configure(settings);
  }
  restoreBody(){
    for(const mesh of this.body)mesh.visible=true;
    const s=this.settings;
    costume(this.model,s.style,s.pins,s.cape,s.crown,s.court,s.roses,s.cityLook);
  }
  async changeModel(id){
    const token=this.guestToken=Symbol();
    this.pendingId=id;
    if(this.guest){this.guest.dispose();this.guest=null}
    this.lights.visible=false;
    this.canvas.dataset.guest='';
    this.restoreBody();
    if(!id)return;
    try{
      const {makeGuest}=await import('./guest.mjs');
      if(this.guestToken!==token)return;
      const bytes=await window.vesper.run('modelBytes',id);
      if(this.guestToken!==token)return;
      const guest=await makeGuest(bytes,this.model);
      if(this.guestToken!==token){guest.dispose();return}
      this.guest=guest;
      this.scene.add(guest.root);
      this.lights.visible=true;
      for(const mesh of this.body)mesh.visible=false;
      guest.pose(.016);
      this.canvas.dataset.guest=id;
      this.canvas.dataset.avatarRig=String(guest.count);
      this.canvas.dataset.avatarVrm=String(guest.vrm);
      this.onGuest?.(guest.count);
    }catch(error){
      if(this.guestToken!==token)return;
      this.guest?.dispose();this.guest=null;
      this.lights.visible=false;
      this.restoreBody();
      this.onGuest?.(0,error.message);
    }
  }
  configure(settings){
    this.settings=settings;
    this.input.smoothness=settings.smoothness||1;
    this.lighting.configure(this.photo?{...settings,light:this.photo.light}:settings);
    const id=settings.outfit||'';
    if(this.pendingId!==id)void this.changeModel(id);
    if(this.guest)for(const mesh of this.body)mesh.visible=false;
    const render=settings.quality||'high';
    if(this.quality!==render){
      this.quality=render;
      const ratio=render==='ultra'?2.15:render==='eco'?1:1.55;
      this.renderer.setPixelRatio(clamp(devicePixelRatio*ratio,1,2.4));
      this.resize();
    }
    this.motion.behaviour.configure(settings.animation||'lively');
    if(!settings.rhythm)this.input.music=false;
  }
  event(event,data){
    if(event==='act'){
      this.input.danceReply=this.input.interruptTo>this.motion.time?this.motion.time+7.4:0;
      this.input.interruptTo=0;this.motion.play(data);
      if(data==='idle')this.motion.behaviour.notice(2.15);
    }
    if(event==='engage'){
      this.input.danceReply=false;
      this.motion.behaviour.notice(data||1.08);
      this.input.interruptTo=this.motion.time+.39;
    }
    if(event==='emotion')this.motion.react(data);
    if(event==='viseme')this.input.speech=data;
    if(event==='speechState')this.input.speaking=data;
    if(event==='silence'){this.input.speech=0;this.input.speaking=false}
    if(event==='busy')this.input.thinking=!!data;
    if(event==='work')this.input.work=data;
    if(event==='writing')this.input.writing=!!data;
    if(event==='rhythm'){
      this.input.music=data.active;
      this.input.genre=data.genre||'dance';
      this.input.energy=data.energy;
      this.input.passage=data.passage;this.input.intensity=data.intensity;
      this.canvas.dataset.passage=data.active?data.passage||'pulse':'';
      this.input.beatId=data.beatId;
      this.input.musicPhase=data.phase;
      this.input.phaseStamp=data.phaseStamp;
      this.input.phaseAt=this.motion.time;
      this.canvas.dataset.bpm=String(data.tempo);
      this.canvas.dataset.song=data.active?this.input.genre:'';
      this.input.tempo=data.tempo;
      this.input.beat=Math.max(this.input.beat||0,data.beat||0);
    }
    if(event==='edge')this.input.edge=!!data;
    if(event==='direction')this.input.direction=data;
  }
  touch(u,v){
    const l=this.motion;
    l.behaviour.notice(1.7);
    const roll=(list)=>list[Math.floor(Math.random()*list.length)];
    if(v<.272){
      l.react('happy');
      l.play(roll(['wink','giggle','hair','surprise','shy','paws','peek']));
    }else if(v>.736)l.play(roll(['walk','curtsy','stretch']));
    else if(u<.27||u>.73){
      this.input.wind=(u<.5?1:-1)*1.62;
      l.play(roll(['hair','bat','royal','kitten','parasol']));
    }else l.play(roll(['heart','wave','ponder','giggle','salute','tea','letter','peace','hurry','bloom','butterfly']));
  }
  orbit(){
    let start=null;
    this.canvas.addEventListener('pointerdown',e=>{
      this.canvas.setPointerCapture(e.pointerId);
      start={x:e.clientX,y:e.clientY,a:this.angle,t:this.tilt,px:this.panX||0,py:this.panY||0,slide:e.shiftKey||e.button===1};
    });
    this.canvas.addEventListener('pointermove',e=>{
      if(!start)return;
      if(this.photo)return this.photo.pan(e,start);
      this.input.wind=clamp(-e.movementX*.056,-.72,.72);
      this.angle=start.a-(e.clientX-start.x)*.012;
      this.tilt=clamp(start.t+(e.clientY-start.y)*.009,-1.55,1.55);
    });
    this.canvas.addEventListener('pointerup',e=>{
      if(this.photo||!start||e.button!==0||Math.hypot(e.clientX-start.x,e.clientY-start.y)>4)return;
      const r=this.canvas.getBoundingClientRect();
      clearTimeout(this.oneClick);
      this.oneClick=setTimeout(()=>this.touch((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height),260);
    });
    this.canvas.addEventListener('lostpointercapture',()=>start=null);
    this.canvas.addEventListener('wheel',e=>{
      e.preventDefault();this.zoom=clamp(this.zoom*Math.exp(-e.deltaY*.0011),this.photo?.68:.85,this.photo?2.4:3.8);
    },{passive:false});
    this.canvas.addEventListener('dblclick',()=>{clearTimeout(this.oneClick);this.reset()});
  }
  reset(){if(this.photo)return this.photo.reset();this.zoom=1;this.angle=0;this.tilt=0}
}
