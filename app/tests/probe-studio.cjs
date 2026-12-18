module.exports=async({js,click,go,capture,type,wait,pause,assert,main,state,command,send,fs,path,files})=>{
  const {nativeImage}=require('electron');
  await go('look');
  await click('.photosLink');
  await wait(()=>js('document.body.classList.contains("photograph")'));
  const check=async k=>wait(()=>js('document.querySelector("#model").dataset.pose==='+JSON.stringify(k)));
  await check('peace');await capture('photo');
  await type('#photoPose','kitten');await type('#photoFace','bright');await type('#photoBack','night');
  await click('#photoPlay');await pause(380);await click('#photoPlay');
  await type('#photoTiming','4.12');
  await wait(()=>js('Math.abs(+document.querySelector("#model").dataset.photoTime-4.12)<.02'));
  await capture('photo2');
  // Replace only the isolated test instance's Save As dialog, retaining PNG validation and file I/O.
  const dialog=require('electron').dialog,save=dialog.showSaveDialog;
  let dest;
  dialog.showSaveDialog=async()=>({filePath:dest,canceled:false});
  try{
    for(const [pose,crop,face,shape,back,name,w,h] of [
      ['kitten','bust','bright','portrait','night','lovely',1800,2400],
      ['peace','close','wink','avatar','alpha','expressive',2160,2160],
      ['parasol','full','','mobile','rose','lockscreen',1440,2560],
      ['paws','half','shy','wide','dawn','catpose',2560,1440]]){
      dest=path.join(files,name+'.png');
      await type('#photoPose',pose);await type('#photoCrop',crop);
      await type('#photoFace',face);await type('#photoShape',shape);await type('#photoBack',back);
      await pause(450);const t=Date.now();
      await click('#photoSave');
      await wait(()=>js('!document.querySelector("#photoSave").disabled'),30000);
      assert.ok(fs.existsSync(dest)&&fs.statSync(dest).size>50000,await js('document.querySelector("#toast").textContent'));
      console.log(name,Date.now()-t,'ms',fs.statSync(dest).size);
      const img=nativeImage.createFromPath(dest);
      assert.deepEqual(img.getSize(),{width:w,height:h});
      const b=img.toBitmap(),alpha=(x,y)=>b[(x+y*w)*4+3];
      if(back==='alpha'){
        assert.equal(alpha(0,0),0);assert.equal(alpha(w/2,h/2),255);
      }else assert.equal(alpha(0,0),255);
      fs.writeFileSync(path.join(files,'mini-'+name+'.png'),img.resize({height:600}).toPNG());
    }
  }finally{dialog.showSaveDialog=save}
  await click('#photoClose');
  assert.equal(await js('document.body.classList.contains("photograph")'),false);
  await click('#focusModel');await go('options');
  await command('setting',{key:'theme',value:'blue'});
  await wait(()=>js('document.documentElement.dataset.theme==="blue"'));
  await command('setting',{key:'theme',value:'ruby'});
  console.log('PASS photo scrub, sizes, resolution, expression, alpha, theme');
};
