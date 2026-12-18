import {Life,durations,clamp} from './life.mjs';
import {Vector2} from '../Vendor/three/build/three.module.js';

const formats={portrait:[1800,2400,'Портрет · 3∶4'],avatar:[2160,2160,'Аватар · 1∶1'],mobile:[1440,2560,'Телефон · 9∶16'],wide:[2560,1440,'Экран · 16∶9']};
const palette={rose:['#653651','#352238','#171221'],night:['#3b4369','#22243e','#121224'],dawn:['#ffebeb','#cea6c5','#a98fb6']};
const best={bloom:5.86,butterfly:2.55,peace:2.37,kitten:3.64,paws:2.53,peek:3.7,shy:2.2,salute:1.75,heart:2.48,bat:4.85,tea:2.72,parasol:4.07,royal:3.09,letter:4.18,book:4.33,arcade:3.83,wave:1.55};
const lenses={full:[1.88,.84],half:[1.141,1.161],bust:[.838,1.319],close:[.519,1.456]};
const $=s=>document.querySelector(s);
const fit=(v,a,b)=>clamp(v,a,b);

export function studio(stage,{button,el,row,stack,spacer,select,icons,expressions,toast,run,focusModel}){
  let wall,version,frame,clock,pose='peace',moving=false,format='portrait',light,expression='',background='rose',speed=1,lens='bust';
  let time=0,desired=0,photoLife,saved,aspect=1;
  let play,bar,label,scale,heading,changePose,resetButton,save,photoTime;
  const panel=$('#photoPanel'),container=$('#studio'),canvas=stage.canvas;
  const boot=async s=>{
    document.documentElement.dataset.theme=s.theme||'ruby';
    if(version===(s.wall||''))return;
    const token=version=s.wall||'';
    const src=token?await run('studio',{op:'load'}):'';
    if(token!==version)return;
    const image=new Image();
    wall=null;
    if(src){
      image.src=src;
      await image.decode().catch(()=>{});
      if(token!==version)return;
      if(image.naturalWidth)wall=image;
    }
    container.classList.toggle('wallpaper',!!wall);
    container.style.setProperty('--wall',wall?'url("'+wall.src+'")':'none');
  };
  function size(){
    if(!stage.photo)return;
    const [w,h]=formats[format];aspect=w/h;
    const area=$('#photoArea').getBoundingClientRect();
    const scale=Math.min(area.width/w,area.height/h);
    frame.style.width=Math.floor(w*scale)+'px';frame.style.height=Math.floor(h*scale)+'px';
    canvas.style.width=frame.style.width;canvas.style.height=frame.style.height;
    const rect=frame.getBoundingClientRect();
    canvas.style.left=rect.left+'px';canvas.style.top=rect.top+'px';
    stage.resize();
  }
  function backdrop(){
    const colors=palette[background];
    frame.classList.toggle('alpha',background==='alpha');
    frame.style.background=colors?'radial-gradient(ellipse at 50% 40%,'+colors[0]+','+colors[1]+' 55%,'+colors[2]+')':
      background==='wall'&&wall?'var(--wall) center / cover':'';
  }
  function center(){
    stage.angle=.12;stage.tilt=0;stage.zoom=1;
    stage.panX=0;stage.panY=0;
    scale.value='1';heading.value=String(Math.round(stage.angle*180/Math.PI));
  }
  function setPose(key,at){
    pose=key;changePose.value=pose;
    photoLife=null;time=0;desired=at??best[key]??durations[key]*.44;
    bar.max=Math.max(.02,durations[key]-.02);bar.value=desired;
    if(moving){desired=.025}
    stage.canvas.dataset.pose=pose;
  }
  function playControl(v){
    moving=v;
    play.replaceChildren(el('i'));play.firstChild.dataset.lucide=v?'pause':'play';
    play.title=v?'Пауза':'Проиграть';icons();
  }
  function togglePlay(){playControl(!moving)}
  function reset(){
    center();stage.draw();
  }
  function animate(dt=0){
    if(!stage.photo)return;
    if(moving){
      desired+=Math.min(.075,dt)*speed;
      if(desired>+bar.max)desired=.001;
    }
    if(!photoLife||time>desired+.0001){
      photoLife=new Life(stage.model);
      photoLife.watchTime=clock;
      photoLife.play(pose);time=0;
    }
    const input={x:0,y:0,expression};
    while(desired-time>.00001){
      const dur=Math.min(1/40,desired-time);
      photoLife.update(dur,input);time+=dur;
    }
    if(time===0){photoLife.update(.00001,input);time=.00001}
    bar.value=time;
    photoTime.textContent=time.toFixed(2).replace('.',',')+' с';
    if(stage.guest)stage.guest.pose(dt||1/60);
    const degrees=Math.atan2(Math.sin(stage.angle),Math.cos(stage.angle))*180/Math.PI;
    heading.value=String(Math.round(degrees));scale.value=String(stage.zoom);
    canvas.dataset.photoTime=time.toFixed(3);
  }
  function draw(){
    const camera=stage.camera;
    const [h,y]=lenses[lens];
    const umbrella=pose==='parasol'&&lens==='full';
    const half=Math.max(umbrella?2.092:h,lens==='full'?1.56/aspect:h)*.5/stage.zoom;
    const sn=Math.sin(stage.angle),cs=Math.cos(stage.angle);
    const offset=stage.panX||0;
    const centerY=y+(umbrella?.104:0)+(stage.panY||0);
    camera.top=half;camera.bottom=-half;camera.left=-half*aspect;camera.right=-camera.left;
    camera.position.set(4*sn+offset*cs,centerY,4*cs-offset*sn);
    camera.lookAt(offset*cs,centerY,-offset*sn);camera.updateProjectionMatrix();
    stage.lighting.prepare({},photoLife,!!stage.guest);
    stage.renderer.render(stage.scene,camera);
  }
  function pan(e,start){
    const units=(stage.camera.top-stage.camera.bottom)/canvas.clientHeight;
    if(start.slide){
      stage.panX=fit(start.px-(e.clientX-start.x)*units,-1.34,1.34);
    }else stage.angle=start.a-(e.clientX-start.x)*.012;
    stage.panY=fit(start.py+(e.clientY-start.y)*units,-1.57,1.64);
  }
  // Draw directly from the live 3D scene, preserving the alpha channel. No screen capture.
  async function photo(){
    const [w,h]=formats[format];
    const target=document.createElement('canvas');target.width=w;target.height=h;
    const ctx=target.getContext('2d',{alpha:true});
    const r=stage.renderer,ratio=r.getPixelRatio(),dims=r.getSize(new Vector2());
    const colors=palette[background];
    if(colors){
      ctx.save();ctx.scale(w,h);
      const grad=ctx.createRadialGradient(.5,.4,0,.5,.4,.781);
      grad.addColorStop(0,colors[0]);grad.addColorStop(.55,colors[1]);grad.addColorStop(1,colors[2]);
      ctx.fillStyle=grad;ctx.fillRect(0,0,1,1);ctx.restore();
    }else if(background==='wall'&&wall){
      const k=Math.max(w/wall.naturalWidth,h/wall.naturalHeight);
      const dw=k*wall.naturalWidth,dh=k*wall.naturalHeight;
      ctx.drawImage(wall,(w-dw)/2,(h-dh)/2,dw,dh);
    }
    try{
      r.setPixelRatio(1);r.setSize(w,h,false);
      stage.lighting.configure({...stage.settings,quality:'ultra',light});
      draw();ctx.drawImage(canvas,0,0);
    }finally{
      r.setSize(dims.x,dims.y,false);r.setPixelRatio(ratio);
      stage.lighting.configure({...stage.settings,light});draw();
    }
    const encoded=target.toDataURL('image/png').split(',')[1];
    if(!encoded)throw Error('Видеокарта не смогла сохранить кадр.');
    return encoded;
  }
  async function exportPhoto(){
    if(save.disabled)return;
    save.disabled=true;
    try{
      playControl(false);
      const png=await photo();
      const ok=await run('studio',{op:'save',png});
      if(ok)toast('Кадр сохранён · '+formats[format].slice(0,2).join(' × '));
    }catch(error){toast(error.message)}
    finally{save.disabled=false}
  }
  function open(){
    if(stage.photo)return;
    focusModel(true);
    saved={angle:stage.angle,zoom:stage.zoom,tilt:stage.tilt};
    clock=stage.motion.watchTime+stage.motion.time;
    light=stage.settings.light;
    moving=false;
    stage.photo={animate,draw,pan,reset,togglePlay,light};
    document.body.classList.add('photograph');
    panel.replaceChildren();
    frame=$('#photoFrame');
    const header=row(el('h2','','Фотостудия'),spacer(),button('',close,'x','quiet','Выйти из фотостудии · Esc'));
    header.lastChild.id='photoClose';
    const list=Object.entries(durations).map(([k])=>[k,expressions[k]?.[0]||({idle:'Спокойная поза',talk:'Говорить',listen:'Слушать'})[k]||k]);
    changePose=select(list,pose,k=>setPose(k));changePose.id='photoPose';
    bar=el('input');bar.type='range';bar.min=.001;bar.step=.01;bar.id='photoTiming';
    bar.setAttribute('aria-label','Время анимации');bar.oninput=()=>{if(moving)playControl(false);desired=+bar.value};
    play=button('',togglePlay,'play','quiet','Проиграть');play.id='photoPlay';
    photoTime=el('small','photoTime');
    const speeds=select([['.25','¼×'],['.5','½×'],['1','1×'],['1.5','1,5×']],String(speed),v=>speed=+v);
    speeds.value=Array.from(speeds.options).find(o=>+o.value===speed).value;
    const faces=select([['','Как в анимации'],['bright','Улыбка'],['joy','Счастье'],['wink','Подмигивание'],['sly','Лукавство'],['shy','Смущение'],['wonder','Удивление'],['dream','Сонная']],expression,v=>{expression=v;photoLife=null});
    faces.id='photoFace';
    const mood=select([['rose','Рассвет'],['moon','Луна'],['honey','Закат'],['silk','Жемчуг'],['stage','Сцена']],light,k=>{
      light=stage.photo.light=k;stage.lighting.configure({...stage.settings,light});
    });
    const ratio=select(Object.entries(formats).map(([id,f])=>[id,f[2]]),format,key=>{format=key;size()});
    ratio.id='photoShape';
    if(!wall&&background==='wall')background='rose';
    const back=select([['rose','Розовая ночь'],['night','Черника'],['dawn','Сирень'],['alpha','Прозрачный'],...(wall?[['wall','Мои обои']]:[])],background,v=>{background=v;backdrop()});
    back.id='photoBack';
    const crop=select([['full','В полный рост'],['half','По пояс'],['bust','Портрет'],['close','Крупный план']],lens,v=>{lens=v;center()});
    crop.id='photoCrop';
    const slider=(title,mi,ma,step,v,fn)=>{
      const e=el('input');e.type='range';e.min=mi;e.max=ma;e.step=step;e.value=v;e.oninput=()=>fn(+e.value);e.setAttribute('aria-label',title);return e;
    };
    scale=slider('Масштаб',.68,2.4,.01,1,v=>stage.zoom=v);
    heading=slider('Поворот',-180,180,1,7,v=>stage.angle=v*Math.PI/180);
    save=button('Сохранить PNG',exportPhoto,'camera','accent');save.id='photoSave';
    resetButton=button('',reset,'rotate-ccw','quiet','Сбросить ракурс');
    label=t=>el('small','',t);
    panel.append(header,stack(label('Движение'),changePose,row(play,bar,photoTime,speeds),label('Выражение лица'),faces,
      label('Формат и план'),ratio,row(crop,resetButton),
      row(label('Масштаб'),scale),row(label('Поворот'),heading),
      label('Свет и фон'),row(mood,back),el('small','photoTip','Тяни для поворота, колёсико меняет масштаб. С Shift можно сдвигать кадр. Пробел ставит движение на паузу.'),save));
    center();setPose(pose);animate(0);size();backdrop();icons();
    panel.scrollTop=0;panel.focus({preventScroll:true});
  }
  function close(){
    if(!stage.photo)return;
    stage.photo=null;photoLife=null;
    document.body.classList.remove('photograph');
    Object.assign(stage,saved);canvas.removeAttribute('style');
    panel.replaceChildren();stage.lighting.configure(stage.settings);
    stage.motion.update(.001,stage.input);stage.resize();
    $('#photoOpen').focus({preventScroll:true});
  }
  window.addEventListener('keydown',e=>{
    if(!stage.photo)return;
    if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();close()}
    else if(e.code==='Space'&&!e.repeat&&!['SELECT','BUTTON'].includes(e.target.tagName)){e.preventDefault();togglePlay()}
  },true);
  window.addEventListener('resize',size);
  $('#photoOpen').onclick=open;
  return {boot,open,close};
}

