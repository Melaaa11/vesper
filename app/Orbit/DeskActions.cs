using System.Runtime.InteropServices;
using System.Diagnostics;
using NAudio.CoreAudioApi;

internal static class DeskActions
{
    [StructLayout(LayoutKind.Sequential)] private struct Moment {public uint cbSize;public uint dwTime;}
    [DllImport("user32.dll")]private static extern bool GetLastInputInfo(ref Moment m);
    [DllImport("user32.dll")]private static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")]private static extern uint GetWindowThreadProcessId(IntPtr h,out uint id);
    [DllImport("user32.dll")]private static extern bool SetForegroundWindow(IntPtr hwnd);
    [DllImport("user32.dll")]private static extern bool IsIconic(IntPtr hwnd);
    [DllImport("user32.dll")]private static extern bool ShowWindowAsync(IntPtr hwnd,int cmd);
    [DllImport("user32.dll")]private static extern void keybd_event(byte key,byte scan,uint flag,UIntPtr info);
    [DllImport("user32.dll")]private static extern short GetAsyncKeyState(int key);
    private static readonly Dictionary<string,byte[]> Shortcuts=new(){
        ["save"]=new byte[]{17,83},["find"]=new byte[]{17,70},["all"]=new byte[]{17,65},
        ["copy"]=new byte[]{17,67},["newtab"]=new byte[]{17,84},["zoomIn"]=new byte[]{17,187},
        ["zoomOut"]=new byte[]{17,189},["lineTop"]=new byte[]{36},["lineEnd"]=new byte[]{35},
        ["nextTab"]=new byte[]{17,9},["previousTab"]=new byte[]{17,16,9},["restoreTab"]=new byte[]{17,16,84}
    };
    public static object Activity(int own)
    {
        // One timestamp for any input, no event stream or key values.
        var last=new Moment{cbSize=8};GetLastInputInfo(ref last);
        GetWindowThreadProcessId(GetForegroundWindow(),out uint pid);
        return new {age=unchecked((uint)Environment.TickCount-last.dwTime),self=pid==own};
    }
    private static string Clean(string name)=>name.EndsWith(".exe",StringComparison.OrdinalIgnoreCase)?name[..^4]:name;
    public static bool Window(string request,string name)
    {
        name=Clean(name);
        if(string.IsNullOrWhiteSpace(name)||name.Length>90||name.IndexOfAny(Path.GetInvalidFileNameChars())>=0)return false;
        GetWindowThreadProcessId(GetForegroundWindow(),out uint pid);
        var all=Process.GetProcessesByName(name);
        try{
            foreach(var p in all){
                if(request=="running")return true;
                if(p.Id==pid)return true;
                if(request!="activate")continue;
                IntPtr h=p.MainWindowHandle;
                if(h==IntPtr.Zero)continue;
                if(IsIconic(h))ShowWindowAsync(h,9);
                if(SetForegroundWindow(h))return true;
            }
        }finally{foreach(var p in all)p.Dispose();}
        return false;
    }
    public static bool Chord(string chord,string process)
    {
        if(!Shortcuts.TryGetValue(chord,out byte[]? keys))return false;
        if(!Window("active",process))return false;
        foreach(int modifier in new[]{16,17,18,91,92})if(GetAsyncKeyState(modifier)<0)return false;
        foreach(byte key in keys)keybd_event(key,0,0,UIntPtr.Zero);
        foreach(byte key in keys.Reverse())keybd_event(key,0,2,UIntPtr.Zero);
        return true;
    }
    public static int Volume(int level)
    {
        using var e=new MMDeviceEnumerator();
        using var d=e.GetDefaultAudioEndpoint(DataFlow.Render, Role.Multimedia);
        d.AudioEndpointVolume.MasterVolumeLevelScalar=Math.Clamp(level,0,100)/100f;
        return level;
    }
    public static object? Handle(string command,int own)
    {
        try{
            var fields=command.Split(' ',3);
            return fields[0] switch{
                "activity"=>Activity(own),
                "volume" when fields.Length==2&&int.TryParse(fields[1],out int v)=>Volume(v),
                "active" or "running" or "activate"=>Window(fields[0],command[(fields[0].Length+1)..]),
                "chord" when fields.Length==3=>Chord(fields[1],fields[2]),
                _=>null
            };
        }catch{return null;}
    }
}
