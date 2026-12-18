using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using NAudio.CoreAudioApi;

internal static partial class Program
{
    [StructLayout(LayoutKind.Sequential)]
    private struct Rect { public int Left, Top, Right, Bottom; }
    private delegate bool Visit(IntPtr hwnd,IntPtr data);
    [DllImport("user32.dll")] private static extern bool EnumWindows(Visit cb,IntPtr data);
    [DllImport("user32.dll")] private static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll")] private static extern bool IsIconic(IntPtr hwnd);
    [DllImport("user32.dll")] private static extern bool IsZoomed(IntPtr hwnd);
    [DllImport("user32.dll")] private static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll",EntryPoint="GetWindowLongW")] private static extern int Style(IntPtr hwnd,int field);
    [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr hwnd,out uint pid);
    [DllImport("user32.dll")] private static extern bool SetProcessDpiAwarenessContext(IntPtr value);
    [DllImport("user32.dll")] private static extern bool GetWindowRect(IntPtr hwnd,out Rect rect);
    [DllImport("dwmapi.dll")] private static extern int DwmGetWindowAttribute(IntPtr hwnd,int key,out int result,int size);
    [DllImport("dwmapi.dll")] private static extern int DwmGetWindowAttribute(IntPtr hwnd,int key,out Rect result,int size);
    [DllImport("user32.dll")] private static extern IntPtr GetWindow(IntPtr hwnd,uint command);
    [DllImport("user32.dll")] private static extern bool SetWindowPos(IntPtr hwnd,IntPtr after,int x,int y,int width,int height,uint flags);
    private static IntPtr lastForeground;
    private static bool IsOwn(IntPtr hwnd)
    {
        if(hwnd==IntPtr.Zero || own<=0)return false;
        GetWindowThreadProcessId(hwnd,out uint pid);
        return (int)pid==own;
    }
    private static bool Above(IntPtr first,IntPtr second)
    {
        IntPtr current=second;
        for(int i=0;i<512;i++){
            current=GetWindow(current,3); // GW_HWNDPREV
            if(current==IntPtr.Zero)break;
            if(current==first)return true;
        }
        return false;
    }
    private static object? Pin(IntPtr hwnd)
    {
        if(!IsOwn(hwnd)||!IsWindowVisible(hwnd)||IsIconic(hwnd))return null;
        var front=GetForegroundWindow();
        bool changed=front!=lastForeground;
        lastForeground=front;
        bool lost=(Style(hwnd,-20)&8)==0;
        bool blocked=changed&&!IsOwn(front)&&(Style(front,-20)&8)!=0&&Above(front,hwnd);
        // HWND_TOPMOST, no movement, resize, activation or reordering of the owner.
        if(lost||blocked)SetWindowPos(hwnd,new IntPtr(-1),0,0,0,0,0x213);
        return new {pinned=(Style(hwnd,-20)&8)!=0,repaired=lost||blocked};
    }
    private static MMDeviceEnumerator? outputs;
    private static MMDevice? device;
    private static AudioMeterInformation? meter;
    private static long acquired;
    private static string? playbackId;
    private static int own;
    private static Spectrum? spectrum;
    private static long retry;
    private static object? Bands()
    {
        try{
            if(spectrum?.Lost==true){spectrum.Dispose();spectrum=null;}
            if(spectrum==null&&Environment.TickCount64>=retry)spectrum=new Spectrum();
            return spectrum?.Read();
        }catch{retry=Environment.TickCount64+8000;return null;}
    }
    private static void Release()
    {
        meter=null;
        device?.Dispose();device=null;
        outputs?.Dispose();outputs=null;
    }
    private static float Peak()
    {
        try
        {
            if(meter==null || Environment.TickCount64-acquired>2250)
            {
                Release();
                outputs=new MMDeviceEnumerator();
                device=outputs.GetDefaultAudioEndpoint(DataFlow.Render, Role.Multimedia);
                if(playbackId!=device.ID){
                    playbackId=device.ID;
                    spectrum?.Dispose();spectrum=null;PlaybackSources.Clear();retry=0;
                }
                meter=device.AudioMeterInformation;
                acquired=Environment.TickCount64;
            }
            return Math.Clamp(meter.MasterPeakValue,0,1);
        }
        catch { Release();return -1; }
    }
    public static void Main(string[] args)
    {
        Console.InputEncoding=new UTF8Encoding(false);
        Console.OutputEncoding=new UTF8Encoding(false);
        if(args.Length==2&&args[0]=="--calibrate"&&int.TryParse(args[1],out var hz)&&hz>=8000&&hz<=192000){
            SoundJudge.Calibration(hz);return;
        }
        int.TryParse(args.FirstOrDefault(),out own);
        SetProcessDpiAwarenessContext(new IntPtr(-4));
        string? command;
        try
        {
            while((command=Console.ReadLine())!=null)
            {
                object? value=null;
                switch(command)
                {
                    case "bounds":
                        candidates.Clear();
                        var windows=new List<object>();
                        EnumWindows((h,_)=>{ if(Edge(h,true) is {} e)windows.Add(e);return windows.Count<64;},IntPtr.Zero);
                        value=windows;
                        break;
                    case "restore":
                        value=Restore();break;
                    case "spectrum":
                        value=new{peak=Peak(),bands=Bands(),sources=PlaybackSources.Read(device,own)};
                        break;
                    case "test-signal":
                        value=Spectrum.Test();
                        break;
                    case "media":
                        value=Playback.Info();
                        break;
                    case "basic":
                        spectrum?.Dispose();spectrum=null;value=true;
                        break;
                    case "levels":
                        value=new{peak=Peak(),sources=PlaybackSources.Read(device,own)};
                        break;
                    case "peak":
                        value=Peak();
                        break;
                    case "mute":
                        spectrum?.Dispose();spectrum=null;Playback.Clear();PlaybackSources.Clear();
                        Release();value=true;
                        break;
                    case "check":
                        value="orbit-1";
                        break;
                    default:
                        value=DeskActions.Handle(command,own);
                        if(command.StartsWith("pin ")&&long.TryParse(command.AsSpan(4),out long target))value=Pin(new IntPtr(target));
                        if(command.StartsWith("above ")){
                            var parts=command.Split(' ');
                            if(parts.Length==3&&long.TryParse(parts[1],out long a)&&long.TryParse(parts[2],out long b)
                                &&IsOwn(new IntPtr(a))&&IsOwn(new IntPtr(b)))value=Above(new IntPtr(a),new IntPtr(b));
                        }
                        if(command.StartsWith("fit "))value=Fit(command);
                        if(command.StartsWith("follow ")&&long.TryParse(command.AsSpan(7),out long id))value=Edge(new IntPtr(id));
                        break;
                }
                Console.WriteLine(JsonSerializer.Serialize(value));
            }
        }
        finally { Restore();spectrum?.Dispose();Release(); }
    }
}

