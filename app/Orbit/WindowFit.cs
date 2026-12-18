using System.Runtime.InteropServices;
using System.Text;

// A single reversible layout change. Keep Win32 window rectangles (which include
// invisible resize borders) separate from the DWM bounds used for the seat.
internal static partial class Program
{
    [StructLayout(LayoutKind.Sequential)] private struct Pt { public int X,Y; }
    [StructLayout(LayoutKind.Sequential)] private struct Placement {
        public int Size,Flags,Show;
        public Pt Min,Max;
        public Rect Normal;
    }
    [StructLayout(LayoutKind.Sequential)] private struct MonitorData {
        public int Size;public Rect Monitor,Work;public int Flags;
    }
    [DllImport("user32.dll")] private static extern bool GetWindowPlacement(IntPtr h,ref Placement pos);
    [DllImport("user32.dll")] private static extern bool SetWindowPlacement(IntPtr h,ref Placement pos);
    [DllImport("user32.dll")] private static extern bool IsHungAppWindow(IntPtr h);
    [DllImport("user32.dll")] private static extern bool IsWindowEnabled(IntPtr h);
    [DllImport("user32.dll")] private static extern IntPtr MonitorFromWindow(IntPtr h,uint flags);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] private static extern bool GetMonitorInfoW(IntPtr m,ref MonitorData data);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] private static extern int GetClassNameW(IntPtr h,StringBuilder name,int len);
    private sealed record Seen(uint Process,uint Thread,Rect Frame,long Time);
    private sealed record Fitted(IntPtr Window,uint Process,uint Thread,Rect Before,Rect After,Placement Prior,Placement Applied);
    private static readonly Dictionary<IntPtr,Seen> candidates=new();
    private static Fitted? current;
    private static bool Nearly(Rect a,Rect b,int gap=1)
        =>Math.Abs(a.Left-b.Left)<=gap&&Math.Abs(a.Top-b.Top)<=gap
          &&Math.Abs(a.Right-b.Right)<=gap&&Math.Abs(a.Bottom-b.Bottom)<=gap;
    private static bool Frame(IntPtr h,out Rect r)
        =>DwmGetWindowAttribute(h,9,out r,16)==0||GetWindowRect(h,out r);
    private static Placement Position(IntPtr h)
    {
        var p=new Placement {Size=Marshal.SizeOf<Placement>()};
        if(!GetWindowPlacement(h,ref p))return default;
        return p;
    }
    private static bool Ordinary(IntPtr h,Rect frame,out Rect work)
    {
        work=default;
        if(IsOwn(h)||IsIconic(h)||IsZoomed(h)||!IsWindowVisible(h)||IsHungAppWindow(h)
          ||!IsWindowEnabled(h)||GetWindow(h,4)!=IntPtr.Zero)return false;
        int style=Style(h,-16),extra=Style(h,-20);
        if((style&0x00C40000)!=0x00C40000||(style&unchecked((int)0xc0000000))!=0
           ||(extra&0x08000089)!=0)return false; // modal, topmost, tool, no-activate
        var type=new StringBuilder(160);
        if(GetClassNameW(h,type,160)==0||type.ToString() is "#32770" or "ApplicationFrameWindow" or
           "Shell_TrayWnd" or "Progman" or "WorkerW" or "Windows.UI.Core.CoreWindow" or "TaskManagerWindow")return false;
        var info=new MonitorData {Size=Marshal.SizeOf<MonitorData>()};
        if(!GetMonitorInfoW(MonitorFromWindow(h,0),ref info))return false;
        work=info.Work;
        return frame.Left>=work.Left-16&&frame.Right<=work.Right+16&&frame.Top>=work.Top-16&&frame.Bottom<=work.Bottom+16
           &&frame.Right-frame.Left>=306&&frame.Bottom-frame.Top>=222&&!Nearly(frame,info.Monitor,2);
    }
    private static object? Edge(IntPtr hwnd,bool collect=false)
    {
        if(hwnd==IntPtr.Zero||!IsWindowVisible(hwnd)||IsIconic(hwnd))return null;
        uint thread=GetWindowThreadProcessId(hwnd,out uint pid);
        if(pid==own||pid==Environment.ProcessId||thread==0)return null;
        if((Style(hwnd,-20)&0x00000080)!=0 || (Style(hwnd,-16)&0x00C00000)==0)return null;
        if(DwmGetWindowAttribute(hwnd,14,out int cloaked,sizeof(int))==0&&cloaked!=0)return null;
        if(!Frame(hwnd,out var rect))return null;
        if(rect.Right-rect.Left<200||rect.Bottom-rect.Top<100)return null;
        bool cover=IsZoomed(hwnd);
        if(cover&&!collect)return null;
        bool adjustable=collect&&!cover&&Ordinary(hwnd,rect,out _);
        if(adjustable)candidates[hwnd]=new Seen(pid,thread,rect,Environment.TickCount64);
        return new {id=hwnd.ToInt64().ToString(),x=rect.Left,y=rect.Top,right=rect.Right,bottom=rect.Bottom,
           active=hwnd==GetForegroundWindow(),adjustable,cover};
    }
    private const uint Quiet=0x0214; // NOZORDER | NOACTIVATE | NOOWNERZORDER
    private static bool Place(IntPtr h,Rect rect)
        =>SetWindowPos(h,IntPtr.Zero,rect.Left,rect.Top,rect.Right-rect.Left,rect.Bottom-rect.Top,Quiet);
    private static object? Fit(string request)
    {
        string[] fields=request.Split(' ');
        if(current!=null||fields.Length!=4||!long.TryParse(fields[1],out var id)||!int.TryParse(fields[2],out int top)
           ||!int.TryParse(fields[3],out int bottom))return null;
        var h=new IntPtr(id);
        if(!candidates.Remove(h,out var item)||Environment.TickCount64-item.Time>2500||
           GetWindowThreadProcessId(h,out uint pid)!=item.Thread||pid!=item.Process||!Frame(h,out Rect r)
           ||!Nearly(item.Frame,r)||!Ordinary(h,r,out Rect area)||!GetWindowRect(h,out var original))return null;
        int height=r.Bottom-r.Top;
        if(top<area.Top||bottom>area.Bottom||bottom<=top||bottom-top<Math.Max(216,(int)(height*.68))
           ||bottom-top>height+1||Math.Abs(top-r.Top)>.37*(area.Bottom-area.Top)||Math.Abs(bottom-r.Bottom)>.37*(area.Bottom-area.Top))return null;
        var prior=Position(h);
        if(prior.Size==0||prior.Show!=1)return null;
        Rect desired=original;
        desired.Top+=top-r.Top;desired.Bottom+=bottom-r.Bottom;
        if(!Place(h,desired))return null;
        if(!GetWindowRect(h,out var applied)){Place(h,original);return null;}
        var after=Position(h);
        if(after.Size==0||!Nearly(desired,applied,3)){
            Place(h,original);return null; // min size, aspect or snap constraint
        }
        current=new Fitted(h,pid,item.Thread,original,applied,prior,after);
        var edge=Edge(h);
        if(edge==null)Restore();
        return edge;
    }
    private static string Restore()
    {
        var fit=current;
        if(fit==null)return "none";
        current=null;
        var h=fit.Window;
        if(GetWindowThreadProcessId(h,out uint pid)!=fit.Thread||pid!=fit.Process)return "closed";
        if(IsHungAppWindow(h))return "busy";
        if(IsIconic(h)||IsZoomed(h)){
            // Change the future normal rectangle, never unminimize a window
            // that the user just minimized or change its maximized state.
            var now=Position(h);
            if(now.Size==0||!Nearly(now.Normal,fit.Applied.Normal,2))return "changed";
            now.Normal=fit.Prior.Normal;
            if(IsIconic(h))now.Show=7; // SW_SHOWMINNOACTIVE
            return SetWindowPlacement(h,ref now)?"restored":"failed";
        }
        if(!GetWindowRect(h,out var rect))return "closed";
        if(!Nearly(rect,fit.After,2))return "changed";
        if(!Place(h,fit.Before)||!GetWindowRect(h,out var check)||!Nearly(check,fit.Before,3))return "failed";
        return "restored";
    }
}
