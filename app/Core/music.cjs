'use strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const {labels}=require('./gestures.cjs');
const genres=[
  ['melancholy',/(?:melanchol|melan[ck]olie|ballad|sad (?:pop|song|music|piano)|heartbreak|nocturne|sorrow|emotional piano|меланхол|грустн|печальн|баллад|ноктюрн|лирическ)/u],
  ['rap',/(?:\brap\b|(?:^|[^\p{L}])р[еэ]п(?:[^\p{L}]|$)|grime|\bdrill\b|\btrap\b|трэп|дри[лл]л)/u],
  ['breaks',/(?:drum\s*(?:[&'n]|and)?\s*(?:n\s*)?bass|drumstep|breakcore|dnb|jungle|neurofunk|брейкбит|драм[\s-]*(?:энд|н)?[\s-]*б[эе]йс)/u],
  ['lofi',/(?:lo[\s-]?fi|lo[\s-]?fi beats|jazzhop|chill(?:hop|out)?|ambient|downtempo|study beats|релакс|лоу[\s-]?фай|амбиент)/u],
  ['waltz',/(?:waltz|walzer|val[sс]e|classical|chamber|orchestra|piano solo|ballet|baroque|вальс|оркестр|классическ|классика|балет|барокко)/u],
  ['swing',/(?:jazz|big band|swing|blues|bebop|boogie|джаз|свинг|блюз|рок[\s-]?н[\s-]?ролл)/u],
  ['latin',/(?:salsa|reggaeton|reguetón|latin|bossa nova|bachata|tango|samba|сальса|самба|латино|бачата|танго)/u],
  ['phonk',/(?:phonk|montagem|фо[нм]к|агрессивный фонк)/u],
  ['folk',/(?:folk|polka|celtic|klezmer|танец народ|народн|хоровод|полька|фолк|кельт)/u],
  ['hiphop',/(?:hip[- ]?hop|\br[&' ]n?[&' ]?b\b|хип[- ]?хоп)/u],
  ['rock',/(?:\brock\b|metal|hardcore|grunge|punk|nu metal|shoegaze|indie rock|(?:^|[^\p{L}])рок(?:[^\p{L}]|$)|метал|панк|гранж)/u],
  ['electro',/(?:electr[io]|techno|house|trance|edm|dubstep|dance|hardstyle|garage|rave|synthwave|disco|электро|техно|хаус|транс|диско|рейв)/u],
  ['idol',/(?:\bpop\b|k[- ]?pop|j[- ]?pop|idol|anime|(?:^|[^\p{L}])поп(?:[^\p{L}]|$)|аниме|айдол|эстрад)/u]
];
const names=Object.fromEntries(genres.map(([key])=>[key,labels[key]]));
const fromText=value=>{
  const t=String(value||'').normalize('NFKC').toLowerCase().replace(/[\u2010-\u2015_]/g,'-');
  return genres.find(([,pattern])=>pattern.test(t))?.[0];
};
function metadata(media){
  if(!media?.playing)return null;
  const tag=fromText(media.genres?.join(' '));
  if(tag)return {genre:tag,reason:'Жанр из плеера'};
  const hint=fromText([media.title,media.album].filter(Boolean).join(' '));
  return hint?{genre:hint,reason:'По названию трека'}:null;
}
function infer({tempo,low=0,mid=0,high=0,attack=0,regular=0,strength=0,spectral=false}){
  // Fallbacks are estimates. No track text or waveform is persisted.
  if(tempo>=157)return 'breaks';
  if(spectral&&tempo<79&&low<.34&&attack<.115&&high<.18)return 'melancholy';
  if(spectral){
    if(tempo<102&&attack<.12&&high<.21)return 'lofi';
    if(tempo<108&&low>.52&&regular<.72)return 'rap';
    if(tempo<119&&low>.48&&regular<.86)return 'hiphop';
    if(tempo>107&&high>.22&&mid>.33&&low<.34&&strength>.18)return 'rock';
    if(tempo>111&&low>.34&&regular>=.63)return 'electro';
    if(mid>.62&&attack<.12&&tempo<113)return 'waltz';
    if(tempo>=101&&tempo<132&&regular<.46&&high>.14)return 'swing';
  }
  if(tempo<86)return 'lofi';
  if(tempo<102)return 'hiphop';
  if(tempo<119)return 'idol';
  if(tempo<=137)return 'electro';
  return 'rock';
}

// Detect relative changes within a single track. The same song at a different
// master volume should trigger the same accents. 'lift' is an estimate based
// on level and transients, not a claim that we recognize a particular chorus.
class Dynamics{
  reset(){
    this.short=0;this.long=0;this.age=0;this.level=.58;this.since=0;this.held=0;
    this.mode='pulse';this.suggest='pulse';
  }
  constructor(){this.reset()}
  sample(step,value,attack,beat){
    this.age+=step;this.held+=step;
    const scaled=value*(1+.19*attack+.105*beat);
    if(!this.long)this.short=this.long=Math.max(.001,scaled);
    this.short+=(scaled-this.short)*(1-Math.exp(-step/440));
    this.long+=(scaled-this.long)*(1-Math.exp(-step/(this.age<2800?660:12300)));
    const ratio=this.short/Math.max(.011,this.long);
    const candidate=this.age<2650?'pulse':
      ratio<(this.mode==='rest'?.92:.76)?'rest':ratio>(this.mode==='lift'?1.112:1.298)?'lift':'pulse';
    if(candidate!==this.suggest){this.suggest=candidate;this.since=0}
    else this.since+=step;
    if(this.mode!==candidate&&this.since>=(candidate==='pulse'?1370:478)&&this.held>1440){
      this.mode=candidate;this.held=0;
    }
    const target=this.age<2650?.58:clamp(.565+.78*(ratio-1)+.08*attack,.09,1);
    this.level+=(target-this.level)*(1-Math.exp(-step/557));
    return {passage:this.mode,intensity:+this.level.toFixed(3)};
  }
}

class Conductor{
  constructor(){
    this.dynamics=new Dynamics();this.energy=0;this.tempo=106;this.beatId=0;this.lastTransient=0;this.recent=[];this.age=0;
    this.low=0;this.mid=0;this.high=0;this.attack=0;
    this.lastTime=0;this.streak=0;this.signature=null;this.spectral=false;
  }
  measure(level,bands,pulse,now,{musicStyle='auto',musicOnly=false}={},media=null,evidence=null){
    const step=this.lastTime?clamp(now-this.lastTime,1,200):50;
    this.lastTime=now;
    const active=evidence?evidence.active:pulse.active&&(!musicOnly||!!media?.playing&&media.type!=='Video');
    const signature=media?.playing?[media.title,media.artist,media.album].join('\x1f'):'';
    if(signature!==this.signature||!active){
      this.choice=null;this.signature=signature;this.age=0;this.candidate=null;
      this.streak=0;this.recent=[];this.dynamics.reset();
      this.low=this.mid=this.high=this.attack=0;
    }
    const target=Math.sqrt(clamp(level,0,1));
    this.energy+=(target-this.energy)*(1-Math.exp(-step/367));
    this.spectral=!!bands;
    const transient=(!bands?.rms||bands.rms<.001)?0:bands.attack;
    if(bands&&bands.rms>.0005){
      const blend=1-Math.exp(-step/(this.age<800?274:1630));
      for(const field of ['low','mid','high','attack'])this[field]+=(bands[field]-this[field])*blend;
    }
    const hit=transient>Math.max(.275,this.attack*1.52)&&target>.061&&now-this.lastTransient>278;
    let beat=0;
    if((pulse.beat||hit)&&now-this.lastTransient>249){
      const diff=now-this.lastTransient;
      if(diff>285&&diff<=993){
        this.recent.push(diff);
        if(this.recent.length>14)this.recent.shift();
      }
      this.lastTransient=now;this.beatId++;
      beat=clamp(Math.max(pulse.beat,transient),.4,1);
    }
    const sorted=this.recent.slice().sort((a,b)=>a-b);
    const median=sorted[Math.floor(sorted.length*.5)];
    const supporting=sorted.filter(x=>Math.abs(x-median)<median*.18);
    const regular=supporting.length/Math.max(1,sorted.length);
    const grid=bands?.tempo;
    const locked=grid?.confidence>.27&&grid.bpm>55&&grid.bpm<199;
    const measured=locked?grid.bpm:supporting.length>2?60000*supporting.length/supporting.reduce((a,b)=>a+b,0):pulse.tempo;
    this.tempo+=(clamp(measured,60,198)-this.tempo)*(1-Math.exp(-step/(this.age>3000?742:341)));
    if(active)this.age+=step;
    const forced=Object.hasOwn(names,musicStyle)?{genre:musicStyle,reason:'Вручную'}:null;
    const hint=forced||metadata(media);
    const audioStyle=evidence?.triple?'waltz':evidence?.style;
    const inferred=Object.hasOwn(names,audioStyle)?audioStyle:infer({...this,regular,strength:this.energy});
    const why=evidence?.triple?'Трёхдольный размер':audioStyle?'По звучанию':bands?'По ритму и спектру':'По темпу';
    if(hint)this.choice=hint;
    else if(!this.choice||this.age<2200||this.choice.reason.includes('плеера')){
      if(!this.choice||this.age>=1690)this.choice={genre:inferred,reason:why};
    }else if(this.choice.genre!==inferred){
      this.streak=this.candidate===inferred?this.streak+step:0;
      this.candidate=inferred;
      if(this.streak>=3840){this.choice={genre:inferred,reason:why};this.streak=0}
    }else{this.streak=0;this.candidate=null}
    const choice=this.choice||{genre:'idol',reason:'Определяю ритм'};
    return {active,beat,tempo:Math.round(this.tempo),energy:+this.energy.toFixed(3),beatId:this.beatId,
      status:evidence?.status||'',phase:locked?grid.phase:undefined,phaseStamp:now,
      ...choice,...this.dynamics.sample(step,target,this.attack,beat),label:names[choice.genre],spectrum:!!bands};
  }
}
module.exports={Dynamics,Conductor,names,infer,metadata,fromText};

