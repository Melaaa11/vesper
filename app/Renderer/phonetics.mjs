// Stretch voiced segments without shifting the speaker's formants when changing tempo.
// Find the strongest normalized overlap near the expected splice and crossfade there.
export function stretch(ctx,buffer,factor){
  if(Math.abs(factor-1)<.001||buffer.duration<.16)return buffer;
  const rate=buffer.sampleRate;
  const frame=Math.floor(rate*.044),hop=Math.floor(frame*.5),margin=Math.floor(rate*.009);
  const x=buffer.getChannelData(0);
  const result=ctx.createBuffer(1,Math.floor(x.length*factor),rate),y=result.getChannelData(0);
  y.set(x.subarray(0,frame));
  const window=Float32Array.from({length:hop},(_,i)=>.5-.5*Math.cos(Math.PI*i/hop));
  for(let p=hop;p<y.length;p+=hop){
    const predicted=Math.round(p/factor);
    const lo=Math.max(0,predicted-margin),hi=Math.min(x.length-hop,predicted+margin);
    let at=Math.min(predicted,x.length-1),best=-Infinity;
    for(let j=lo;j<=hi;j+=3){
      let xy=0,xx=1e-8,yy=1e-8;
      for(let i=0;i<hop&&p+i<y.length;i+=6){
        const a=x[j+i],b=y[p+i];
        xy+=a*b;xx+=a*a;yy+=b*b;
      }
      const rank=xy/Math.sqrt(xx*yy)-.018*Math.abs(j-predicted)/margin;
      if(rank>best){best=rank;at=j}
    }
    const size=Math.min(frame,x.length-at,y.length-p);
    for(let i=0;i<size;i++)y[p+i]=i<hop?y[p+i]*(1-window[i])+x[at+i]*window[i]:x[at+i];
  }
  return result;
}

const clamp=x=>Math.max(0,Math.min(1,x));
// Estimate open, round and spread vowel shapes from the two main resonance bands.
export function lipReader(analyser,rate){
  const waveform=new Float32Array(analyser.fftSize);
  const power=new Float32Array(analyser.frequencyBinCount);
  let average=.072,open=0;
  function peak(a,b){
    let high=-105;
    for(let i=Math.round(a*analyser.fftSize/rate);i<Math.round(b*analyser.fftSize/rate);i++)
      high=Math.max(high,power[i]);
    return high;
  }
  return ()=>{
    analyser.getFloatTimeDomainData(waveform);
    analyser.getFloatFrequencyData(power);
    let energy=0;
    for(const value of waveform)energy+=value*value;
    const rms=Math.sqrt(energy/waveform.length);
    average=average*.976+.024*Math.max(.046,rms);
    const level=clamp((rms-.0035)/Math.max(.052,average*1.6));
    open+=(level-open)*(level>open?.84:.68);
    if(open<.021)return 0;
    const low=peak(230,540),mid=peak(570,1140),front=peak(1580,3710),hiss=peak(4900,9400);
    const spread=clamp(.24+(front-mid)*.045);
    const round=clamp(.18+(low-front-13)*.038)*(1-spread*.71);
    const sibilant=clamp((hiss-low+5)*.043);
    return {open:open*(1-.64*sibilant),round,spread};
  };
}

