const {spawn}=require('node:child_process');
const path=require('node:path');
const fs=require('node:fs');
const {createHash}=require('node:crypto');

const reference='Ну здравствуй. Ты и правда думал, что я тебя не замечу? Я Крул. Подойди поближе.';
const words=['ноль','один','два','три','четыре','пять','шесть','семь','восемь','девять','десять','одиннадцать','двенадцать','тринадцать','четырнадцать','пятнадцать','шестнадцать','семнадцать','восемнадцать','девятнадцать'];
const tens=['','','двадцать','тридцать','сорок','пятьдесят','шестьдесят','семьдесят','восемьдесят','девяносто'];
const hundreds=['','сто','двести','триста','четыреста','пятьсот','шестьсот','семьсот','восемьсот','девятьсот'];
function form(n,one,two,many){
  if(n%100>10&&n%100<20)return many;
  return n%10===1?one:n%10>=2&&n%10<=4?two:many;
}
function number(n,female=false){
  if(n===0)return words[0];
  const parts=[];
  if(n>=1000){
    const t=Math.floor(n/1000);
    parts.push(number(t,true),form(t,'тысяча','тысячи','тысяч'));
    n%=1000;
  }
  if(n>=100){parts.push(hundreds[Math.floor(n/100)]);n%=100}
  if(n>=20){parts.push(tens[Math.floor(n/10)]);n%=10}
  if(n)parts.push(female&&n<3?['','одна','две'][n]:words[n]);
  return parts.join(' ');
}
function expand(text){
  return text.replace(/(?<!\d)([01]?\d|2[0-3]):([0-5]\d)(?!\d)/g,(_,h,m)=>
    number(+h)+' '+form(+h,'час','часа','часов')+(+m?' '+number(+m,true)+' '+form(+m,'минута','минуты','минут'):' ровно'))
    .replace(/\b([0-9]{1,6})\s+(?=минут|секунд|недел|задач|запис)/giu,(_,n)=>number(+n,true)+' ')
    .replace(/(?<![\d\p{L}])\d{1,6}(?![\d\p{L}])/gu,n=>number(+n))
    .replace(/\s+/g,' ').trim();
}

function splitText(input){
  let s=expand(input);
  const parts=[];
  while(s.length>132){
    const span=s.slice(0,128);
    const edges=[...span.matchAll(/[.?!…]\s/g)].filter(m=>m.index>22);
    const small=[...span.matchAll(/[,;—]\s/g)].filter(m=>m.index>33);
    const e=edges.at(-1)||small.at(-1);
    const size=e?e.index+1:span.lastIndexOf(' ')>20?span.lastIndexOf(' '):128;
    const part=s.slice(0,size);
    parts.push(/[.?!…;,]$/.test(part)?part:part+',');
    s=s.slice(size).trim();
  }
  if(s)parts.push(s);
  return parts;
}

function waveBytes(wave){
  if(wave.length<4844||wave.length%2||wave.toString('ascii',0,4)!=='RIFF'||wave.toString('ascii',8,12)!=='WAVE'||
     wave.readUInt16LE(20)!==1||wave.readUInt16LE(22)!==1||wave.readUInt32LE(24)!==24000||wave.readUInt16LE(34)!==16||
     wave.toString('ascii',36,40)!=='data')throw Error('Синтезатор вернул неверный формат записи.');
  const samples=new Int16Array(wave.buffer,wave.byteOffset+44,(wave.length-44)/2);
  let start=0,end=samples.length;
  const audible=i=>Math.abs(samples[i])>97;
  while(start<end&&!audible(start))start++;
  while(end>start&&!audible(end-1))end--;
  if(end-start<600)throw Error('Пустая запись.');
  start=Math.max(0,start-1440);
  end=Math.min(samples.length,end+4080);
  // A pipe uses provisional lengths. Replace them before passing the PCM to Web Audio.
  const spans=[wave.subarray(0,44)];
  let previous=start,quiet=0;
  for(let i=start;i<end;i+=240){
    let energy=0;
    for(let k=i;k<Math.min(end,i+240);k++)energy+=samples[k]*samples[k];
    if(energy/240<52*52){quiet+=240;continue}
    if(quiet>=18000){
      spans.push(wave.subarray(44+2*previous,44+2*(i-quiet+5880)));
      previous=i-4800;
    }
    quiet=0;
  }
  spans.push(wave.subarray(44+2*previous,44+2*end));
  const buffer=Buffer.concat(spans);
  buffer.writeUInt32LE(buffer.length-8,4);
  buffer.writeUInt32LE(buffer.length-44,40);
  return buffer;
}

class Synth {
  constructor(dir=path.join(__dirname,'..','VoiceDesign')){
    this.dir=dir;
    this.cached=new Map();
    this.useGPU=fs.existsSync(path.join(dir,'qwen-vk.exe'));
  }
  warm(){
    for(const speaker of ['v1','v2','v3','v4','v5']){
      try{this.remember(speaker,reference,waveBytes(fs.readFileSync(path.join(this.dir,speaker+'.wav'))))}catch{}
    }
  }
  remember(speaker,text,buffer){
    while(this.cached.size>=22)this.cached.delete(this.cached.keys().next().value);
    this.cached.set(speaker+text,buffer);
    return buffer;
  }
  async render(speaker,text,signal){
    if(!['v1','v2','v3','v4','v5'].includes(speaker))throw Error('Неизвестный профиль голоса.');
    const hit=this.cached.get(speaker+text);
    if(hit)return hit;
    const filename=createHash('sha256').update(speaker+text).digest('hex').slice(0,22)+'.wav';
    const builtin=path.join(this.dir,'Replies',filename);
    if(fs.existsSync(builtin))return this.remember(speaker,text,waveBytes(fs.readFileSync(builtin)));
    if(this.useGPU){
      try{return this.remember(speaker,text,await this.generate('qwen-vk.exe',speaker,text,signal))}
      catch(error){if(signal.aborted)throw error;this.useGPU=false}
    }
    return this.remember(speaker,text,await this.generate('qwen-tts.exe',speaker,text,signal));
  }
  generate(exe,speaker,text,signal){
    return new Promise((resolve,reject)=>{
      signal.throwIfAborted();
      const limit=Math.min(325,Math.max(58,Math.ceil(text.length*1.72+25)));
      const child=spawn(path.join(this.dir,exe),['--model','qbase.gguf','--codec','tokenizer.gguf','--lang','Russian',
        '--ref-spk',speaker+'.spk','--ref-rvq',speaker+'.rvq','--ref-text','phrase.txt','--seed','39',
        '--temp','0.65','--max-new',String(limit),'-o','-'],{cwd:this.dir,windowsHide:true,stdio:['pipe','pipe','ignore'],signal});
      const chunks=[];
      let bytes=0;
      const timer=setTimeout(()=>child.kill(),55000);
      child.stdin.on('error',()=>{});
      child.stdout.on('data',v=>{
        bytes+=v.length;
        if(bytes>1600000)child.kill();
        else chunks.push(v);
      });
      child.once('error',err=>{clearTimeout(timer);reject(err)});
      child.once('close',code=>{
        clearTimeout(timer);
        if(code!==0)return reject(Error('Синтез речи прерван.'));
        try{resolve(waveBytes(Buffer.concat(chunks)))}catch(error){reject(error)}
      });
      child.stdin.end(text+'\n','utf8');
    });
  }
}
module.exports={Synth,splitText,waveBytes,expand,reference};

