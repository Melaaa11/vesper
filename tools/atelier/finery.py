"""Second pass couture. Each layer has its own area of influence on the main rig."""
from sculpt import *
from couture import black,plum,gold,snow,pale,charcoal,damson,burgundy,red,ruby,darkgold,torso
from coiffure import lock
from portrait import cheek

pearl=hexcolor(0xffefd7)
onyx=hexcolor(0x211328)
bronze=hexcolor(0xbc714f)
brass=hexcolor(0xffc079)
tea_rose=hexcolor(0xe08785)
scarlet=hexcolor(0xd22342)
frost=hexcolor(0xffecdf)

def rosette(x,y,z,size,bone,group='Dress'):
    # Spiral of ribbon petals, alternating open and tightly wound petals.
    petals=region(group+'Garden',group,bone,'satin')
    speck=region(group+'Anther',group,bone,'metal')
    for index in range(13):
        t=index/12
        def rose(u,v):
            angle=2.4*index+(u-.5)*(1.57+1.86*t)+.54*v
            spread=.31+.72*(1-t)
            roundness=.48+.51*sin(u*pi)**.69
            radius=spread*(.59+.47*v)*roundness+.053*cos(angle*3)
            depth=.14+.36*t+.37*v*roundness+.033*cos(u*21.9+index*.17)*v**3
            p=Vector((x+size*cos(angle)*radius,y+size*sin(angle)*radius,z+size*depth))
            c=damson.lerp(scarlet,.19+.76*v)
            if v>.91:c=c.lerp(tea_rose,.49)
            return p,c
        petals.surface(13,5,rose,False)
    speck.ellipsoid((x,y,z+.92*size),(.11*size,.11*size,.13*size),gold,n=9,m=5)

def tiara():
    frame=region('Regalia','Crown','Head','metal')
    dark=region('NocturneInlay','Crown','Head','satin')
    gem=region('GarnetDiadem','Crown','Head','ruby')
    def at(a,h,w=.0):
        r=9.95+1.03*h/7.6+w
        return Vector((r*sin(a),160.76+h+.92*sin(a)**2,r*.833*cos(a)-.32))
    for k in range(2):
        frame.sweep([at(tau*i/82,.28+.89*k) for i in range(83)],gold,.159,steps=96,n=7)
    def band(u,v):return at(u*tau,.26+.93*v),plum.lerp(onyx,v)
    dark.surface(84,4,band)
    for k in range(14):
        angle=tau*k/14
        height=4.36+1.12*(k%2==0)+1.62*(k==0)
        def spike(u,v):
            t=u*2-1
            q=max(.001,(1-v)**1.39)
            h=1+height*v
            return at(angle+t*.223*q,h,.16+.27*(1-abs(t))),onyx.lerp(burgundy,.18+.64*v)
        dark.surface(8,9,spike,False)
        for side in (0,1):
            frame.sweep([spike(side,i/10)[0] for i in range(11)],gold,.092,steps=16,n=6)
        tip=at(angle,1+height,.5)
        frame.ellipsoid(tip,(.24,.39,.24),pearl,n=10,m=5)
        center=at(angle,2.24,.48)
        frame.ellipsoid(center,(.76,1.43,.34),brass,(0,angle,0),n=4,m=2)
        gem.ellipsoid(at(angle,2.24,.67),(.58,1.16,.41),ruby,(0,angle,0),n=6,m=2)
        for j in range(3):frame.ellipsoid(at(angle+j*tau/42,.71,.13),(.136,.161,.13),pearl,n=7,m=4)
    for s in (-1,1):
        for k in range(2):
            def garland(t):
                p=at(s*(.29+1.08*t),.78-.05*k-(.73+k*.56)*sin(pi*t),.27)
                p.y-=1.42*sin(pi*t)
                p.z+=2.11*sin(pi*t)
                return p
            frame.sweep([garland(i/28) for i in range(29)],gold,.078,steps=32,n=5)
            for i in range(11):frame.ellipsoid(garland(i/10),(.141,.146,.14),pearl,n=8,m=4)

def veil():
    # A removable court overdress has longer side/back panels. Pleat joints
    # continue to control its hem during a turn, a curtsy and sitting.
    def bind(p):
        t=(atan2(p.x,p.z*1.257)/tau%1)*16
        i=int(t);r=t-i
        lower=smooth((84-p.y)/11);upper=smooth((p.y-84.5)/7)
        if upper>0:return {'Hips':upper,'Pleat.'+str(i):(1-upper)*(1-r),'Pleat.'+str((i+1)%16):(1-upper)*r}
        return {'Pleat.'+str(i):(1-lower)*(1-r),'Pleat.'+str((i+1)%16):(1-lower)*r,
             'Flounce.'+str(i):lower*(1-r),'Flounce.'+str((i+1)%16):lower*r}
    skirt=region('Overtunic','Court',bind,'fabric')
    inside=region('FestivalHem','Court',bind,'fabric')
    thread=region('Filigree','Court',bind,'metal')
    ribbon=region('CopperFrill','Court',bind,'fabric')
    def hem(u,v,add=0):
        a=.37+(tau-.74)*u
        a+=.61*sin((u-.5)*pi*-1)*v**1.12
        depth=.3+.7*max(0,sin(u*pi))**.64
        fold=sin(14*a+.41*v)+.31*cos(28*a+.42)
        swirl=.5+.5*cos(24*pi*u)
        h=(32.71*depth+9.2*depth**2+3.69*swirl)*v
        radius=15.32+min(h*1.01,18.64)+max(0,h-18.45)*.43+(.85+1.15*v)*fold+add
        y=91.23-h+1.27*fold*v+.34*sin(a*37)*v
        p=Vector((radius*sin(a),y,.796*radius*cos(a)-.47))
        return p,damson.lerp(burgundy,clamp(.19+.15*fold+.16*swirl+.19*v))
    skirt.surface(244,34,hem,False,True)
    inside.surface(244,19,lambda u,v:(hem(u,v,-.38)[0],plum),False)
    def volute(u,v):
        p,c=hem(u,1+.067*v,.117+(.56+1.11*v)*sin(tau*59*u))
        p.y+=.51*cos(u*59*tau)*v
        return p,black.lerp(damson,.39+.37*sin(tau*59*u))
    ribbon.surface(472,6,volute,False,True)
    for strip in (0,1):
        thread.sweep([hem(strip,i/54,.182)[0] for i in range(55)],gold,.164,steps=67,n=7)
        thread.sweep([hem(i/294,1-.056*strip,.143)[0] for i in range(295)],gold,.142-.043*strip,steps=320,n=6)
    for i in range(24):
        a=(i+.5)/24
        path=[hem(a+.014*sin(tau*j/24),.857+.091*cos(tau*j/24),.21)[0] for j in range(25)]
        thread.sweep(path,darkgold,.107,steps=26,n=5)
        thread.ellipsoid(hem(a,.878,.25)[0],(.31,.77,.24),pearl,n=6,m=2)

def ornaments():
    # Little garnet-edged straps and segmented welt on the ankle boots.
    for s,side in [(1,'L'),(-1,'R')]:
        foot='Foot.'+side;ankle='LowerLeg.'+side
        x=s*5.33
        welt=region('Welt','Boots',foot,'metal')
        strap=region('VelvetStrap','Boots',foot,'satin')
        for k in range(2):
            def rim(t):
                a=t*tau
                z=4.7+10.162*cos(a)
                return Vector((x+.067*s*z+4.57*sin(a),.73+.67*k,z))
            welt.sweep([rim(i/64) for i in range(65)],darkgold,.095 if k else .055,steps=76,n=5)
        def cap(t):
            a=pi*(t-.5)
            return Vector((x+.74*s+4.42*sin(a),4.12+2.86*cos(a),8.43+1.14*cos(a)))
        strap.sweep([cap(i/32) for i in range(33)],damson,.411,.27,steps=40,n=8)
        welt.sweep([cap(i/32)+Vector((0,.24,.14)) for i in range(33)],gold,.063,steps=37,n=5)
        for i in range(8):
            pos=cap(.06+.88*i/7)+Vector((0,.27,.12))
            welt.ellipsoid(pos,(.116,.143,.126),pearl,n=6,m=4)
        strap.bind=welt.bind=ankle
        for sign in (-1,1):
            pts=[(x+2.36*sign,9.96,3.54),(s*5.51+2.53*sign,17.92,2.64),(s*5.95+2.92*sign,23.12,3.54),(s*6.19+3.31*sign,29.24,3.78)]
            strap.sweep(pts,plum,.32,.19,steps=24,n=7)
            welt.sweep([(a,b,c+.17) for a,b,c in pts],bronze,.082,steps=26,n=6)
        rosette(13.23*s,89.43,11.02,1.81,'Hips')
        # A separate ring follows each phalanx rather than being painted on the sleeve.
        name='Finger.'+side+'.2.0'
        pos=Vector(bones[name][1]).lerp(Vector(bones[name][2]),.65)
        ring=region('Signet','Dress',name,'metal')
        stone=region('RingStone','Dress',name,'ruby')
        ring.sweep([pos+Vector((.741*cos(i*tau/24),.12*sin(i*tau/24),.652*sin(i*tau/24))) for i in range(25)],gold,.112,steps=28,n=6)
        stone.ellipsoid(pos+Vector((0,.09,.715)),(.275,.382,.161),ruby,n=7,m=4)
    rosette(0,125.94,10.96,1.78,'Chest')
    thread=region('Soutache','Dress',torso,'metal')
    for s in (-1,1):
        pts=[(s*2.7,126.2,8.29),(s*4.43,123.05,8.94),(s*7.66,119.72,8.83),(s*9.73,116.28,9.22),(s*8.01,113.61,9.9),(s*6.55,114.64,10.71),(s*7.23,116.02,10.63)]
        thread.sweep(pts,darkgold,.092,steps=44,n=6)
        for j in range(5):
            p=interpolate(list(map(Vector,pts)),.17+.12*j)
            thread.ellipsoid(p,(.155,.155,.171),pearl,n=7,m=5)
        for j in range(3):
            y=99.45+j*4.42
            p=Vector((s*(6.55+.269*j),y,6.99+.72*j))
            thread.sweep([p+Vector((s*xx,yy,.13*yy-.47*xx)) for xx,yy in ((0,-1.7),(.75,0),(0,1.7),(-.75,0),(0,-1.7))],bronze,.07,steps=24,n=6)
            thread.ellipsoid(p,(.196,.379,.151),gold,n=6,m=3)

def wisps():
    mesh=region('TempleSilk','Hair','Head','hair')
    for s,side in [(1,'L'),(-1,'R')]:
        def fly(p):
            return weights([(138,'LockEnd.'+side),(147.1,'Lock.'+side),(154.8,'Head')],p.y)
        mesh.bind=fly
        for i in (0,1):
            rows=[(6.4,160.51,5.64,.21,.08),(9.48,156.71,7.77,.68,.26),
              (11.91,152.41,7.15,.84,.29),(13.69+i*.68,145.26,6.18,.79,.24),
              (15.22+i*.68,141.55,5.09,.49,.21),(16.72+i*.86,139.43,4.27,.26,.12),
              (20.26+i,137.51,2.47,.012,.013)]
            lock(mesh,[(s*x,y-i**2*.91+.73*sin(j*1.56+s),z-.1*i,w*(1-.65*i),d*(1-.56*i)) for j,(x,y,z,w,d) in enumerate(rows)],
                92+i,(s*.41,0,1),.2*s,faces=11,steps=36)
        for i in (0,1,2):
            rows=[(8.67,153.39,8.76,.11,.08),(9.67,148.72,8.79,.321,.14),(9.01,143.61,8.23,.316,.145),
               (7.94,138.16,7.23,.289,.125),(7.13,133.02,6.74,.117,.054),(8.44,130.9,6.23,.011,.012)]
            lock(mesh,[(s*(x+.267*i+.56*sin(i*1.54+j*.64)),y+.54*i,z+.046*i,w*(1-.24*i),d*(1-.22*i)) for j,(x,y,z,w,d) in enumerate(rows)],
                95+i,(s*.43,0,1),.23*s,faces=8,steps=32)
    # Wisps taper to a V over the nose and are linked to the fringe spring.
    mesh.bind=lambda p:weights([(149,'Parting'),(158.9,'Head')],p[1])
    for s in (-1,1):
        lock(mesh,[(-2.01,163.41,1.49,.14,.12),(-.49+s*.17,160.64,7.91,.54,.27),(-.37+s*.56,156.47,11.6,.69,.19),
          (-.45+s*.47,151.61,12.76,.581,.25),(.23+s*.21,147.2,11.93,.44,.17),(.61+s*.64,144.01,11.44,.02,.012)],93+s,faces=12,steps=43)
def create():
    wisps()
    ornaments()
    tiara()
    veil()

