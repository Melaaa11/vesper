"""Hand-authored stage properties — all dimensions in centimetres."""
from sculpt import *
from couture import black,plum,gold,snow,pale,charcoal,damson,burgundy,red,ruby,darkgold

indigo=hexcolor(0x1b112b)
wine=hexcolor(0x631637)
sun=hexcolor(0xffda86)
paper=hexcolor(0xffe6bf)
sky=hexcolor(0x655879)
night=hexcolor(0x2a1c3e)
pearl=hexcolor(0xfff1ee)

def prop(name):
    joint(name,'Master',(0,0,0),(0,10,0))

def tablet(mesh,center,size,color,rounding=.21,n=5,spin=0):
    # Small bevels on all edges catch the light when the prop turns.
    x,y,z=center
    w,h,d=[r/2 for r in size]
    radius=min(rounding,w*.54,h*.54,d*.54)
    rot=Matrix.Rotation(spin,3,'Y')
    def edge(u,v):
        row=round(5*v)
        cut,level=[(.999,-h),(radius,-h),(0,-h+radius),(0,h-radius),(radius,h),(.999,h)][row]
        corner=int(u*4)
        a=(corner+(u*4-corner))*pi/2
        k=(1 if corner in (0,1) else -1)
        j=(1 if corner in (0,3) else -1)
        rr=max(.0001,rounding-cut)
        q=Vector((k*(w-rounding)+rr*sin(a),level,j*(d-rounding)+rr*cos(a)))
        if row in (0,5):q.x*=.001;q.z*=.001
        return Vector((x,y,z))+rot@q,color
    mesh.surface(n*4,5,edge)

def crescent(mesh,center,r,thickness,color,phase=0):
    x,y,z=center
    def surf(u,v):
        a=u*pi*1.41-.205*pi
        b=pi*.17+u*pi*.66
        start=Vector((r*cos(a),r*sin(a),0))
        end=Vector((r*.81+cos(b+pi)*1.21*r,sin(b+pi)*1.21*r,0))
        # The second arc shares the outer tips.
        t=sin(pi*u)**.82
        inner=Vector((r*cos(a)+r*.69*t,r*sin(a)*(.99-.29*t),0))
        q=start.lerp(inner,v)
        q.z=thickness*sin(pi*v)*t
        return Vector((x,y,z))+Matrix.Rotation(phase,3,'Z')@q,color
    mesh.surface(36,5,surf,False)

def star(mesh,point,size,tint):
    x,y,z=point
    def field(u,v):
        d=u*tau
        radius=size*(.35 if round(u*8)%2 else 1)
        return (x+v*sin(d)*radius*.76,y+v*cos(d)*radius,z+(1-v)*size*.38),tint
    mesh.surface(8,3,field,True)

def folio():
    prop('Folio')
    joint('Leaf','Folio',(0,0,-1.47),(0,9,-1.47))
    cover=region('FlorentineLeather','Book','Folio','satin')
    gild=region('Filigree','Book','Folio','metal')
    pages=region('Vellum','Book','Folio','fabric')
    marks=region('Marginalia','Book','Folio','ink')
    jewel=region('FolioCabochon','Book','Folio','ruby')
    def leaf(u,v,s,offset=0):
        t=u
        x=16.48*u+.12
        q=.76*sin(pi*t)-4.21*t
        return Vector((x*s,20.72*(v-.5),q+offset))
    for sign in (-1,1):
        def at(u,v,d=0):return leaf(u,v,sign,d)
        cover.surface(26,3,lambda u,v:(at(u,v,.85),wine.lerp(damson,.38+.43*sin(u*3.1))),False,sign<0)
        cover.surface(26,3,lambda u,v:(at(u,v,.36),plum),False,sign>0)
        for k in (0,1):
            cover.surface(25,2,lambda u,v:(at(u,k,.35+.51*v),wine),False)
            cover.surface(20,2,lambda u,v:(at(k,u,.35+.51*v),wine),False)
            pages.surface(20,5,lambda u,v:(at(u*.962,.027+.946*k,-1.35+1.69*v),paper.lerp(darkgold,.6+.23*cos(tau*v*2))),False)
        pages.surface(18,9,lambda u,v:(at(.962,.027+u*.946,-1.35+v*1.69),paper.lerp(darkgold,.45+.25*cos(tau*v*4))),False)
        def sheet(u,v):
            pos=at(.96*u,.027+.946*v,-1.36)
            return pos,paper.lerp(darkgold,.29*exp(-9*u))
        pages.surface(24,8,sheet,False,sign>0)
        for i in range(13):
            y=.126+.062*i
            length=.69-.21*(.5+.5*cos(i*2.7))
            for j in range(3):
                a=.12+j*length/3
                marks.sweep([at(a,y,-1.39),at(a+length/3-.029,y,-1.395)],damson,.031,steps=4,n=4)
        for d in (.052,.092):
            for k in (d,1-d):
                gild.sweep([at(k,d,.89),at(k,1-d,.89)],gold,.109 if d<.08 else .061,steps=6,n=6)
                gild.sweep([at(mix(d,1-d,i/16),k,.89) for i in range(17)],gold,.11,steps=20,n=5)
        for k in (.108,.892):
            for j in (.108,.892):
                star(gild,at(k,j,1),1.72,sun)
        # Ornament on the outward-facing boards.
        for r in (1,1.17):
            path=[at(.51+r*.238*sin(tau*i/32),.5+r*.228*cos(tau*i/32),.98) for i in range(33)]
            gild.sweep(path,gold,.128 if r==1 else .068,steps=42,n=6)
        for a in range(8):
            star(gild,at(.51+.31*sin(a*pi/4),.5+.309*cos(a*pi/4),1.12),.84,sun)
        center=at(.51,.5,1.31)
        crescent(gild,center,2.95,.28,sun,-.57)
        jewel.ellipsoid(center+Vector((.29,.21,.23)),(1.11,1.86,.64),ruby,n=7,m=3)
    cover.sweep([(0,-10.52,.42),(0,10.52,.42)],damson,.91,.74,steps=6,n=14)
    for y in (-10,-8,-6.8,6.8,8,10):
        gild.sweep([(0,y,.45),(0,y+.34,.45)],gold,1.01,.86,steps=2,n=14)
    loose=region('TurningLeaf','Book','Leaf','fabric')
    loose.surface(24,10,lambda u,v:(leaf(.95*u,.035+.93*v,1,-1.49),paper.lerp(gold,.17*sin(5*u))),False)
    cover.sweep([(-1.1,-8.33,-.81),(-1.7,-10.75,-.38),(-1.22,-14.5,.75)],ruby,.82,.16,steps=8,n=7)

def familiar():
    prop('Noctis')
    fluff=region('NoctisVelvet','Familiar','Noctis','satin')
    eyes=region('NoctisEyes','Familiar','Noctis','ink')
    gilt=region('NoctisGold','Familiar','Noctis','metal')
    fluff.ellipsoid((0,-.61,0),(3.36,3.83,2.92),night,n=28,m=16)
    fluff.ellipsoid((0,1.62,1.03),(4.34,3.44,3.17),indigo,n=31,m=18)
    fluff.ellipsoid((0,-1.7,2.22),(1.72,2.29,.82),plum,n=16,m=11)
    for s,side in [(1,'L'),(-1,'R')]:
        fluff.sweep([(s*2.38,3.05,.81),(s*3.31,5.21,1),(s*4.11,7.94,.07)],indigo,lambda t:1.75*(1-t*t)+.014,.82,steps=12,n=10)
        fluff.sweep([(s*2.62,3.61,1.51),(s*3.38,5.31,1.78),(s*4.11,7.91,.56)],burgundy,lambda t:.88*(1-t)+.014,.21,steps=12,n=8)
        eyes.ellipsoid((s*1.79,1.86,3.92),(1.06,1.21,.36),ruby,(0,s*.27,-s*.22),n=14,m=8)
        eyes.ellipsoid((s*1.78,1.72,4.21),(.49,.81,.21),black,n=12,m=6)
        eyes.ellipsoid((s*1.7-.24,2.37,4.39),(.32,.33,.15),pearl,n=10,m=6)
        eyes.sweep([(s*.76,.29,3.97),(s*.69,-.61,3.77)],pearl,lambda t:.31*(1-t)+.021,steps=4,n=6)
        fluff.ellipsoid((s*1.77,-4.13,.14),(.8,.71,1.21),night)
        wing=joint('Flutter.'+side,'Noctis',(s*2.73,.14,.12),(s*12.69,1.21,0))
        membrane=region('NoctisWings.'+side,'Familiar',wing,'satin')
        piping=region('NoctisBones.'+side,'Familiar',wing,'fabric')
        border=[(3,-1),(3,.54),(5.11,2.67),(7.53,4.44),(10.9,5.04),(14.16,4.11),(12.47,3.46),
            (11.41,2.29),(11.04,.24),(9.61,.62),(8.44,.32),(7.51,-.42),(6.73,-2.61),
            (5.49,-1.86),(4.61,-2.14),(3.71,-3.69)]
        pts=[Vector((s*x,y,.3-.042*x)) for x,y in border]
        origin=Vector((s*6.37,1.41,-.49))
        membrane.surface(len(pts),8,lambda u,v:(origin.lerp(pts[round(u*len(pts))%len(pts)],v),burgundy.lerp(night,.28+.69*v*v)),True,s<0)
        piping.sweep(pts+[pts[0]],indigo,.31,steps=52,n=6)
        for i in (5,8,12,15):
            piping.sweep([pts[1],origin+Vector((0,0,.29)),pts[i]],indigo,lambda t:.27-.14*t,steps=13,n=7)
    fluff.ellipsoid((0,-1.29,1.34),(3.27,.53,2.06),red)
    star(gilt,(0,-1.76,3.61),1.19,gold)
    crescent(gilt,(.22,4.44,3.01),.98,.11,sun,-1.1)

def keys():
    prop('Console')
    frame=region('Typewriter','Keys','Console','satin')
    gilt=region('KeyEdges','Keys','Console','metal')
    tablet(frame,(0,0,0),(43,2.41,15.92),wine,1.2)
    tablet(gilt,(0,1.14,0),(42.61,.31,15.62),gold,1.1)
    tablet(frame,(0,1.32,0),(41.97,.27,14.93),indigo,1)
    for s,side in [(1,'L'),(-1,'R')]:
        joint('Tap.'+side,'Console',(s*8.46,1.74,0),(s*8.46,2.72,0))
        star(gilt,(s*16.76,-.07,8.05),1.03,gold)
    for j in range(4):
        for i in range(12):
            if j==0 and 4<=i<=7:continue
            x=(i-5.5)*3.27+.54*(j%2)-.27
            z=(j-1.5)*3.42
            frame.bind=gilt.bind='Tap.'+('L' if i>5 else 'R') if j==2 and i in (3,8) else 'Console'
            color=burgundy if i in (0,11) or j==0 else sky if (i+j)%3==0 else charcoal
            tablet(frame,(x,2.03,z),(2.93,1.14,3.03),color,.36,n=2)
            tablet(gilt,(x,2.63,z),(.64+.36*sin(i*7+j),.098,.55),sun,.09,n=2)
    frame.bind='Console'
    tablet(frame,(0,2.03,-5.18),(12.53,1.14,3.03),pale,.45,n=3)

def perch():
    prop('Throne')
    velvet=region('MoonSeat','Seat','Throne','satin')
    gilt=region('ArmillaryRing','Seat','Throne','metal')
    stone=region('MoonDrops','Seat','Throne','ruby')
    velvet.ellipsoid((0,0,0),(32,4.62,22.58),wine,n=52,m=15)
    for width,y in ((32,0),(29.41,-1.74)):
        gilt.sweep([(width*sin(tau*i/60),y,width*.718*cos(tau*i/60)) for i in range(61)],gold,.57,steps=72,n=8)
    for s in (-1,1):
        # The gilt horns rise at either side, outside the dress.
        path=[(s*5,-3.11,-7),(s*22.3,-1.63,-7),(s*33,3,-7),(s*42.51,13.43,-7),(s*47.23,31,-7),(s*43.91,46.6,-7)]
        velvet.sweep(path,damson,lambda t:4.91*(1-t)**.81+.071,lambda t:6.14*(1-t)**.71+.078,steps=46,n=16)
        gilt.sweep([(x,y,z+6.14*(1-i/5)**.71) for i,(x,y,z) in enumerate(path)],gold,lambda t:.88*(1-t)+.17,steps=48,n=9)
        star(gilt,(s*43.91,46.61,-7),2.21,sun)
        for i in range(3):
            x=s*(23.5+5.51*i)
            y=-15.43-9.17*(i%2)+3.16*i
            gilt.sweep([(x,4,-3.22),(x,y,-3.22)],gold,.148,steps=4,n=6)
            for k in range(4):
                gilt.ellipsoid((x,y+1.34*k,-3.22),(.44,.44,.44),gold,n=8,m=5)
            star(gilt,(x,y-2.28,-3.22),3.12,sun)
            stone.ellipsoid((x,y-2.28,-2.07),(.84,1.72,.57),red,n=6,m=2)
    crescent(gilt,(0,-7.21,12.41),5.16,.41,gold,-.64)

def locket():
    prop('Locket')
    gilt=region('ValentineGold','Gift','Locket','metal')
    garnet=region('ValentineRuby','Gift','Locket','ruby')
    def edge(a):
        return Vector((5.54*sin(a)**3, .348*(13*cos(a)-5*cos(2*a)-2*cos(3*a)-cos(4*a))+.47,0))
    def facets(u,v):
        t=tau*u
        p=edge(t)
        p*=v
        p.z=2.44*sqrt(max(0,1-v*v))+.22*cos(t*8)*v*(1-v)
        return p,red.lerp(hexcolor(0xff84ac),.24+.43*sin(t)**2+.23*sin(7*t))
    garnet.surface(72,10,facets)
    garnet.surface(72,9,lambda u,v:(facets(u,v)[0]-Vector((0,0,facets(u,v)[0].z*2)),wine),True,True)
    rim=[edge(tau*i/64) for i in range(65)]
    gilt.sweep(rim,gold,.324,steps=96,n=7)
    for k in range(14):
        p=edge((k+.5)*tau/14)
        gilt.ellipsoid(p+Vector((0,0,.26)),(.19,.19,.19),pearl,n=7,m=4)
    for side in (-1,1):
        for i in range(3):
            start=Vector((side*4.68,.78-i*.54,0))
            end=Vector((side*(9.11-1.42*i),3.64-2.27*i,-.98))
            gilt.sweep([start,(start+end)*.5+Vector((0,.62,.47)),end],sun,
                lambda t:.11+.53*sin(pi*t),lambda t:.11+.31*sin(pi*t),steps=14,n=6)
    star(gilt,(-2.14,1.53,2.38),1.35,pearl)
    star(gilt,(-.84,2.1,2.54),.56,sun)

def create():
    locket()
    folio()
    familiar()
    keys()
    perch()

