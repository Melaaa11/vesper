const fs=require('node:fs');
const {createHash}=require('node:crypto');
const path=require('node:path');
const dir=path.resolve(__dirname,'../../outputs/Vesper/resources/app/VoiceDesign');
const {Synth}=require('../Vesper/Core/synth.cjs');
const q=new Synth(dir);
const folder=path.join(dir,'Replies');
fs.mkdirSync(folder,{recursive:true});
const phrases=['А вот и ты. Я уже начала скучать. Чем займёмся?','Вот и я!','Пусть это останется между нами.',
  'Так и быть, один оборот.','К твоим услугам.','Смотри внимательно. Дважды не показываю.','Только для тебя.'];
(async()=>{
  for(const [id,text] of ['Крул, который сейчас час?', 'Крул, открой калькулятор.', ...phrases].entries()){
    for(const speaker of id<2?['v1']:['v1','v2','v3','v4','v5']){
      const start=Date.now();
      const wav=await q.render(speaker,text,new AbortController().signal);
      fs.writeFileSync(path.resolve(__dirname,'../clip-'+id+'-'+speaker+'.wav'),wav);
      if(id>=2)fs.writeFileSync(path.join(folder,createHash('sha256').update(speaker+text).digest('hex').slice(0,22)+'.wav'),wav);
      console.log(id,speaker,Math.round((wav.length-44)/48),'ms in',Date.now()-start,'ms, Vulkan',q.useGPU);
    }
  }
})().catch(err=>{console.error(err);process.exitCode=1});

