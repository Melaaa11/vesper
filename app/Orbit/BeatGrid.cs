// An onset clock in the audio callback's time base. Polling Windows volume
// at UI frame intervals cannot distinguish a triplet or a 3/4 accent.
internal sealed class BeatGrid
{
    internal sealed record Fit(int bpm,double confidence,double triple,double phase,int beats);
    private readonly double[] signal=new double[1600];
    private readonly double[] history=new double[1600];
    private readonly double[] acf=new double[484];
    private int head,count,skip,beats;
    private double trend,rate,period,confidence,triple,origin;
    private long ticks;
    internal void Push(double onset,int hz)
    {
        rate=(double)hz/1024;
        trend+=(onset-trend)*(1-Math.Exp(-1.3/rate));
        signal[head]=Math.Min(2.4,Math.Sqrt(Math.Max(0,onset-.53*trend)));
        head=(head+1)%signal.Length;count=Math.Min(count+1,signal.Length);ticks++;
        if(period>0&&ticks>=origin+period){beats++;origin+=period;}
        if(++skip>=rate*.379&&count>=rate*3.2){skip=0;FitTempo();}
    }
    private double At(double index)
    {
        int i=(int)Math.Floor(index);
        if(i<0||i+1>=acf.Length)return 0;
        return acf[i]+(acf[i+1]-acf[i])*(index-i);
    }
    private void FitTempo()
    {
        int n=Math.Min(count,(int)(rate*11.4));
        for(int i=0;i<n;i++)history[i]=signal[(head+signal.Length-1-i)%signal.Length];
        double mean=0,energy=0;
        for(int i=0;i<n;i++)mean+=history[i];
        mean/=n;
        for(int i=0;i<n;i++){
            history[i]-=mean;energy+=history[i]*history[i];
        }
        if(energy<.004){confidence=0;return;}
        int last=Math.Min((int)(rate*4.4),Math.Min(n-8,acf.Length-1));
        Array.Clear(acf);
        for(int d=1;d<=last;d++){
            double corr=0;
            for(int i=0;i<n-d;i++)corr+=history[i]*history[i+d];
            acf[d]=corr/energy*Math.Sqrt((double)n/(n-d));
        }
        double best=0,baseLag=0;
        for(int bpm=58;bpm<=190;bpm++){
            double lag=rate*60/bpm;
            double score=At(lag)+.5*At(2*lag)+.36*At(3*lag)+.27*At(4*lag);
            score*=Math.Exp(-.31*Math.Pow(Math.Log(bpm/111d),2));
            if(period>0&&Math.Abs(lag-period)<period*.055)score*=1+.14*confidence;
            if(score>best){best=score;baseLag=lag;}
        }
        if(best<.12){confidence*=.73;return;}
        // Fit the peak a fraction of a hop either side. Use the strongest
        // repeated transients as phase anchors, limiting any single correction.
        double refined=0,weights=0;
        for(int multiple=1;multiple<=4;multiple++){
            int idx=(int)Math.Round(baseLag*multiple);
            if(idx<2||idx+1>=last||acf[idx]<.066)continue;
            double cur=acf[idx],den=2*cur-acf[idx+1]-acf[idx-1];
            double shift=den>.00001?Math.Clamp(.5*(acf[idx+1]-acf[idx-1])/den,-.5,.5):0;
            refined+=cur*(idx+shift)/multiple;weights+=cur;
        }
        if(weights>0)baseLag=refined/weights;
        double pass=0,accent=0,loc=0,max=-1;
        Span<double> strides=stackalloc double[3];
        for(int j=0;j<baseLag;j++){
            double score=0,weight=0;
            for(double f=j;f<n-1;f+=baseLag){
                int k=(int)Math.Round(f);
                score+=.59*history[k]+.205*(history[Math.Max(k-1,0)]+history[Math.Min(k+1,n-1)]);
                weight++;
            }
            if(score/weight>max){max=score/weight;loc=j;}
        }
        int q=0;
        for(double f=loc;f<n-1;f+=baseLag){
            int k=(int)Math.Round(f);
            double strength=Math.Max(0,history[k])+.41*(Math.Max(0,history[Math.Max(0,k-1)])+Math.Max(0,history[Math.Min(k+1,n-1)]));
            strides[q%3]+=strength;pass+=strength;q++;
        }
        if(q>=9&&pass>.08)accent=Math.Max(0,Math.Max(strides[0],Math.Max(strides[1],strides[2]))/pass-1.0/3);
        double contrast=At(3*baseLag)-.5*(At(2*baseLag)+At(4*baseLag));
        triple=n>rate*5?Math.Clamp(accent*2.7+Math.Max(0,contrast)*2.65,0,1):0;
        confidence=Math.Clamp(best*.951,0,1);
        if(period<1||Math.Abs(period-baseLag)>.17*period){
            period=baseLag;origin=ticks-loc;
        }else{
            period+=.253*(baseLag-period);
            double drift=Math.IEEERemainder(ticks-loc-origin,period);
            origin+=Math.Clamp(drift*.39,-.098*period,.098*period);
        }
    }
    internal Fit? Get()
    {
        if(period<=0)return null;
        return new Fit((int)Math.Round(rate*60/period),Math.Round(confidence,3),Math.Round(triple,3),
            Math.Round(((ticks-origin)/period+2)%1,3),beats);
    }
}

