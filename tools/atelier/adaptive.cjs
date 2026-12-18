'use strict';
const {app,screen,BrowserWindow}=require('electron');
const {setTimeout:pause}=require('node:timers/promises');
const {Desktop,Orbit}=require('../Vesper/Core/desktop.cjs');
const assert=require('node:assert/strict');
const path=require('node:path');
app.setPath('userData',path.resolve(__dirname,'../adaptive-profile'));
app.whenReady().then(async()=>{
  const area=screen.getPrimaryDisplay().workArea;
  const fixture={opacity:0,show:false,skipTaskbar:true,paintWhenInitiallyHidden:false};
  const x=area.x+Math.round(.24*area.width),top=area.y+19;
  const bounds={x,y:top,width:Math.floor(area.width*.56),height:area.height-47};
  const rail=new BrowserWindow({...fixture,...bounds,title:'Vesper | Layout test'});
  const hero=new BrowserWindow({...fixture,x:x+12,y:area.y+293,width:356,height:400,frame:false,resizable:false,transparent:true,focusable:false});
  const handle=rail.getNativeWindowHandle().readBigUInt64LE(0).toString();
  const native=new Orbit(path.resolve(__dirname,'../orbit-portable/VesperMotion.exe'),0);
  let fits=0,restores=0;
  const bridge={async request(cmd){
    if(cmd.startsWith('fit ')||cmd.startsWith('follow ')){
      assert.equal(cmd.split(' ')[1],handle);
      if(cmd.startsWith('fit '))fits++;
    }
    if(cmd==='restore')restores++;
    const value=await native.request(cmd);
    if(cmd==='bounds')return value.filter(w=>w.id===handle);
    if(cmd.startsWith('fit '))console.log('FIT',cmd,JSON.stringify(value));
    return value;
  },close:()=>native.close()};
  const settings={windowSeat:true,roam:true,autoSeat:true,adaptWindows:true,seatEase:true,size:400};
  const host=new Desktop({pet:hero,screen,settings,bridge,muted:()=>false,emit(){}});
  try{
    rail.showInactive();hero.showInactive();
    assert.equal(rail.getOpacity(),0);assert.equal(hero.getOpacity(),0);
    await pause(458);
    const original=rail.getBounds(),home=hero.getBounds();
    const [frame]=await bridge.request('bounds');
    console.log('ORIGINAL',JSON.stringify({frame,original,home}));
    assert(frame?.adjustable);
    assert.equal(await host.dock(false,{automatic:true}),false);
    assert.equal(fits,0);
    settings.adaptWindows=false;
    assert.equal(await host.dock(false),false);
    assert.equal(fits,0);
    settings.adaptWindows=true;
    const samples=[];
    let now=setInterval(()=>samples.push(hero.getBounds()),25);
    try{
      assert.ok(await host.dock(false));
      await pause(782);await host.follow();
    }finally{clearInterval(now)}
    assert(host.anchor?.adjusted);
    assert(new Set(samples.map(b=>b.height)).size>=6);
    const box=hero.getBounds(),newFrame=(await bridge.request('bounds'))[0];
    const y=host.toDip(newFrame)[host.anchor.side==='bottom'?'bottom':'y'];
    assert(Math.abs(box.y+.61*box.height-y)<3.2);
    console.log('SAT',host.anchor.side,'offset',box.y+.61*box.height-y,'height',box.height,'steps',samples.length);
    assert.notDeepEqual(rail.getBounds(),original);
    assert.equal(await host.cancel(true,true),'restored');await pause(619);
    assert.deepEqual(rail.getBounds(),original);
    assert.deepEqual(hero.getBounds(),home);
    console.log('RETURN original size and position exact');
    settings.seatEase=false;
    assert(await host.dock(false));
    const updated=rail.getBounds();rail.setPosition(updated.x+43,updated.y);
    await pause(125);await host.follow();
    const userPosition=rail.getBounds();
    assert.equal(await host.cancel(true),'changed');assert.deepEqual(rail.getBounds(),userPosition);
    console.log('USER MOVE preserved');
    rail.setBounds({...original,y:area.y+171,height:area.height-198});
    await pause(100);const smaller=rail.getBounds();
    assert(await host.dock(false));
    assert(!host.anchor.adjusted&&host.anchor.height<home.height&&host.anchor.side==='top');
    assert.deepEqual(rail.getBounds(),smaller);console.log('SHRINK first',host.anchor.height);host.cancel(true);
    rail.setBounds({...original,y:area.y+12,height:area.height-252});
    await pause(110);
    assert(await host.dock(false));
    assert(!host.anchor.adjusted&&host.anchor.side==='bottom');
    host.cancel(true);
    console.log('FREE alternative bottom, changes',fits,restores);
    rail.setBounds(original);await pause(110);assert(await host.dock(false));
    host.close();await pause(525);assert.deepEqual(rail.getBounds(),original);
    console.log('PASS exit restoration');
  }finally{host.close();hero.destroy();rail.destroy()}
  app.exit(0);
}).catch(e=>{console.error(e);app.exit(1)});
