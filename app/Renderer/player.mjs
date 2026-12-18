import {stretch,lipReader} from './phonetics.mjs';
const api=window.vesper;
let source,ctx,interval;
export function silence(){
  clearInterval(interval);
  if(source){source.onended=null;source.stop();source.disconnect();source=null}
  api.live('viseme',0);
}
let current=0;
export function stopVoice(){current++;silence()}
export async function play(packet,onend){
  stopVoice();
  const token=current;
  try{
    ctx??=new AudioContext();
    if(ctx.state!=='running')await ctx.resume();
    const bytes=Uint8Array.from(atob(packet.wave),v=>v.charCodeAt(0));
    const buffer=await ctx.decodeAudioData(bytes.buffer);
    if(token!==current)return;
    const gain=ctx.createGain(),analyser=ctx.createAnalyser();
    analyser.fftSize=2048;
    analyser.smoothingTimeConstant=.32;
    gain.gain.value=packet.volume;
    const next=ctx.createBufferSource();
    // A restrained pitch arc, with a lowered phrase ending. The synthesizer compensates for tempo.
    const pitch=2**(packet.pitch/12);
    const time=ctx.currentTime, duration=buffer.duration/pitch;
    if(packet.shaped){
      next.buffer=stretch(ctx,buffer,pitch/(packet.rate||1));
      next.playbackRate.value=pitch;
    }else{
      next.buffer=buffer;
      next.playbackRate.setValueAtTime(pitch*1.012,time);
      next.playbackRate.linearRampToValueAtTime(pitch*1.025,time+duration*.27);
      next.playbackRate.linearRampToValueAtTime(pitch,time+duration*.73);
      next.playbackRate.linearRampToValueAtTime(pitch*.947,time+duration);
    }
    next.connect(analyser);analyser.connect(gain);gain.connect(ctx.destination);
    const read=lipReader(analyser,ctx.sampleRate);
    interval=setInterval(()=>api.live('viseme',read()),33);
    next.onended=()=>{
      if(token!==current)return;
      clearInterval(interval);source=null;
      analyser.disconnect();gain.disconnect();
      api.live('ended',packet.id);onend();
    };
    next.start();
    source=next;
  }catch(e){if(token===current){clearInterval(interval);api.live('viseme',0);api.live('ended',packet.id);onend(e.message)}}
}
