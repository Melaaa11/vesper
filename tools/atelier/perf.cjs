const {app,BrowserWindow}=require('electron');
const {setTimeout:pause}=require('node:timers/promises');
const path=require('node:path');
app.setPath('userData',path.resolve(__dirname,'../perf-profile'));
app.whenReady().then(async()=>{
  console.log('F',app.getGPUFeatureStatus().webgl,app.getGPUFeatureStatus().gpu_compositing);
  const win=new BrowserWindow({width:316,height:400,transparent:true,focusable:false,frame:false,show:false,webPreferences:{backgroundThrottling:false}});
  const evalJS=s=>win.webContents.executeJavaScript(s);
  await win.loadFile(path.join(__dirname,'perf.html'));
  await evalJS('ready');
  console.log('loaded',app.getGPUFeatureStatus().webgl,app.getGPUFeatureStatus().gpu_compositing);
  await evalJS('run()');
  await pause(1500);
  await evalJS('resetStats()');
  await pause(3500);
  console.log('steady',JSON.stringify(await evalJS('stats()')));
  await evalJS('resetStats()');
  const fill=setInterval(()=>win.webContents.invalidate(),16);
  await pause(3500);
  clearInterval(fill);
  console.log('forced',JSON.stringify(await evalJS('stats()')));
  await evalJS('resetStats()');
  await evalJS('controller.active=false');
  const timer=await evalJS('window.n2=setInterval(()=>{controller.motion.update(1/45,{});controller.draw()},22);true');
  await pause(3500);
  console.log('timed',JSON.stringify(await evalJS('stats()')));
  app.exit(0);
}).catch(e=>{console.error(e);app.exit(1)});

