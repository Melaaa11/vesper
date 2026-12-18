'use strict';
function toVRM(b){
  const n=b.readUInt32LE(12);
  const json=JSON.parse(b.toString('utf8',20,20+n));
  const links={hips:'Hips',spine:'Spine',chest:'Chest',neck:'Neck',head:'Head'};
  for(const [side,word] of [['L','left'],['R','right']]){
    for(const [k,v] of Object.entries({UpperArm:'Arm',LowerArm:'Forearm',Hand:'Hand',UpperLeg:'UpperLeg',LowerLeg:'LowerLeg',Foot:'Foot',Toes:'Toe',Shoulder:'Shoulder'}))
      links[word+k]=v+'.'+side;
  }
  const humanBones={};
  for(const [k,name] of Object.entries(links))humanBones[k]={node:json.nodes.findIndex(n=>n.name===name)};
  json.extensions??={};
  json.extensions.VRMC_vrm={specVersion:'1.0',meta:{name:'Vesper',authors:['Vesper'],licenseUrl:'https://vrm.dev/licenses/1.0/'},humanoid:{humanBones}};
  (json.extensionsUsed??=[]).push('VRMC_vrm');
  json.animations=[];
  const data=Buffer.from(JSON.stringify(json));
  const l=Math.ceil(data.length/4)*4;
  const header=Buffer.alloc(20+l,32);
  b.copy(header,0,0,20);
  header.writeUInt32LE(b.length+l-n,8);
  header.writeUInt32LE(l,12);
  data.copy(header,20);
  return Buffer.concat([header,b.subarray(20+n)]);
}
module.exports=async({js,click,wait,state,go,command,assert,wardrobe,main,pet,path,fs,files,pause,capture})=>{
  const sample=path.join(__dirname,'..','Assets','Crimson.glb');
  const simulated=path.join(files,'Companion.vrm');
  fs.writeFileSync(simulated,toVRM(fs.readFileSync(sample)));
  await go('look');
  await command('setting',{key:'animation',value:'manual'});
  for(const [file,format] of [[sample,'GLB'],[simulated,'VRM 1.0']]){
    const item=await wardrobe.add(file);
    assert.equal(item.format,format);
    await command('setting',{key:'outfit',value:item.id});
    for(const w of [main,pet]){
      await wait(async()=>{
        if(!state.settings.outfit)throw Error('Failed to parse '+format+' '+await js('document.querySelector("#toast").textContent'));
        return await js('document.querySelector("canvas").dataset.guest',w)===item.id;
      },26000);
      assert.equal(await js('document.querySelector("canvas").dataset.avatarVrm',w),String(format!=='GLB'));
      assert.ok(await js('Number(document.querySelector("canvas").dataset.avatarRig)',w)>=18);
    }
    await command('act','wave');
    await pause(1270);
    await capture(format==='GLB'?'avatar':'vrm');
    await js('document.querySelector("#outfit").value="";document.querySelector("#outfit").dispatchEvent(new Event("change"))');
    await wait(()=>!state.settings.outfit);
    await click('button[title="Убрать образ"]');await click('#confirm');
    await wait(()=>!state.wardrobe.length);
    assert.ok(fs.existsSync(file));
    console.log('PASS imported, animated, removed copy',format);
  }
  await command('setting',{key:'animation',value:'lively'});
};
