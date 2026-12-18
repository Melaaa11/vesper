const {app}=require('electron');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {setTimeout:pause}=require('node:timers/promises');

module.exports=async({main,pet,state,command,voice,schedule,desktop,send,board,...more})=>{
  const files=app.getPath('userData');
  const js=(source,w=main)=>w.webContents.executeJavaScript(source);
  const errors=[];
  const watch=w=>w.webContents.on('console-message',event=>{
    if(event.level==='error'||event.level===3)errors.push(event.message);
  });
  watch(main);watch(pet);
  const wait=async(f,ms=12000)=>{
    const deadline=Date.now()+ms;
    while(Date.now()<deadline){
      if(await f())return;
      await pause(125);
    }
    throw Error('Timed out: '+f);
  };
  const capture=async(name,w=main)=>{
    w.webContents.invalidate();await pause(290);
    await w.webContents.capturePage();await pause(190);
    const img=await w.webContents.capturePage();
    assert.ok(!img.isEmpty());
    fs.writeFileSync(path.join(files,name+'.png'),img.toPNG());
  };
  const click=async(selector,w=main)=>{
    await js('document.querySelector('+JSON.stringify(selector)+').click()',w);await pause(148);
  };
  const go=id=>click('[data-page="'+id+'"]');
  const type=(selector,value,w=main)=>js('(()=>{const e=document.querySelector('+JSON.stringify(selector)+');e.value='+JSON.stringify(value)+';for(const name of ["input","change"])e.dispatchEvent(new Event(name))})()',w);
  await wait(()=>js('document.body.dataset.ready==="true"'));
  await wait(()=>js('document.body.dataset.ready==="true"',pet));
  state.settings.voice=false;
  voice.silence();
  send('activity',{pet:true,main:true});
  const args={js,click,go,capture,type,wait,pause,assert,fs,path,main,pet,state,command,voice,schedule,desktop,send,board,files,...more};
  const subset=process.argv.find(a=>a.startsWith('--only='))?.split('=')[1]||'';
  if(!subset||subset==='board'){
    desktop.media={playing:true,type:'Music',title:'Moonlight Waltz',artist:'Vesper',position:61,length:144,genres:['Waltz']};
    await go('board');await wait(()=>js('document.querySelectorAll(".dashboard .tile").length===10'));
    await board.command({op:'todo',value:'Проверить походку Крул'});
    await board.command({op:'todo',value:'Послушать плейлист'});
    await board.command({op:'addNote',value:'Идея для костюма — бархат и светлая вышивка.'});
    await board.command({op:'timer',value:'work',detail:1500});
    await board.command({op:'tile',value:'Мой день',detail:'Полчаса на чтение и отдых'});
    await wait(()=>js('document.querySelector(".tile-sys .reading").textContent.length>0'));
    await capture('today');await js('document.querySelector("#content").scrollTop=470');
    await capture('today2');
    for(const id of ['clock','timer','tasks','notes','island','sys','calendar','music','weather','rates',state.tiles[0].id]){
      await board.command({op:'widget',id});
      const w=board.windows.get(id);
      assert.ok(w,id);watch(w);
      await wait(()=>js('document.body.dataset.ready==="true"',w));
      assert.ok(w.isAlwaysOnTop(),'Window above desktop: '+id);
      assert.equal(await js('!!document.querySelector(".tile")',w),true);
      if(['sys','calendar','island','timer','music'].includes(id))await capture('widget-'+id,w);
      await board.command({op:'pin',id});
      assert.ok(!w.isAlwaysOnTop());w.close();
      await wait(()=>!board.windows.has(id));
    }
    await board.command({op:'timer',value:'reset'});
    console.log('PASS 10 desktop widgets and custom tile',board.monitor.reading?.gpu?.load);
    await go('look');
    await js('document.querySelector(".looks button:last-child").click()');
    await command('setting',{key:'crown',value:true});
    await command('setting',{key:'court',value:true});
    await command('act','kitten');await pause(3010);
    await capture('kitten');
    await js('document.querySelector("#content").scrollTop=690');
    await capture('danceUI');
    await click('.gestures button:last-child');
    assert.equal(await js('document.querySelectorAll("#dialog [data-gesture]").length'),50);
    await click('#dialog [data-gesture=rock]');
    await wait(()=>js('document.querySelector("canvas").dataset.action==="rock"'));
    await command('act','idle');
    for(const genre of Object.keys(require('../Core/music.cjs').names)){
      send('rhythm',{active:true,genre,tempo:123,beat:.78,beatId:12,energy:.6});
      await wait(async()=>await js('document.querySelector("canvas").dataset.action',pet)===genre,3900);
    }
    send('rhythm',{active:false,tempo:123,beat:0});await pause(340);
    console.log('PASS genre changes');
  }
  for(const name of ['flows','studio','connections','workshop','phone','agent','lighting','vrm']){
    const file=path.join(__dirname,'probe-'+name+'.cjs');
    if(fs.existsSync(file)&&(!subset||subset===name))await require(file)(args);
  }
  await pause(440);
  assert.deepEqual(errors,[]);
  console.log('PASS COMPONENTS',subset);
  app.quit();
};

