"""Dynamic court streamers and inset cuff embroidery."""
from sculpt import *
from couture import black,plum,gold,snow,pale,charcoal,damson,burgundy,red,ruby,darkgold

def create():
    for s,side in [(1,'L'),(-1,'R')]:
        line=[Vector((s*x,y,z)) for x,y,z in [(1.37,125.91,9.43),(4.97,117.43,13.07),
            (11.89,110.07,12.41),(19.83,104.39,15.77),(27.22,100.16,18.42),
            (33.79,96.73,18.73),(40.21,97.86,15.62)]]
        guide=[]
        for i in range(len(line)-1):
            guide.append(joint('Sash.'+side+'.'+str(i),guide[-1] if guide else 'Chest',line[i],line[i+1]))
        strip=region('SatinSash.'+side,'Court',guide[0],'satin')
        piping=region('SashFilament.'+side,'Court',guide[0],'metal')
        def cord(u,v):
            f=v*(len(line)-1)
            k=min(int(f),len(guide)-1)
            t=clamp(f-k)
            w=smooth(t)
            strip.bind=piping.bind=guide[k] if k>=len(guide)-1 else {guide[k]:1-w,guide[k+1]:w}
            p=interpolate(line,v)
            d=(interpolate(line,v+.0001)-interpolate(line,v-.0001)).normalized()
            a=(.49+.86*sin(v*tau)+1.27*v)*s
            axis=Matrix.Rotation(a,3,d)@Vector((0,0,1)).cross(d).normalized()
            p+=axis*(u-.5)*(1.02+.32*cos(v*5.31)+.17*v)
            p.z+=.12*sin(u*3.141)
            return p,damson.lerp(ruby,.49+.41*sin(4*u))
        strip.surface(9,72,cord,False)
        for u in (0,1):
            def selvedge(a,b):
                p=cord(u+(1-2*u)*a*.071,b)[0];p.z+=.038
                return p,gold
            piping.surface(2,72,selvedge,False)
        piping.bind=guide[-1]
        x,y,z=line[-1]
        piping.ellipsoid(line[-1],(.28,.29,.26),gold,n=12,m=7)
        piping.ellipsoid((x+s*.74,y-.21,z),(.91,.42,.23),gold,n=6,m=2)
        # Three small arches along each cuff, with hanging seed pearls.
        cuff='Cuff.'+side
        thread=region('Guipure.'+side,'Dress',cuff,'metal')
        ivory=region('Collarette.'+side,'Dress',cuff,'fabric')
        def cuffEdge(u,d=0):
            a=u*tau
            y=77.51-3.43*s*sin(a)+1.72*cos(a)
            step=clamp((98.91-y)/20.11,0,1.26)
            x=s*(21.57+6.2*step);z=2.37+8.93*step
            radius=9.41+.58*cos(9*a)+d
            return Vector((x+radius*sin(a),y,z+radius*cos(a)))
        for k in range(18):
            def festoon(t):
                p=cuffEdge((k+t)/18,.14)
                p.y-=.91*sin(t*pi)
                return p
            thread.sweep([festoon(i/12) for i in range(13)],darkgold,.067,n=6,steps=17)
            ivory.ellipsoid(festoon(.5),(.171,.238,.169),snow,n=10,m=6)
        for i in range(2):
            def border(u,v):
                p=cuffEdge(u,-.19+.44*sin(23*tau*u))
                p.y-=.56+.74*i+.36*sin(u*23*tau)+.19*v
                return p,plum if i else pale
            ivory.surface(170,3,border)

