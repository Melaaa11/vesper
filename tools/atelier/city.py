"""City outfit. A second set of clothes for the same skeleton.
The cut is drafted from the chest, shoulder and leg dimensions of the rig.
All fabric panels, cuffs, seams and fasteners are actual skinned meshes.
"""
from sculpt import *
from couture import torso
porcelain=hexcolor(0xfffafb)
cream=hexcolor(0xfff5f2)
grey=hexcolor(0xbbb8cc)
orchid=hexcolor(0x97899e)
ash=hexcolor(0x67637a)
ink=hexcolor(0x1b1929)
night=hexcolor(0x0f101b)
graphite=hexcolor(0x343243)
aubergine=hexcolor(0x43354f)
claret=hexcolor(0x92103b)
candy=hexcolor(0xff4a77)
platinum=hexcolor(0xcdc6d1)
shine=hexcolor(0xffecdf)
def panel(name,bone,finish='fabric'):
    return region(name,'City',bone,finish)
def cord(r,path,width,color,steps=26,n=7):
    r.sweep(path,color,width,n=n,steps=steps)
def pin(mesh,p,size,color,turn=0):
    mesh.ellipsoid(p,(size,size,.35*size),color,(0,turn,0),n=14,m=7)
def front(s,x,y,z):return Vector((s*x,y,z))

def pullover():
    tee=panel('RibbedRollneck',torso)
    knit=panel('RibbedCollar','Chest')
    hem=panel('CityFlatlock',torso)
    profile=[
        (90,15.2,10.42,0,-.52),(94,13.16,9.41,0,-.15),(98.2,11.98,8.48,0,0),
        (101.9,12.12,8.86,0,0),(107,13.27,9.22,0,.24),(112.66,14.61,10.21,0,.64),
        (116.74,15.22,10.86,0,.67),(120.11,15.79,9.97,0,.12),(122.63,15.01,8.79,0,-.31),
        (125.56,12.16,7.44,0,-.46),(127.09,8.66,6.11,0,-.65),(128,4.36,4.21,0,-.46)
    ]
    def weave(p,a,t):
        field=exp(-((p.y-104.7)/4.3)**2)
        f=.25*sin(p.y*1.72+3*sin(a)+.21*cos(7*a))*field
        f+=.055*cos(58*a+.13*sin(3*p.y))
        p.x+=sin(a)*f;p.z+=cos(a)*f
        wave=.075*cos(58*a+.12*sin(2*p.y))
        soft=.23*cos(a*.99)+.12*sin(4*a+t*3)+.2*f
        return p,night.lerp(graphite,.22+soft+wave)
    tee.bands(profile,ink,n=192,m=75,modify=weave)
    knit.bands([(124.85,7.62,7.52,0,-.33),(125.41,7.04,7.26,0,-.51),(127,6.19,6.26,0,-.47),
        (129.12,5.75,5.62,0,-.54),(131.04,5.52,5.39,0,-.56),(131.45,5.13,5.37,0,-.46),
        (131.19,3.54,3.43,0,-.45)],ink,n=145,m=27,modify=weave)
    for y,r in [(130.89,5.43),(126.36,6.51)]:
        cord(hem,[(r*sin(a*tau/56),y+.128*sin(a*.33),-.42+r*cos(a*tau/56)) for a in range(57)],.103,graphite,62)
    brooch=panel('CityNecklace','Chest','metal')
    # A short silver chain with a crescent pendant.
    def arc(t):
        return Vector((7.74*t,122.36+3.99*t*t,9.18-3.98*t*t))
    cord(brooch,[arc(i/25) for i in range(-25,26)],.062,platinum,48,6)
    for k in range(11):
        t=(k-5)/6
        brooch.ellipsoid(arc(t),(.123,.127,.12),shine,n=9,m=5)
    cord(brooch,[(.96*cos(a),121.31+.96*sin(a),9.96+.041*sin(a*3)) for a in np.linspace(.92,5.31,24)],
        lambda t:.029+.247*sin(t*pi),platinum,28,8)
    gem=panel('CityRuby','Chest','ruby')
    gem.ellipsoid((.411,121.37,10.19),(.31,.45,.28),claret,(.1,.37,.11),n=13,m=8)

def jacket(s,side):
    joint('Jacket.'+side,'Hips',(s*12.7,99,3),(s*16,85.8,5.8))
    def bind(p):
        if p.y>=98.55:return torso(p)
        if p.z<0 and abs(p.x)<9:return torso(p)
        q=smooth((99-p.y)/10.88)*smooth((abs(p.x)-4)/10)
        return {'Jacket.'+side:q,'Hips':(1-q)*(1-smooth((p.y-94)/9)),'Spine':(1-q)*smooth((p.y-94)/9)}
    shell=panel('CloudShell.'+side,bind)
    piping=panel('CloudPiping',bind)
    lining=panel('CloudLining',bind)
    trim=panel('CloudTrim',bind,'satin')
    zipteeth=panel('IceZipper',bind,'metal')
    profile=list(map(np.array,[
        (82.52,18.43,13.02,.52,-.72),(85.31,19.94,14.28,.49,-.6),
        (91.07,20.23,14.14,.42,-.75),(97,19.36,13.64,.42,-.44),
        (103.43,18.92,13.43,.442,-.61),(111.72,19.28,13.95,.447,-.16),
        (117.87,20.87,13.82,.48,.41),(122.13,20.03,12.17,.54,-.74),
        (125.61,17.42,10.63,.67,-1.47),(128.81,10.27,8.41,.84,-1.45)
    ]))
    def shellPoint(u,v,pad=0):
        y,rx,rz,a0,cz=interpolate(profile,v)
        angle=a0+(pi-a0)*u
        crease=.25*sin(8*angle+v*1.88)+.25*sin(9*angle-v*3.71)
        bottom=exp(-((v-.207)/.16)**2)
        edge=exp(-(u/.067)**2)
        grain=sin(angle*12.43+v*4.42+sin(v*16))+.49*cos(angle*8.14-v*5.36)
        fold=.47*bottom*grain+.42*crease+.2*cos(angle*2.7+v*14.1)*sin(u*pi)
        fold+=.31*sin(v*32-1.42*angle)*exp(-((angle-1.19)/.29)**2)
        collar=.77*smooth((v-.55)/.43)
        x=sin(angle)*(rx+fold+pad)+edge*(.483*cos(v*5.13+s*.6)+.25*s)
        z=cz+cos(angle)*(rz+fold+pad)+edge*(1.71+collar)
        y+=edge*.71*cos(v*6.79)+.61*sin(angle*3.2)*(.91-v)+smooth((v-.87)/.13)*2*cos(angle)
        return front(s,x,y,z),fold
    def quilt(u,v):
        p,f=shellPoint(u,v)
        light=.77+.118*f+.076*sin(v*3.12+u*5.51)-.171*smooth((u-.35)/.31)
        return p,grey.lerp(porcelain,clamp(light))
    shell.surface(98,89,quilt,False,s<0)
    # Back yoke overlaps the folded centre seam.
    if s>0:
        piping.surface(5,42,lambda u,v:(shellPoint(1-.014*(u-.5),v,.083)[0],cream),False)
    lining.surface(43,38,lambda u,v:(shellPoint(u,v,-.54)[0],ink),False,s>0)
    # Ribbed waistband, lining at the cut, flat white binding and working zipper teeth.
    def base(u,v):
        p,f=shellPoint(u,.086*v,.19+.14*sin(v*pi))
        return p,grey.lerp(cream,.31+.121*f+.14*v)
    shell.surface(89,9,base,False,s<0)
    lining.surface(67,3,lambda u,v:(shellPoint(u,0,.18-.78*v)[0],graphite),False,s>0)
    for t,col,r in [(0,graphite,.22),(.014,cream,.081),(.086,orchid,.084)]:
        cord(piping,[shellPoint(i/51,t,.34)[0] for i in range(52)],r,col,64)
    def tape(u,v):
        p,_=shellPoint(.043*u,v,.173)
        p.z+=.123*sin(pi*u)
        return p,ink.lerp(graphite,.51+.31*cos(u*5))
    lining.surface(9,72,tape,False,s<0)
    for lane,col,r in [(0,ink,.12),(.04,ash,.121),(.052,cream,.105)]:
        cord(piping,[shellPoint(lane,i/61,.251)[0] for i in range(62)],r,col,69)
    for i in range(63):
        v=.018+.946*(i+.33*(s<0))/63
        p=shellPoint(0,v,.285)[0]
        zipteeth.ellipsoid(p,(.24,.099,.149),platinum,(.18,.16*s,.06),n=8,m=5)
    # Tall inset pockets with a welt, two bartacks and a garnet pull.
    def pocket(u,v):
        p,_=shellPoint(.055+.083*u+.065*v,.112+.257*v,.247+.324*sin(pi*u))
        p.y+=1.17*(u-.5);p.z+=.31*sin(pi*v)
        return p,ink.lerp(graphite,.52+.16*cos(u*7)+.18*v)
    lining.surface(12,26,pocket,False,s<0)
    for t in (0,1):
        cord(piping,[pocket(t,k/22)[0] for k in range(23)],.12,graphite,27)
    for v in (.067,.932):
        t=pocket(.5,v)[0]
        pin(zipteeth,t,.39,platinum,.77*s)
    tag=pocket(.41,.89)[0]+Vector((0,.17,.35))
    cord(trim,[tag,tag+Vector((-.5*s,-1.34,.53)),tag+Vector((-.83*s,-2.64,.59))],.29,claret)
    # A black bat on the left lapel, stitched in two symmetrical wings.
    pt=shellPoint(.057,.67,.84)[0]
    if s==1:
        def badge(u,v):
            p,_=shellPoint(.035+u*.098,.602+.107*v,.39)
            return p,ink.lerp(graphite,.27+.16*v)
        lining.surface(15,13,badge,False,s<0)
        for k in (-1,1):
            def emblem(u,v):
                x=.5+.4*k*u
                hi=.63+.141*sin(pi*u)+.11*u
                lo=.312+.082*(1-cos(tau*2.05*u))+.27*u*u
                p=badge(x,mix(lo,hi,v))[0];p.z+=.145
                return p,porcelain
            piping.surface(25,4,emblem,False,k<0)
        p=badge(.5,.53)[0]
        pin(trim,p+Vector((0,0,.242)),.41,candy,.62*s)
    # Fold-over collar, slanted lapel with a visible lining and silver snaps.
    lapels=list(map(np.array,[(7.43,120.13,13.16,.41),(8.19,122.94,12.36,4.27),
      (11.41,127.51,8.72,5.98),(10.45,130.23,6.34,6.16),(8.41,131.48,.57,4.87),(7.5,131.82,-5.27,5.79)]))
    def collar(u,v,offset=0):
        x,y,z,d=interpolate(lapels,v)
        return front(s,x+d*(u-.41)+offset*.41,y-u*(1.41+1.57*sin(v*pi)),z-2.31*u+sin(u*pi)*1.21+offset)
    shell.surface(19,31,lambda u,v:(collar(u,v,.21),grey.lerp(cream,.34+.61*sin(.2+v*2.48))),False,s<0)
    lining.surface(14,26,lambda u,v:(collar(u,v,-.18),graphite),False,s>0)
    for edge in (0,1):
        cord(piping,[collar(edge,i/35,.154) for i in range(36)],.23,cream,38)
    pin(zipteeth,collar(.58,.368,.42),.396,platinum,s*.38)
    start=collar(.29,.348,.51)
    pin(zipteeth,start,.432,ash,.2*s)
    path=[start,front(s,8.31,119,15.46),front(s,8.61,114.2,16.29),front(s,8.29,108.6,16.24),front(s,8.83,104.16+1.54*s,16.02)]
    d=joint('Draw.'+side,'Chest',start,path[2])
    end=joint('DrawEnd.'+side,d,path[2],path[-1])
    fiber=panel('CottonCord',lambda p:weights([(112.11,end),(116.45,d),(121.13,d),(124,'Chest')],p.y))
    cord(fiber,path,.168,porcelain,38)
    tip=panel('Aglets',end,'metal')
    cord(tip,[path[-1],path[-1]+Vector((-.09*s,-1.84,.147))],.226,platinum,8)
    trim.bind='Chest'
    pin(trim,start+Vector((0,0,.08)),.225,night)

def sleeves(s,side):
    def at(y):
        t=clamp((121.2-y)/22.29)
        f=clamp((98.91-y)/20.11,0,1.26)
        return s*(15.51+t*6.06+f*6.2),-.26+2.63*t+8.93*f
    def fill(rows):
        return [(y,w,d,*at(y)) for y,w,d in rows]
    upper='Arm.'+side;lower='Forearm.'+side;shoulder='Shoulder.'+side
    def bind(p):
        return weights([(95.39,lower),(102.32,upper),(120.78,upper),(126.1,shoulder)],p.y)
    sleeve=panel('CloudSleeve.'+side,bind)
    piping=panel('BomberSeams',bind)
    profile=fill([(77.97,4.32,4.36),(80.37,5.1,4.96),(81.71,7.03,7.11),(84.6,8.48,8.26),
        (88.9,8.41,8.42),(93.6,7.81,8.17),(99,7.47,7.67),(103.42,7.65,7.29),
        (110.74,7.94,7.63),(116.63,7.91,7.73),(120.54,8.31,7.96),
        (122.46,7.08,7.11),(124.9,5.41,5.6),(126.42,3.98,3.82),(126.88,.18,.27)])
    rows=list(map(np.array,profile))
    def form(u,t,pad=0):
        a=u*tau
        y,w,d,x,z=interpolate(rows,t)
        p0=sin(7*a+.62*sin(t*9.83)+s)+.51*sin(13*a-t*6)
        fold=.84*sin((y-81)*1.5+2*cos(a*3))+1.08*sin(y*.88-2*sin(a*2.7))
        pinch=exp(-((y-85.2)/4.3)**2)
        joint=exp(-((y-99.4)/6.36)**2)
        r=(.13+.34*pinch)*p0+fold*(.21*pinch+.42*joint)+pad
        r+=.89*sin(y*.64+a*2.11)*exp(-((y-111)/8)**2)
        return Vector((x+(w+r)*sin(a),y+.34*sin(9*a)*pinch,z+(d+r)*cos(a))),r
    def paint(u,t):
        p,r=form(u,t)
        cloud=.78+.09*cos(u*tau-1.42*t)+.18*r+.084*sin(3*tau*u+.5)
        return p,grey.lerp(porcelain,clamp(cloud))
    sleeve.surface(84,98,paint)
    # Dropped shoulder seam and a double interlock stitch outside each arm.
    for off in (.048,.463):
        cord(piping,[form(k/57,off,.073)[0] for k in range(58)],.082,grey,75)
    for off,col in [(.288,grey),(.303,cream)]:
        cord(piping,[form(s*off,.139+k*.719/48,.076)[0] for k in range(49)],.085,col,67)
    pocket=panel('FlightPocket',bind)
    if s<0:
        def patch(u,v):
            p,r=form(-.09-.134*u,.528+v*.166,.298+.138*sin(u*pi))
            return p,graphite.lerp(ink,.52+.124*sin(v*6))
        pocket.surface(19,22,patch,False,True)
        for t in (0,1):
            cord(piping,[patch(t,k/14)[0] for k in range(15)],.084,ash,19)
        c0=patch(.18,.62)[0]
        cord(piping,[c0,c0+Vector((.341,-1.7,.43)),c0+Vector((.148,-4.41,1.33))],.53,claret)
    rib=panel('RibbedCuff.'+side,lower)
    def wristcolor(p,a,t):
        kh=.091*sin(32*a)
        p.x+=sin(a)*kh;p.z+=cos(a)*kh
        return p,grey.lerp(cream,.71+.146*cos(32*a))
    rib.bands(fill([(76.81,1.96,2.01),(76.4,4.17,4.31),(77.16,4.64,4.63),
        (79.93,4.82,4.91),(81.34,5.63,5.34),(82,5.28,5.14)]),porcelain,132,27,wristcolor)
    cuff=panel('CloudCuffs',lower)
    for h,size,tint,r in [(77.2,4.76,graphite,.106),(78.14,4.83,claret,.099),(80.54,5.51,cream,.19)]:
        a,z=at(h)
        cord(cuff,[(a+size*sin(k*tau/44),h,z+size*cos(k*tau/44)) for k in range(45)],r,tint,51)

def trousers():
    waist=panel('CityTwillBelt',torso)
    def fabric(p,a,t):
        pull=.166*cos(a*16+1.41*t)+.157*cos(a*26-t*1.41)
        p.x+=sin(a)*pull;p.z+=cos(a)*pull
        return p,ink.lerp(graphite,.24+.63*pull+.32*cos(a))
    waist.bands([(79.4,14.16,8.5,0,.4),(82.12,16.41,9.91,0,-.52),
        (85.21,16.62,10.48,0,-.62),(88.72,15.94,10.81,0,-.42),
        (92.62,14.38,10.45,0,-.52),(95.07,13.61,10.16,0,-.381),(96.37,13.01,9.86,0,-.27),
        (96.71,11.86,8.33,0,-.34)],ink,118,38,fabric)
    belt=panel('RibbedWaist',torso)
    belt.bands([(92.81,14.68,10.64,0,-.52),(95.41,13.94,10.48,0,-.35),
        (96.61,13.44,10.01,0,-.353),(97.16,11.29,8.21,0,-.31)],graphite,124,15,fabric)
    seam=panel('JogSeams',torso)
    for h,r,d in [(92.92,14.67,10.61),(96.51,13.53,10.04)]:
        cord(seam,[(r*sin(k*tau/60),h,d*cos(k*tau/60)-.21) for k in range(61)],.115,ash,62)
    for s,side in [(1,'L'),(-1,'R')]:
        loop=panel('CottonCord','Hips')
        anchor=front(s,.65,94.47,10.67)
        tip=front(s,4.17,82.08+s*.81,13.8)
        f=joint('Cotton.'+side,'Hips',anchor,tip)
        knots=panel('IceHooks','Hips','metal')
        pin(knots,anchor+Vector((s*.58,0,-.17)),.474,ash)
        cord(loop,[anchor,front(s,3.84,93.94,11.58),front(s,5.251,91.54,11.74),
          front(s,4.92,90.34,11.81),front(s,3.11,90.96,12.32),front(s,.24,94.36,11.55)],.196,cream)
        loop.bind=lambda p:weights([(90.13,f),(94.29,'Hips')],p.y)
        cord(loop,[anchor,front(s,1.58,91.21,12.33),front(s,3.15,86.55,13.33),tip],.226,porcelain)
        ferrule=panel('Aglets',f,'metal')
        cord(ferrule,[tip,tip+Vector((.193*s,-1.48,.08))],.286,platinum,10)
    loop=panel('CottonCord','Hips')
    loop.ellipsoid((0,94.15,11.32),(.76,.76,.76),cream,n=14,m=8)

def leg(s,side):
    upper='UpperLeg.'+side;knee='LowerLeg.'+side;foot='Foot.'+side
    def bind(p):
        return weights([(7.2,foot),(13,knee),(42,knee),(50,upper),(80,upper),(90.29,'Hips')],p.y)
    leg=panel('CityTwill.'+side,bind)
    profile=list(map(np.array,[(8.42,3.39,3.74,5.33,-.52),(10.05,3.92,4.17,5.39,-.09),
        (13.64,4.33,4.73,5.45,-.76),(15.26,5.56,6.1,5.65,-.88),(17.4,6.34,6.89,5.71,-.87),
        (23.63,6.01,6.92,5.91,-1.03),(30.36,6.26,7.11,6.23,-1.29),
        (37.66,6.04,6.55,6.17,-.1),(43.48,5.78,6.16,6.21,.63),(46.41,5.96,6.43,6.37,1.16),
        (51.37,6.72,7.45,6.53,1.01),(59.31,7.43,8.38,6.67,.42),(71.97,8.21,9.26,7.04,.2),
        (77.22,8.61,9.92,7.27,.05),(82.43,8.79,9.93,7.21,-.37),
        (85.96,8.07,9.16,7.11,-.39),(89.11,6.82,8.72,6.87,-.41)]))
    def shape(u,v,pad=0):
        y,w,d,x,z=interpolate(profile,v)
        a=tau*u
        fold=exp(-((y-17.41)/4.166)**2)+.78*exp(-((y-45.28)/6.55)**2)+.46*exp(-((y-77)/4.85)**2)
        r=.32*cos(7*a+v*2.33)+.412*fold*(sin(y*1.39+2.51*cos(a))+.75*cos(y*.958+a*3.1))
        x+=sin(a)*(w+r+pad)
        if x<0:x*=.32
        return front(s,x,y,z+cos(a)*(d+r+pad)),r
    def weave(u,v):
        q,r=shape(u,v)
        return q,night.lerp(graphite,clamp(.431+.29*r+.132*cos(u*tau-.47)+.151*cos(3*u*tau)))
    leg.surface(68,93,weave,True,s<0)
    sideband=panel('JogStripes',bind,'satin')
    for offset,span,col in [(.186,.021,cream),(.217,.007,candy)]:
        sideband.surface(4,65,lambda u,v:(shape(offset+u*span,.168+v*.728,.12)[0],col),False,s<0)
    cuff=panel('RibbedAnkles',bind)
    cuff.bands([(8.94,4.11,4.24,s*5.31,-.23),(11.41,4.37,4.66,s*5.39,-.63),
      (14.31,4.65,4.92,s*5.52,-.72),(15.32,5.02,5.59,s*5.57,-.8)],ink,66,21)
    # Handmade trainers with separate inset sole, collar, tongue and laces.
    def shoe(p,a,t):
        p.x+=s*.064*(p.z-.516)
        return p,grey.lerp(porcelain,.75+.17*cos(a))
    x=s*5.33
    leather=panel('Trainer.'+side,foot)
    rubber=panel('Tread',foot)
    leather.bands([(1.95,4.56,10.27,x,4.89),(3.48,4.71,10.36,x,4.86),(5.09,4.6,9.96,x,4.94),
        (6.02,4.47,8.88,x,4.02),(7.22,4.32,6.91,x,2.7),(9.46,4.12,5.44,x,1.02),
        (10.72,4.17,4.82,x,.39),(11.01,3.67,4.31,x,.16)],cream,72,37,shoe)
    rubber.bands([(.11,.12,.17,x,4.52),(.18,4.61,10.57,x,4.95),(.72,4.91,10.97,x,5.02),
        (2.31,5,11,x,5.16),(3.02,4.87,10.61,x,5.14),(3.37,4.36,9.92,x,5.07)],cream,66,20,shoe)
    trim=panel('JogAccents',foot)
    for h,color,width in [(.74,ink,.269),(2.62,orchid,.121)]:
        cord(trim,[(x+4.892*sin(a)+s*.064*(5.03+10.98*cos(a)),h,5.07+10.98*cos(a)) for a in np.linspace(0,tau,49)],width,color,53)
    trim.ellipsoid((x+s*.49,7.05,9.71),(2.13,.91,4.13),graphite,(.551,.063*s,0),n=21,m=13)
    for i in range(4):
        h=6.13+i*1.05
        z=12.52-i*1.71
        for sign in (-1,1):
            cord(trim,[(x+s*.62-sign*1.71,h,z),(x+s*.63,h+.92,z-.44),
                (x+s*.63+sign*1.83,h+.97,z-1.213)],.164,cream,11,6)
    patch=panel('JogAccents',foot)
    for sign in (1,-1):
        cord(patch,[(x+sign*4.44,5.82,-.581),(x+sign*4.76+s*.24,4.15,3.71),
            (x+sign*4.43+s*.62,5.26,7.42),(x+sign*3.68+s*.78,5.61,10.07)],.453,claret,23)

def create():
    pullover()
    hood=panel('CloudHood','Chest')
    def fold(p,a,t):
        p.z+=.48*cos(a*7+t*2.78)
        p.y+=1.02*sin(a*3.0)*t
        return p,grey.lerp(cream,.54+.31*t+.19*cos(a*5))
    hood.bands([(111.03,.39,.69,0,-12.63),(112.7,7.71,2.81,0,-13.21),(117.2,11.98,5.73,0,-13.29),
        (123.61,15.27,7.68,0,-10.51),(128.2,14.56,7.71,0,-8.13),
        (130.54,12.02,6.22,0,-8.11),(130.98,10.26,6.52,0,-8.04),
        (128.15,8.55,5.53,0,-8.12),(120.1,1.51,.44,0,-9.41)],porcelain,83,40,fold)
    trousers()
    for s,side in [(1,'L'),(-1,'R')]:
        jacket(s,side);sleeves(s,side);leg(s,side)

