const path=require('node:path');
const fs=require('node:fs');
const {createHash}=require('node:crypto');
const root=path.resolve(__dirname,'../../outputs/Vesper/resources/app');
const {motions}=require('../Vesper/Core/gestures.cjs');
const {Synth,waveBytes}=require('../Vesper/Core/synth.cjs');
const q=new Synth(path.join(root,'VoiceDesign'));
const folder=path.join(root,'VoiceDesign','Replies');
const phrases=[...Object.values(motions).map(x=>x[2]),'Посижу на краю окна.','Уже встаю.','Здесь мало места для посадки на окно. Присяду на месяц.',
    'Включу танец, когда услышу ритм.','Хорошо, музыку оставлю тебе.'];
fs.mkdirSync(folder,{recursive:true});
(async()=>{
  let total=0,made=0;
  const report=[];
  for(const speaker of ['v1','v2','v3','v4','v5']){
    for(const [index,text] of phrases.entries()){
      const file=path.join(folder,createHash('sha256').update(speaker+text).digest('hex').slice(0,22)+'.wav');
      const start=Date.now();
      if(!fs.existsSync(file)){
        const wav=await q.render(speaker,text,new AbortController().signal);
        waveBytes(wav);
        fs.writeFileSync(file,wav,{flag:'wx'});
        made++;
      }
      const wav=waveBytes(fs.readFileSync(file));
      const seconds=(wav.length-44)/48000;
      let energy=0,clipped=0;
      for(let j=44;j<wav.length;j+=2){
        const x=wav.readInt16LE(j);energy+=x*x;
        if(Math.abs(x)>32749)clipped++;
      }
      const rms=Math.sqrt(energy/((wav.length-44)/2));
      if(seconds<.41||rms<118||clipped/wav.length>.002)throw Error('poor sample '+speaker+' '+index);
      report.push({speaker,text,file:path.basename(file),seconds:+seconds.toFixed(3),db:Math.round(20*Math.log10(rms/32768)),clipped});
      console.log(++total,speaker,index,Math.round(seconds*1000),Date.now()-start,q.useGPU?'GPU':'CPU');
    }
    fs.writeFileSync('../cache-report.json',JSON.stringify(report,null,2));
  }
  console.log('COMPLETE',total,'lines',made,'new');
})().catch(err=>{console.error(err);process.exitCode=1});

