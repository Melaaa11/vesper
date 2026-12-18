'use strict';

// Independent of focus / intersection with the chat. The avatar and its
// owner are separate top-level windows. Avoid passing focus to the avatar.
class Overlay {
  constructor(pet,bridge,allowed,activity){
    this.pet=pet;this.bridge=bridge;this.allowed=allowed;this.activity=activity;
    this.handle=pet.getNativeWindowHandle().readBigUInt64LE(0).toString();
    this.pending=false;this.closed=false;this.last=null;
  }
  sync(force=false){
    const w=this.pet;
    if(this.closed||w.isDestroyed())return;
    if(this.allowed()){
      const missing=!w.isVisible()||w.isMinimized();
      if(w.isMinimized())w.restore();
      if(force||missing||!w.isAlwaysOnTop())w.setAlwaysOnTop(true,'screen-saver');
      if(!w.isVisible())w.showInactive();
      if(force||missing)w.moveTop();
    }else if(w.isVisible())w.hide();
    const visible=w.isVisible()&&!w.isMinimized();
    if(visible!==this.last||force){this.last=visible;this.activity(visible)}
  }
  async check(){
    if(this.pending||this.closed||this.pet.isDestroyed())return;
    this.sync();
    if(!this.allowed())return;
    this.pending=true;
    try{
      const data=await this.bridge.request('pin '+this.handle);
      if(data?.pinned===false)this.sync(true);
      return data;
    }finally{this.pending=false}
  }
  start(){
    if(this.timer||this.closed)return;
    this.timer=setInterval(()=>void this.check(),1030);
    this.timer.unref?.();
  }
  close(){this.closed=true;clearInterval(this.timer)}
}
module.exports={Overlay};
