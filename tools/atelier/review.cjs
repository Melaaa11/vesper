const {app,BrowserWindow}=require('electron');
const path=require('node:path');
const fs=require('node:fs');
app.setPath('userData',path.resolve(__dirname,'../review-profile'));
app.whenReady().then(async()=>{
  const window=new BrowserWindow({width:840,height:1060,show:false,webPreferences:{backgroundThrottling:false}});
  window.webContents.on('console-message',event=>console.log(event.message?.slice(-950)));
  await window.loadFile(path.join(__dirname,'review.html'));
  await window.webContents.executeJavaScript('ready');
  if(process.env.CUSTOM){
    for(const [name,args] of Object.entries(JSON.parse(fs.readFileSync('poses.json','utf8')))){
      const encoded=await window.webContents.executeJavaScript('capture(...'+JSON.stringify(args)+')');
      fs.writeFileSync(path.resolve(__dirname,'../'+name+'.png'),Buffer.from(encoded.split(',')[1],'base64'));
    }
    app.exit(0);return;
  }
  if(process.env.MONTAGE){
    const scenes=JSON.parse(fs.readFileSync('shots.json','utf8'));
    for(const [name,args] of Object.entries(scenes)){
      const encoded=await window.webContents.executeJavaScript('montage(...'+JSON.stringify(args)+')');
      fs.writeFileSync(path.resolve(__dirname,'../'+name+'.png'),Buffer.from(encoded.split(',')[1],'base64'));
    }
    app.exit(0);return;
  }
  for(const [name,args] of Object.entries({
      detail:[.44,1.485,.07],woman:[1.84,.846,.1],oblique:[.65,1.411,-.68],
      profile:[1.84,.846,1.47],backview:[1.84,.846,3.05],smile:[.54,1.485,-.13,'wink',.81],wave:[1.92,.845,.21,'wave',1.23],bow:[1.94,.846,-1.1,'bow',1.61],heart:[1.9,.84,.14,'heart',1.44],dance:[1.94,.84,.12,'dance',1.47],
      backcape:[1.92,.84,3.13,'idle',2.92,'ruby',true],snow:[1.92,.84,-.35,'wave',1.54,'snow',true],lilac:[1.92,.84,.13,'idle',1.9,'lilac',true], speak:[.49,1.495,.19,'talk',1.92],
      icon:[.454,1.465,.26,'idle',.81,'ruby',false,0,'icon'],
      portrait:[.65,1.396,-.14,'talk',1.25,'ruby',false,-.55,'portrait'],
      highleft:[1.99,.84,-.25,'idle',1.47,'ruby',true,-1,'preview',.95],
      lowright:[1.99,.84,.48,'idle',2.92,'ruby',true,1,'preview',-1],
      reverse:[1.94,.845,0,'turn',2.064,'ruby',true],courtesy:[1.96,.83,.08,'bow',1.75,'ruby',true]})){
    const encoded=await window.webContents.executeJavaScript('capture('+args.map(x=>JSON.stringify(x)).join(',')+')');
    fs.writeFileSync(path.resolve(__dirname,'../'+name+'.png'),Buffer.from(encoded.split(',')[1],'base64'));
  }
  app.exit(0);
}).catch(err=>{console.error(err);app.exit(1)});
