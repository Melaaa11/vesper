const fs=require('node:fs');
const path=require('node:path');
const {defaults,createChat}=require('./skills.cjs');

module.exports=function store(folder) {
  fs.mkdirSync(folder,{recursive:true});
  const file=path.join(folder,'companion.json');
  const bak=file+'.bak';
  let state=defaults();
  let restored=false;
  for(const name of [file,bak]){
    if(!fs.existsSync(name))continue;
    try{
      const data=JSON.parse(fs.readFileSync(name,'utf8'));
      if(!Array.isArray(data.chats))continue;
      state={...state,...data,settings:{...state.settings,...data.settings}};
      restored=name===bak;
      break;
    }catch{restored=true}
  }
  if(!['v1','v2','v3','v4','v5','irina'].includes(state.settings.speaker)){
    Object.assign(state.settings,{speaker:'v1',pitch:0,rate:1});
  }
  if(!state.chats.length)state.chats=[createChat()];
  if(!state.chats.some(c=>c.id===state.active))state.active=state.chats[0].id;
  function save(){
    const staging=file+'.tmp';
    fs.writeFileSync(staging,JSON.stringify(state),'utf8');
    if(fs.existsSync(file)&&!restored)fs.copyFileSync(file,bak);
    fs.renameSync(staging,file);
    restored=false;
  }
  return {state,save};
};
