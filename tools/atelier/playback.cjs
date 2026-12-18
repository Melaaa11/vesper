const {app,BrowserWindow}=require('electron');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const fs=require('node:fs');
const path=require('node:path');
app.setPath('userData',path.resolve(__dirname,'../clip-profile'));
app.whenReady().then(async()=>{
  const window=new BrowserWindow({width:980,height:1100,show:false,webPreferences:{backgroundThrottling:false}});
  const js=source=>window.webContents.executeJavaScript(source);
  window.webContents.on('console-message',event=>{if(event.level==='error'||event.level===3)console.error(event.message?.slice(-500))});
  await window.loadFile(path.join(__dirname,'playback.html'));
  await js('ready');
  const fps=50,length=40;
  const filename=path.resolve(__dirname,'../Krul-Demo.mp4');
  const enc=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','mjpeg','-framerate',String(fps),'-i','pipe:0','-i','../RoseGarden.wav','-c:a','aac','-b:a','192k','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:v','libx264','-preset','veryfast','-threads','4','-crf','16','-movflags','+faststart',filename],{windowsHide:true,stdio:['pipe','ignore','pipe']});
  enc.stderr.on('data',v=>process.stderr.write(v));
  const end=once(enc,'close');
  for(let f=0;f<fps*length;f++){
    const buffer=Buffer.from(await js('renderPose('+f+','+fps+')'),'base64');
    if([32,94,267,473,638,859,1106,1348,1461,1587,1662,1776,1919].includes(f)){
      fs.writeFileSync('../frame'+f+'.png',Buffer.from(await js("document.querySelector('canvas').toDataURL('image/png').split(',')[1]"),'base64'));
    }
    if(!enc.stdin.write(buffer))await once(enc.stdin,'drain');
    if(f%100===0)console.log(f,'frames');
  }
  enc.stdin.end();
  const [code]=await end;
  if(code)throw Error('ffmpeg '+code);
  console.log('COMPLETE',fs.statSync(filename).size,'bytes');
  app.exit(0);
}).catch(e=>{console.error(e);app.exit(1)});

