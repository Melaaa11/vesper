using System.Diagnostics;
using Microsoft.ML.OnnxRuntime;
using Microsoft.ML.OnnxRuntime.Tensors;
using NAudio.CoreAudioApi;
using System.Text.Json;

// Only audio classifications and music features leave this process.
// 0.975 seconds of mono samples are held in a circular buffer. No audio files,
// Windows microphone, cloud recognition or ASR are involved.
internal sealed class SoundJudge:IDisposable
{
    internal sealed record Score(int serial,double music,double speech,double vocal,double rap,
        double game,double jingle,string style,double styleScore,double classical,double sad);
    const int Size=15600, Step=5120;
    private readonly float[] circular=new float[Size], mono=new float[Size];
    private int index,until=Size,phase,serial,working;
    private InferenceSession? network;
    private readonly object sync=new();
    private volatile bool closed,unavailable;
    private Score? latest;
    private long timestamp;
    private readonly bool synchronous;
    private float one,two,three,coeff;
    private int frequency;
    private double dc;
    internal bool Failed=>unavailable;
    internal Score? Current=>!synchronous&&Environment.TickCount64-Interlocked.Read(ref timestamp)>1160?null:Volatile.Read(ref latest);
    internal SoundJudge(bool synchronous=false){this.synchronous=synchronous;}
    private InferenceSession Open()
    {
        var path=Path.GetFullPath(Path.Combine(AppContext.BaseDirectory,"..","Assets","yamnet.onnx"));
        using var opts=new SessionOptions();
        opts.IntraOpNumThreads=1;opts.InterOpNumThreads=1;
        opts.GraphOptimizationLevel=GraphOptimizationLevel.ORT_ENABLE_ALL;
        opts.AddSessionConfigEntry("session.intra_op.allow_spinning","0");
        opts.AddSessionConfigEntry("session.inter_op.allow_spinning","0");
        return new InferenceSession(path,opts);
    }
    internal void Reset()
    {
        Array.Clear(circular);until=Size;index=phase=0;dc=one=two=three=0;
        Volatile.Write(ref latest,null);
        Interlocked.Exchange(ref timestamp,0);
    }
    internal void Feed(float sample,int hz)
    {
        if(closed||unavailable)return;
        if(frequency!=hz){
            frequency=hz;coeff=1-MathF.Exp(-2*MathF.PI*7400/hz);phase=0;
        }
        // DC removal + 3-pole low-pass before resampling the playback mix to 16 kHz.
        if(!float.IsFinite(sample))sample=0;
        dc+=.00134*(sample-dc);
        one+=coeff*(sample-(float)dc-one);two+=coeff*(one-two);three+=coeff*(two-three);
        phase+=16000;
        while(phase>=hz){
            phase-=hz;
            circular[index]=hz<=16000?sample:three;index=(index+1)%Size;
            if(--until>0)continue;
            until=Step;
            if(Interlocked.CompareExchange(ref working,1,0)!=0)continue;
            Array.Copy(circular,index,mono,0,Size-index);
            Array.Copy(circular,0,mono,Size-index,index);
            if(synchronous)Evaluate();
            else _=Task.Run(Evaluate);
        }
    }
    private void Evaluate()
    {
        try{
            lock(sync){
                if(closed)return;
                double sum=0;
                foreach(float v in mono)sum+=v*v;
                if(sum<Size*.000000013){
                    Publish(new Score(++serial,0,0,0,0,0,0,"",0,0,0));return;
                }
                var gain=(float)Math.Clamp(.058/Math.Sqrt(sum/Size),.54,44);
                for(int i=0;i<Size;i++)mono[i]=Math.Clamp(mono[i]*gain,-1,1);
                network??=Open();
                var input=new DenseTensor<float>(mono,new[]{1,Size});
                using var results=network.Run(new[]{NamedOnnxValue.CreateFromTensor("waveform",input)});
                var p=results.First().AsEnumerable<float>().ToArray();
                double Max(params int[] categories)=>Math.Round(categories.Max(i=>p[i]),4);
                double speech=Max(0,1,2,3,4,5,6,9,10,11,12,13,15,19,20);
                double music=Max(132,133,156,261,269);
                double sung=Max(24,25,29,30,249,250);
                var genres=new (string id,double value)[]{
                    ("rap",Max(31)),("hiphop",Max(212,213)),("rock",Max(214,215,216,217,218,219,220)),
                    ("melancholy",Max(272,273,266)),("lofi",Max(241,248)),("swing",Max(225,230,246)),
                    ("latin",Max(243,244,245,252)),("electro",Max(231,234,235,236,237,239,240,242)),
                    ("idol",Max(211)),("folk",Max(226,228,259)),("breaks",Max(238))
                };
                var top=genres.MaxBy(k=>k.value);
                Publish(new Score(++serial,music,speech,sung,Max(31),Max(267),Max(264),top.id,top.value,Max(232,233),Max(272,273)));
            }
        }catch(Exception e){
            unavailable=true;
            if(synchronous)throw;
            Debug.WriteLine(e.GetType().Name);
        }finally{
            Array.Clear(mono);Volatile.Write(ref working,0);
        }
    }
    private void Publish(Score score)
    {
        Interlocked.Exchange(ref timestamp,Environment.TickCount64);
        Volatile.Write(ref latest,score);
    }
    public void Dispose()
    {
        closed=true;
        lock(sync){network?.Dispose();network=null;Array.Clear(circular);}
    }
    // Calibration uses mono PCM supplied on standard input, never a live device.
    internal static void Calibration(int rate)
    {
        using var judge=new SoundJudge(true);
        using var fft=new Spectrum(true);
        using var input=new BinaryReader(Console.OpenStandardInput());
        int prev=0,count=0;
        while(true){
            short n;
            try{n=input.ReadInt16();}catch(EndOfStreamException){break;}
            judge.Feed(n/32768f,rate);fft.Put(n/32768f,rate);count++;
            var score=judge.Current;
            if(score!=null&&score.serial!=prev){
                prev=score.serial;
                Console.WriteLine(JsonSerializer.Serialize(new{ms=(long)count*1000/rate,score,bands=fft.Read()}));
            }
        }
    }
}

// Read only peak meters for playback sessions. Return coarse booleans.
// Browser calls share their session with video, so those go through SoundJudge.
internal static class PlaybackSources
{
    private static long next;
    private static object? result;
    private static readonly HashSet<string> chat=new(StringComparer.OrdinalIgnoreCase){
      "Discord","DiscordPTB","DiscordCanary","Vesktop","Telegram","TelegramDesktop","Skype","Teams","ms-teams",
      "Zoom","ZoomItAudio","CptHost","Slack","WhatsApp","WhatsApp.Root","Viber","TeamSpeak","ts3client_win64",
      "Mumble","Signal","FaceTime","Webex","atmgr","WeChat","VKCalls","vk-calls","imo","Guilded","Ventrilo"
    };
    private static readonly HashSet<string> players=new(StringComparer.OrdinalIgnoreCase){
      "Spotify","SpotifyAB.SpotifyMusic","Music.UI","Microsoft.Media.Player","wmplayer","vlc","MusicBee",
      "foobar2000","AIMP","AIMP3","AIMP4","AIMP5","winamp","Deezer","AppleMusic","Яндекс Музыка","Yandex Music",
      "YandexMusic","Yandex.Music","iTunes","TIDAL","Qobuz","Audacious","Dopamine","Strawberry","WACUP"
    };
    internal static void Clear(){next=0;result=null;}
    internal static object? Read(MMDevice? device,int own)
    {
        if(device==null)return null;
        long now=Environment.TickCount64;
        if(now<next)return result;
        next=now+319;
        bool call=false,player=false,other=false,system=false;
        try{
            var manager=device.AudioSessionManager;
            manager.RefreshSessions();
            var list=manager.Sessions;
            for(int i=0;i<list.Count&&i<96;i++){
                try{
                    using var item=list[i];
                    if(item.AudioMeterInformation.MasterPeakValue<.00052)continue;
                    var pid=(int)item.GetProcessID;
                    if(pid==0||item.IsSystemSoundsSession||pid==own){system=true;continue;}
                    using var process=Process.GetProcessById(pid);
                    var name=process.ProcessName;
                    if(chat.Contains(name))call=true;
                    else if(players.Contains(name))player=true;
                    else if(name.Equals("Vesper",StringComparison.OrdinalIgnoreCase))system=true;
                    else other=true;
                }catch{}
            }
            return result=new{call,player,other,system};
        }catch{return result=null;}
    }
}

