'use strict';
const {app,screen,BrowserWindow}=require('electron');
const {setTimeout:pause}=require('node:timers/promises');
const {Orbit}=require('../Vesper/Core/desktop.cjs');
const {Overlay}=require('../Vesper/Core/overlay.cjs');
const assert=require('node:assert/strict');
const path=require('node:path');
app.setPath('userData',path.resolve(__dirname,'../overlay-profile'));
app.whenReady().then(async()=>{
  const area=screen.getPrimaryDisplay().workArea;
  const x=area.x+Math.round(.8*area.width)-10,y=area.y+Math.round(.35*area.height);
  const fixture={opacity:0,show:false,skipTaskbar:true,focusable:false,paintWhenInitiallyHidden:false};
  const pet=new BrowserWindow({...fixture,x,y,width:330,height:400,frame:false,resizable:false,transparent:true});
  const oldMain=new BrowserWindow({...fixture,x:x-510,y:y-30,width:530,height:485});
  const other=new BrowserWindow({...fixture,x:x-215,y:y-50,width:580,height:500});
  const bridge=new Orbit(path.resolve(__dirname,'../orbit-portable/VesperMotion.exe'));
  let enabled=true;
  const overlay=new Overlay(pet,bridge,()=>enabled,()=>{});
  const id=w=>w.getNativeWindowHandle().readBigUInt64LE(0).toString();
  const above=w=>bridge.request('above '+id(pet)+' '+id(w));
  const check=async w=>{
    assert.equal(pet.isVisible(),true);assert.equal(pet.isAlwaysOnTop(),true);assert.equal(pet.isFocused(),false);
    assert.equal(await above(w),true);
  };
  try{
    const a=pet.getBounds(),b=oldMain.getBounds();
    assert.ok(a.x<b.x+b.width && a.x+a.width>b.x && a.y<b.y+b.height && a.y+a.height>b.y,'v3 intersection');
    console.log('v3 would hide on overlap of',b.x+b.width-a.x,'DIP');
    for(const w of [pet,oldMain,other]){w.setIgnoreMouseEvents(true);assert.equal(w.getOpacity(),0)}
    oldMain.showInactive();
    overlay.sync(true);
    await pause(105);
    await check(oldMain);
    for(let i=0;i<5;i++){
      other.showInactive();other.moveTop();await pause(67);
      await check(other);
      other.hide();oldMain.moveTop();await pause(67);await check(oldMain);
    }
    const data=await overlay.check();assert.equal(data.pinned,true);
    pet.hide();await overlay.check();await check(oldMain);
    pet.setAlwaysOnTop(false);other.showInactive();other.moveTop();
    await pause(68);assert.equal(pet.isAlwaysOnTop(),false);
    const repaired=await bridge.request('pin '+id(pet));assert.equal(repaired.repaired,true);
    assert.equal(await above(other),true);
    await overlay.check();await check(other);
    enabled=false;await overlay.check();assert.equal(pet.isVisible(),false);
    enabled=true;await overlay.check();await check(other);
    console.log('PASS 10 native window switches, HWND_TOPMOST recovery, show/hide, no focus');
  }finally{overlay.close();bridge.close();pet.destroy();other.destroy();oldMain.destroy()}
  app.exit(0);
}).catch(e=>{console.error(e);app.exit(1)});
