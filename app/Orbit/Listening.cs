using System.Runtime.InteropServices;
using Windows.Media.Control;
using NAudio.Wave;
using NAudio.Dsp;

// Render endpoint only. No raw samples cross the process boundary.
internal sealed class Spectrum : IDisposable
{
    private readonly object gate=new();
    private readonly SoundJudge? judge;
    private BeatGrid tempo=new();
    private long chunkAt;
    private double lastBass;
    private const int Size=2048;
    private readonly float[] ring=new float[Size],win=new float[Size],previous=new float[Size/2];
    private readonly Complex[] fft=new Complex[Size];
    private int head,hop;
    private WasapiLoopbackCapture? input;
    private long last;
    private double bass,mid,high,attack,rms;
    private volatile bool lost;
    internal bool Lost=>lost;
    public Spectrum(bool synthetic=false)
    {
        for(int i=0;i<Size;i++)win[i]=.5f-.5f*MathF.Cos(2*MathF.PI*i/(Size-1));
        if(synthetic)return;
        judge=new SoundJudge();
        var source=new WasapiLoopbackCapture();
        input=source;
        var format=source.WaveFormat;
        int stride=format.BlockAlign;
        int channels=format.Channels;
        int bits=format.BitsPerSample;
        int hz=format.SampleRate;
        if(bits!=32&&bits!=16){source.Dispose();judge.Dispose();throw new InvalidOperationException("Unsupported format");}
        source.DataAvailable+=(s,e)=>{
            var time=Environment.TickCount64;
            if(chunkAt>0&&time-chunkAt>574){
                judge.Reset();
                Array.Clear(ring);Array.Clear(previous);hop=0;
                lock(gate){tempo=new BeatGrid();lastBass=attack=rms=0;}
            }
            chunkAt=time;
            var buffer=e.Buffer;
            for(int i=0;i+stride<=e.BytesRecorded;i+=stride){
                float v=0;
                for(int j=0;j<channels;j++)v+=bits==32?BitConverter.ToSingle(buffer,i+j*4):BitConverter.ToInt16(buffer,i+j*2)/32768f;
                Put(v/channels,hz);
            }
        };
        source.RecordingStopped+=(s,e)=>lost=true;
        try{source.StartRecording();}catch{source.Dispose();judge.Dispose();throw;}
    }
    internal void Put(float x,int hz)
    {
        judge?.Feed(x,hz);
        ring[head]=float.IsFinite(x)?Math.Clamp(x,-1,1):0;head=(head+1)%Size;
        if(++hop<Size/2)return;
        hop=0;
        double power=0;
        for(int i=0;i<Size;i++){
            float y=ring[(head+i)%Size];
            fft[i].X=win[i]*y;fft[i].Y=0;
            power+=y*y;
        }
        FastFourierTransform.FFT(true,11,fft);
        double b=0,m=0,h=0,f=0;
        for(int j=1;j<Size/2;j++){
            float hz0=j*(float)hz/Size;
            if(hz0<28||hz0>16000)continue;
            float magnitude=MathF.Sqrt(fft[j].X*fft[j].X+fft[j].Y*fft[j].Y);
            f+=Math.Max(0,magnitude-previous[j])*(hz0<160?2.1:1);
            previous[j]=magnitude;
            if(hz0<178)b+=magnitude;
            else if(hz0<2300)m+=magnitude;
            else h+=magnitude;
        }
        lock(gate){
            double sum=b+m+h+.0000001;
            tempo.Push(2.94*Math.Max(0,b-lastBass)+f,hz);lastBass=b;
            bass=b/sum;mid=m/sum;high=h/sum;
            attack=Math.Max(attack,Math.Clamp(f/(sum+.0003),0,1));
            rms=Math.Sqrt(power/Size);last=Environment.TickCount64;
        }
    }
    internal object Read()
    {
        lock(gate){
            bool active=Environment.TickCount64-last<175&&rms>.00001;
            double num(double v)=>active?Math.Round(v,4):0;
            var data=new{low=num(bass),mid=num(mid),high=num(high),attack=num(attack),rms=num(rms),tempo=tempo.Get(),score=active?judge?.Current:null,unavailable=judge?.Failed==true};
            attack=0;
            return data;
        }
    }
    internal static object Test()
    {
        var results=new List<object>();
        foreach(int tone in new[]{80,880,6100}){
            using var test=new Spectrum(true);
            for(int i=0;i<48000;i++){
                test.Put(.4f*MathF.Sin(i*2*MathF.PI*tone/48000),48000);
                if(i==46079)test.Read();
            }
            results.Add(test.Read());
        }
        return results;
    }
    public void Dispose()
    {
        var old=input;input=null;
        if(old==null)return;
        try{old.StopRecording();}catch{}
        try{old.Dispose();}catch{}
        judge?.Dispose();
        Array.Clear(ring);Array.Clear(fft);Array.Clear(previous);
    }
}

internal static class Playback
{
    private static GlobalSystemMediaTransportControlsSessionManager? manager;
    private static Task<object?>? fetching;
    private static long refreshed;
    private static object? cached;
    // Do not wait on I/O from the player on the 20 Hz beat path.
    private static async Task<object?> Query()
    {
        try{
            manager??=await GlobalSystemMediaTransportControlsSessionManager.RequestAsync();
            var session=manager.GetCurrentSession();
            if(session==null)return null;
            var status=session.GetPlaybackInfo();
            var prop=await session.TryGetMediaPropertiesAsync();
            if(prop==null)return null;
            var timing=session.GetTimelineProperties();
            var mode=status.PlaybackStatus;
            return new {
                playing=mode==GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing,
                type=prop.PlaybackType?.ToString()??status.PlaybackType?.ToString()??"",
                title=prop.Title,artist=prop.Artist,album=prop.AlbumTitle,
                genres=prop.Genres?.Take(10).ToArray()??Array.Empty<string>(),
                position=(long)timing.Position.TotalSeconds,length=(long)timing.EndTime.TotalSeconds
            };
        }catch{manager=null;return null;}
    }
    internal static object? Info()
    {
        var now=Environment.TickCount64;
        if(fetching?.IsCompleted==true){
            cached=fetching.IsCompletedSuccessfully?fetching.Result:null;
            fetching=null;
        }
        if(fetching==null&&(refreshed==0||now-refreshed>1250)){
            refreshed=now;
            fetching=Task.Run(async()=>await Query().WaitAsync(TimeSpan.FromSeconds(3)));
        }
        return cached;
    }
    internal static void Clear(){cached=null;fetching=null;manager=null;refreshed=0;}
}

