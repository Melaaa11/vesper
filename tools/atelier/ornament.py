from sculpt import *
from couture import black,plum,gold,snow,pale,charcoal,damson,burgundy,red,darkgold

def create():
    joint('Train','Chest',(0,124.4,-5.7),(0,92,-21.7))
    joint('TrainEnd','Train',(0,92,-21.7),(0,49,-36.7))
    def skin(p):return weights([(66,'TrainEnd'),(107,'Train'),(124,'Chest')],p[1])
    velvet=region('VelvetTrain','Cape',skin,'fabric')
    inside=region('WineSatin','Cape',skin,'satin')
    hem=region('MantleBraid','Cape',skin,'metal')
    needle=region('Constellation','Cape',skin,'metal')
    # A high yoke with a bell-shaped fall and two long side points.
    track=list(map(np.array,[
        (127.9,6.21,6.48,2.7),(124,15.51,10.43,5.96),
        (114.7,19.1,14.01,6.3),(97,21.85,17.26,5.9),(84,29.03,24,7.8),
        (74,35.87,32.04,13.3),(60,42.01,36.73,18.42),(42,48.36,40.31,23.36)]))
    def coat(u,v,out=0):
        s=u*2-1
        val=abs(s)
        y,w,d,z=interpolate(track,v)
        fold=.84*cos(s*pi*5)+.39*cos(s*pi*11+.65*sin(4*v))
        x=w*s+.6*sin(3*pi*s)*v
        y+=v**3*(8.44*(1-val**1.6)+1.85*cos(5*pi*s)+.6*fold)
        depth=-d+val**2*z-fold*(.45+1.41*v)-out
        return Vector((x,y,depth)),black.lerp(charcoal,.43+.28*fold)
    velvet.surface(112,56,coat,False)
    inside.surface(112,56,lambda u,v:(coat(u,v,-.41)[0],damson.lerp(burgundy,.53+.31*cos(20*pi*u))),False,True)
    for side in (-1,1):
        for v,w in [(.937,.006),(.971,.021)]:
            hem.surface(112,3,lambda a,b:(coat(a,v+w*b,.13*side+min(0,.41*side))[0],gold),False)
        for e in (0,1):
            hem.surface(3,56,lambda a,b:(coat(abs(e-a*.012),b,.11*side+min(0,.41*side))[0],gold),False)
            inside.surface(4,56,lambda a,b:(coat(e,b,-.41*a)[0],damson),False)
    inside.surface(112,4,lambda a,b:(coat(a,1,-.41*b)[0],burgundy),False)
    # Filigree crescent surrounded by six elongated stars, on the outside of the cape.
    def place(x,y,off=.24):
        f=.66-y*.0085
        w=interpolate(track,f)[1]
        return coat(.5+.5*x/w,f,off)[0]
    def crescent(a,b):
        theta=(a-.5)*4.66
        left=Vector((7.5*sin(theta),-7.5*cos(theta)))
        right=Vector((5.73*sin((a-.5)*3.76),3.49-5.73*cos((a-.5)*3.76)))
        xy=left.lerp(right,b)
        return place(xy.x,xy.y,.34),darkgold.lerp(gold,b)
    needle.surface(66,8,crescent,False)
    for x,y,size in [(0,3.8,4.76),(-10,1,1.53),(10,1,1.53),(0,-11,2.1),(-7.3,-7.2,1.05),(7.3,-7.2,1.05)]:
        def star(u,v):
            k=sin(tau*u)
            l=cos(tau*u)
            return place(x+size*.51*v*k**3,y+size*v*l**3,.4),gold.lerp(pale,.82*(1-v))
        needle.surface(40,7,star)
    regalia()

def regalia():
    from couture import brooch
    for s,side in [(1,'L'),(-1,'R')]:
        # A pair of ruby ear drops, set just under the small outer lock.
        metal=region('RosettePosts','Accessory','Head','metal')
        jewel=region('PearCut','Accessory','Head','ruby')
        ear=Vector((s*11.41,142.79,1.58))
        metal.ellipsoid(ear,(.42,.39,.33),gold,n=12,m=8)
        ear_joint=joint('Earring.'+side,'Head',ear,(s*12,138.3,1.89))
        metal.bind=jewel.bind=ear_joint
        metal.sweep([ear,(s*11.76,141.98,1.76),(s*11.96,140.89,1.87)],gold,.082,n=6,steps=9)
        jewel.bands([(138.3,.07,.07,12.01*s,1.97),(138.96,.6,.51,12*s,1.94),
           (139.62,.62,.56,12*s,1.88),(140.89,.061,.061,11.96*s,1.87)],red,n=8,m=8)
        # Braided shoulder cords wrap from the clasp to mounts on the sleeves.
        def binding(p):
            k=smooth((abs(p.x)-8.65)/10.21)
            arm=smooth((abs(p.x)-13.54)/5.24)
            return {'Chest':1-k,'Shoulder.'+side:k*(1-arm),'Arm.'+side:k*arm}
        thread=region('BraidedSilk','Dress',binding,'satin')
        metal=region('Beadwork','Dress',binding,'metal')
        for layer in [0,1]:
            pts=[(s*1.04,125.62,9.92),(s*4.83,121.41,11.36),
               (s*9.39,117.98-1.6*layer,10.94),(s*14.77,116.15-1.63*layer,10.61),
               (s*19.93,115.91-1.21*layer,9.91),(s*23.42,117.16-.37*layer,6.11)]
            if layer==0:
                thread.sweep(pts,burgundy,.235,steps=34,n=8,
                  paint=lambda a,t,q:burgundy.lerp(red,.42+.4*cos(a*3+13*t)))
            else:
                metal.sweep(pts,darkgold,.064,steps=32,n=6)
                path=list(map(Vector,pts))
                for i in range(13):
                    p=interpolate(path,.25+i*.06)
                    metal.ellipsoid(p,(.128,.128,.128),gold,n=7,m=4)
        brooch((s*23.22,117.13,6.16),1.01,1.26,'Arm.'+side)
        metal.bind='Arm.'+side
        thread.bind='Arm.'+side
        for sign in (-1,1):
            start=Vector((s*23.1,117,6.32))
            q=Vector((s*(23.9+1.7*sign),115.12,6.7-sign*1.41))
            thread.sweep([start,q,(q.x-.73*s,113.86,q.z+.42),start],burgundy,.41,.19,steps=21,n=7)
            metal.sweep([start,q+Vector((0,.18,.23)),(q.x-.71*s,113.96,q.z+.66),start],gold,.065,steps=17,n=5)
        for k in range(2):
            metal.sweep([(s*24.6,114.04,5.51),(s*23.78,111.99-k*.84,6.61),
               (s*20.55,111.66-k*.82,8.52),(s*17.64,112.29-k*.54,8.85),
               (s*15.1,113.37,8.77)],gold,.073,steps=29,n=5)
        # Small scalloped lace caps sitting over the puff sleeves.
        def bind(p):return weights([(120.16,'Arm.'+side),(126.42,'Shoulder.'+side)],p.y)
        lace=region('SleeveEpaulette','Dress',bind,'fabric')
        def edge(u,v):
            angle=(u-.5)*pi*1.28+.58
            pleat=.31*sin(15*pi*u*2)*(1-v)
            arc=1.38+sin(7*pi*u+.53)**2
            y=121.13+3.99*v-(1-v)*(.82*arc+.23*sin(19*pi*u))
            length=8.31*sqrt(max(.02,1-((y-116)/9.72)**2))+.89+.39*(1-v)+pleat
            x=15.56+length*sin(angle)
            z=length*cos(angle)+.04
            return Vector((s*x,y,z)),pale.lerp(snow,clamp(.47+.46*sin(30*pi*u)))
        lace.surface(72,10,edge,False,s<0)
        metal=region('EpaulettePiping','Dress',bind,'metal')
        metal.sweep([edge(i/42,.24)[0] for i in range(43)],gold,.096,steps=54,n=6)


