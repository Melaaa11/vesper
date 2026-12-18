from sculpt import *
from couture import black,plum,gold,snow,pale,charcoal,damson,burgundy,red,ruby,darkgold,torso

def streamer(s,side):
    guide=[(14,154.6,3.8),(20.8,146.7,3.4),(28.2,135.2,.7),(36.6,128.1,-.5),
        (41.7,118.4,-3.3),(41.1,106.9,-4.1),(43.8,95.3,-4.7),(50.2,91.4,-4.4)]
    path=[Vector((x*s,y,z)) for x,y,z in guide]
    keys=[]
    for j in range(len(path)-1):
        bone=joint('Streamer.'+side+'.'+str(j),keys[-1][1] if j else 'Head',path[j],path[j+1])
        keys.append((path[j].y,bone))
    def skin(p):return weights(keys[::-1],p.y)
    silk=region('TrailingRibbon.'+side,'Dress',skin,'satin')
    stitch=region('TrailingRibbonPiping.'+side,'Dress',skin,'metal')
    for strand in range(2):
        def loop(u,v):
            t=v*(1-.171*strand)
            t-=max(0,1-abs(u-.5)*2)*.024*smooth((v-.88)/.12)
            p=interpolate(path,t)
            axis=(interpolate(path,t+.0001)-interpolate(path,t-.0001)).normalized()
            a=(.31+sin(7*t+strand)*1.48+strand*2.67)*s
            radius=(u-.5)*(1.79+.41*sin(4*t)+.18*strand)
            b=Matrix.Rotation(a,3,axis)@(Vector((0,0,1)).cross(axis).normalized())
            p+=radius*b
            p.x+=s*strand*(5.6*sin(8*t)-3.36)*smooth(t/.21)
            p.z+=strand*2.58*sin(5*t)
            p.z+=.24*sin(5*u)
            return p,damson.lerp(ruby,clamp(.65+.16*cos(a)+.21*cos(4*pi*u)))
        silk.surface(8,62,loop,False,s<0)
        for u in (0,1):
            stitch.sweep([loop(u,j/60)[0] for j in range(61)],gold,.048,steps=96,n=5)
    frame=region('HairCrown','Accessory','Head','metal')
    gem=region('RoseCrystals','Accessory','Head','ruby')
    def at(x,y,z=0):return Vector((s*(13.07+x),154.7+y,6.52-.26*x+z))
    for k in range(2):
        r=1.44+.34*k
        def oval(t):
            return at(r*sin(t),1.46*r*cos(t),.11*sin(t*4))
        frame.sweep([oval(tau*i/32) for i in range(33)],gold,.104-.041*k,steps=44,n=6)
    for k in range(8):
        a=k*tau/8
        p=at(sin(a)*1.76,cos(a)*2.65)
        frame.ellipsoid(p,(.21,.21,.21),pale,n=9,m=5)
    gem.ellipsoid(at(0,0,.24),(1.29,1.97,.91),burgundy,(0,s*.22,-s*.091),n=8,m=4)
    for sign in (-1,1):
        frame.sweep([at(.22*sign,1.31,.84),at(.68*sign,.14,1.04),at(0,-1.62,.73)],gold,.067,steps=10,n=6)
    gem.ellipsoid(at(0,0,1.18),(.34,.62,.22),red,n=6,m=4)
    pendant=joint('Pendant.'+side,'Head',at(0,-2.62),at(0,-7.11))
    frame.bind=gem.bind=pendant
    for i in range(5):frame.ellipsoid(at(0,-2.96-.47*i),(.161,.221,.161),gold,n=8,m=6)
    frame.ellipsoid(at(-.16,-5.75,-.91),(.58,1.26,.39),gold,n=6,m=2)
    gem.ellipsoid(at(-.16,-5.75,-.73),(.49,1.09,.427),red,n=6,m=2)

def tableau():
    # Claret insert with custom scalloped seams, pearl buttons and a centre lace.
    satin=region('GarnetInset','Dress',torso,'satin')
    gilt=region('CorsageGilt','Dress',torso,'metal')
    velvet=region('Lacing','Dress',torso,'fabric')
    path=[Vector((91.71,2.52,10.48)),Vector((95,2.53,9.23)),Vector((99.4,2.74,8.52)),
        Vector((103.44,2.84,9.22)),Vector((108.44,3.37,10.16)),Vector((112.5,3.66,11.44)),
        Vector((116.42,3.84,11.92)),Vector((119.52,4.59,10.31))]
    def panel(u,v):
        y,w,z=interpolate(path,v)
        t=u*2-1
        return Vector((w*t,y+.73*t*t,z-.32*t*t)),damson.lerp(plum,.72+.26*cos(4*pi*u))
    satin.surface(24,36,panel,False)
    for u in (0,1):
        for offset in (0,.056):
            pts=[panel(u+offset*(1-2*u),i/36)[0] for i in range(37)]
            gilt.sweep(pts,gold if offset==0 else darkgold,.076 if offset==0 else .039,steps=42,n=6)
        for j in range(6):
            a=panel(u,.089+.14*j)[0]
            gilt.ellipsoid(a,(.317,.32,.24),gold,n=9,m=5)
            if j<5:
                b=panel(.5,.089+.14*(j+.5))[0]
                b.z+=.12+u*.14
                c=panel(1-u,.089+.14*(j+1))[0]
                velvet.sweep([a,b,c],burgundy,.176,.088,steps=10,n=6)
    for u in (.38,.62):
        v=panel(u,.127)[0]
        gilt.ellipsoid(v,(.23,.23,.23),pale,n=9,m=7)
    def peplum(q):
        a=(atan2(q.x,q.z*1.257)/tau%1)*16
        index=int(a)
        h=smooth((q.y-84.5)/7)
        return {'Hips':h,'Pleat.'+str(index):(1-h)*(1-a+index),'Pleat.'+str((index+1)%16):(1-h)*(a-index)}
    gem=region('BeltCrystal','Dress',peplum,'ruby')
    gilt.bind=peplum
    for s in (-1,1):
        for d in (0,1):
            path=[(s*12.7,89.43,10.41),(s*9,88.62-d*1.11,14.02+d*1.11),(s*5.61,88.12-d*2.23,15.92+d*1.44),(0,87.11,16.84)]
            gilt.sweep(path,gold,.107,steps=23,n=6)
            for i in range(10):
                p=interpolate(list(map(Vector,path)),i/10)
                gilt.ellipsoid(p,(.153,.153,.153),pale,n=7,m=4)
    gilt.ellipsoid((0,87.31,16.91),(1.61,2.02,.92),gold,n=6,m=2)
    gem.ellipsoid((0,87.31,17.29),(1.39,1.81,.85),red,n=6,m=2)

def create():
    for s,side in [(1,'L'),(-1,'R')]:streamer(s,side)
    tableau()

