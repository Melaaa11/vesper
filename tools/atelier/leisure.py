"""Original everyday props. Scene units are centimetres and front is positive Z."""
from sculpt import *
from couture import black,plum,gold,snow,pale,charcoal,damson,burgundy,red,ruby,darkgold
from theatre import prop,tablet,crescent,indigo,sky,night,sun,paper,pearl
bronze=hexcolor(0xbc714f)
onyx=hexcolor(0x261432)
ivory=hexcolor(0xffe6d5)
rose=hexcolor(0xf695a2)
blue=hexcolor(0x93f1ea)
cyan=hexcolor(0x4ab7c4)

def lathe(mesh,profile,col,n=48,m=26,x=0,z=0):
    mesh.bands([(y,r,r,x,z) for r,y in profile],col,n=n,m=m)

def hoop(mesh,x,y,z,rx,ry,r,col,flat=False):
    mesh.sweep([(x+rx*sin(i*tau/48),y+(0 if flat else ry*cos(i*tau/48)),z+(ry*cos(i*tau/48) if flat else 0)) for i in range(49)],col,r,n=6,steps=54)

def tea():
    prop('Teacup');prop('Saucer')
    china=region('BoneChina','Tea','Teacup','fabric')
    gilt=region('Vermeil','Tea','Teacup','metal')
    brew=region('Hibiscus','Tea','Teacup','satin')
    lathe(china,[(.01,-3),(2.8,-3),(2.8,-2.62),(2.46,-2.38),(4.13,-1.27),
          (5.09,.61),(5.41,2.52),(5.54,3.18),(5.26,3.07),(4.66,.26),(4.2,-1.1),(2.3,-1.85),(.01,-1.86)],ivory)
    hoop(gilt,0,3.19,0,5.48,5.48,.121,gold,True)
    hoop(gilt,0,-2.78,0,2.83,2.83,.083,gold,True)
    lathe(brew,[(5.37,2.09),(5.43,2.36)],burgundy,48,3)
    lathe(brew,[(5.01,2.46),(4.72,2.41),(.01,2.4)],hexcolor(0x921933),48,4)
    for i in range(8):
        a=tau*i/8
        pos=Vector((5.19*sin(a),.77,5.19*cos(a)))
        gilt.ellipsoid(pos,(.52,1.05,.14),gold,(.13,a,0),n=6,m=2)
        brew.ellipsoid(pos+Vector((.12*sin(a),0,.12*cos(a))),(.36,.79,.092),red,(.13,a,0),n=6,m=2)
    handle=[(-5.21,1.74,0),(-6.07,2.36,0),(-7.74,2.01,0),(-8.04,.59,0),(-6.51,-.89,0),(-4.52,-1.07,0)]
    china.sweep(handle,ivory,.494,steps=29,n=10)
    gilt.sweep([(x,y,z+.48) for x,y,z in handle],gold,.093,steps=32,n=6)
    china.bind=gilt.bind='Saucer'
    lathe(china,[(.01,-.81),(3.71,-.86),(5.32,-.57),(8.33,.43),(8.55,.97),(6.16,.19),(3.24,-.11),(.01,-.11)],pearl,64,16)
    for r,y in [(8.5,.89),(7.7,.67),(4.12,-.091)]:hoop(gilt,0,y,0,r,r,.087,gold,True)
    for i in range(3):
        bone=joint('Aroma.'+str(i),'Teacup',((i-1)*2.12,2.71,0),((i-1)*2.12,11,0))
        steam=region('AromaRibbons','Tea',bone,'ink')
        path=[((i-1)*2.12+.66*sin(k*.33+i),2.71+.38*k,.44*cos(k*.38+i)) for k in range(22-i*2)]
        steam.sweep(path,pale,lambda t:.009+.122*sin(t*pi),steps=25,n=5)

def controller():
    prop('Gamepad')
    body=region('ControllerShell','Arcade','Gamepad','satin')
    trim=region('ControllerTrim','Arcade','Gamepad','metal')
    light=region('ControllerLights','Arcade','Gamepad','ink')
    # The outer casing faces the viewer, the sticks and buttons face the player.
    tablet(body,(0,.02,0),(19.46,7.23,5.3),charcoal,1.29,8)
    tablet(body,(0,.4,.13),(19.71,5.2,5.4),black,1.08,8)
    tablet(body,(0,.04,2.77),(7.42,3.24,.31),damson,.53,5)
    tablet(light,(0,1.05,3.02),(4.86,.2,.08),blue,.12,4)
    for s,side in [(1,'L'),(-1,'R')]:
        body.ellipsoid((s*8.17,-1.23,.11),(3.42,6.53,3.02),plum,(.13,.14,s*.39),n=26,m=15)
        body.ellipsoid((s*7.69,3.72,.47),(2.6,.89,1.79),burgundy,n=19,m=11)
        trim.sweep([(s*3.59,.01,2.82),(s*5.49,.77,2.83),(s*8.34,-.81,3.13),(s*9.36,-4.41,2.81)],gold,.109,steps=19,n=5)
        stick=joint('Stick.'+side,'Gamepad',(s*3.73,-.84,-2.56),(s*3.73,-.84,-4.09))
        body.bind=stick
        body.ellipsoid((s*3.73,-.84,-3.78),(1.54,1.43,.67),indigo,n=16,m=9)
        body.bind='Gamepad'
        for i,col in enumerate((rose,blue,sun,ruby)):
            a=i*tau/4
            light.ellipsoid((s*(7.46+1.29*cos(a)),1.12+1.36*sin(a),-2.71),(.6,.64,.34),col,n=11,m=7)
        tablet(light,(s*6.66,.01,3.08),(1.76,.28,.13),ruby,.12,4)
    crescent(trim,(0,-.55,3.05),1.27,.28,gold)

def parasol():
    prop('Parasol')
    grip=region('Rosewood','Sunshade','Parasol','satin')
    gilt=region('ParasolGilt','Sunshade','Parasol','metal')
    grip.sweep([(0,62,0),(0,14,0),(0,-5,0),(.7,-8,0),(3.1,-9,0),(5.03,-7,0),(4.44,-5.27,0)],plum,
         lambda t:.42+.32*smooth((t-.18)*4),steps=70,n=10)
    gilt.sweep([(0,59,0),(0,7,0)],gold,.526,steps=14,n=9)
    for y in (7.36,-3.3,59.42):lathe(gilt,[(.88,y-.41),(.89,y+.41)],gold,12,4)
    apex=joint('CanopyPivot','Parasol',(0,60,0),(0,70,0))
    cloth=region('Canopy','Sunshade',apex,'fabric')
    lace=region('ParasolFrill','Sunshade',apex,'satin')
    gilt.bind=apex
    def canopy(u,t,offset=0):
        a=tau*u
        ridge=abs(sin(a*6))
        radius=(45.84-2.61*ridge**.67*t)*t+.041
        y=60.33-16.2*t*t-2.71*t*ridge-.47*sin(pi*t)+offset
        faded=damson.lerp(burgundy,.21+.38*ridge)
        shaded=onyx.lerp(charcoal,.19+.42*ridge)
        return Vector((radius*sin(a),y,radius*cos(a))),faded if sin(a*6)>.0 else shaded
    cloth.surface(192,24,canopy)
    def edge(u,v):
        p,c=canopy(u,1)
        p.y-=v*(2.61+.62*cos(tau*60*u))
        p+=Vector((sin(tau*u),0,cos(tau*u)))*v*(.86+.58*sin(tau*60*u))
        return p,plum.lerp(black,.5+.46*sin(tau*60*u))
    lace.surface(384,6,edge,True,True)
    for i in range(12):
        t=i/12
        for sign in (-1,1):
            gilt.sweep([canopy(t,j/24,sign*.134)[0] for j in range(25)],gold,.142,steps=32,n=6)
        tip=canopy(t,1)[0]
        gilt.ellipsoid(tip,(.48,.76,.48),gold,n=8,m=4)
        gilt.sweep([(0,51.61,0),canopy(t,.51,-.14)[0]],bronze,.16,steps=12,n=5)
    for t in (1,.87,.82):
        gilt.sweep([canopy(i/216,t,.197)[0] for i in range(217)],gold,.12,steps=216,n=5)
    lathe(gilt,[(.15,-3+60), (2.91,60), (1.57,61),(.89,62.32),(.03,65.41)],gold,20,14)

def familiar():
    prop('Mallow')
    fur=region('FamiliarFur','Kitten','Mallow','fabric')
    silk=region('FamiliarCollar','Kitten','Mallow','satin')
    goldwork=region('FamiliarMedal','Kitten','Mallow','metal')
    coat=hexcolor(0xffeee3);shade=hexcolor(0xd1a8b5);tip=hexcolor(0x47314d)
    fur.ellipsoid((0,6.46,-1.1),(6.42,7.14,5.82),coat,n=29,m=18)
    fur.ellipsoid((0,4.76,3.11),(3.87,4.42,2.14),snow,n=21,m=13)
    for s,side in [(1,'L'),(-1,'R')]:
        paw=joint('Paw.'+side,'Mallow',(s*4.34,8.48,2.17),(s*3.15,1.21,5.34))
        fur.bind=paw
        fur.ellipsoid((s*3.47,5.14,4.02),(1.89,4.46,2.05),coat,(-.41,.03,-.21*s),n=18,m=11)
        fur.ellipsoid((s*3.39,1.34,5.18),(2.12,1.57,2.32),tip,n=19,m=12)
        fur.bind='Mallow'
        fur.ellipsoid((s*5.01,2.88,-1.07),(2.79,3.64,4.66),shade,n=21,m=10)
    path=[(0,4.4,-5.4),(5.2,3.9,-8.77),(9.05,5.6,-7.42),(11.51,9,-4.66),(11.2,14.18,-4.31),(9.45,15.77,-4.51)]
    base=joint('KitTail','Mallow',path[0],path[3])
    end=joint('KitTailEnd',base,path[3],path[5])
    fur.bind=lambda p:weights([(8,base),(11,end)],p.y)
    fur.sweep(path,tip,lambda t:1.55*sin(.11+t*2.99)**.41,paint=lambda a,t,q:shade.lerp(tip,smooth((t-.43)/.28)),n=12,steps=35)
    fur.ellipsoid(path[-1],(.84,.89,.86),tip,n=13,m=8)
    lathe(silk,[(5.53,8.22),(5.94,9.24),(5.66,10.36)],burgundy,32,8)
    goldwork.ellipsoid((0,8.41,5.83),(1.36,1.47,1.11),gold,n=12,m=8)
    neck=joint('KitHead','Mallow',(0,10,0),(0,16,0))
    face=region('KitExpression','Kitten',neck,'ink')
    fur.bind=neck
    fur.ellipsoid((0,15.07,.72),(8.46,7.03,7.36),coat,n=35,m=22)
    for s,side in [(1,'L'),(-1,'R')]:
        ear=joint('KitEar.'+side,neck,(s*4.87,19.01,0),(s*7.34,24.73,0))
        fur.bind=ear
        fur.bands([(17.31,3.07,2.36,s*4.86,1.02),(20.87,3.14,2.19,s*5.37,.96),
            (24.17,1.24,1.12,s*7.46,.08),(25.47,.08,.08,s*8.14,-.38)],tip,19,10)
        fur.ellipsoid((s*6.1,21.08,2.68),(1.06,2.32,.45),rose,(.19,.06,-s*.45),n=14,m=8)
        fur.bind=neck
        fur.ellipsoid((s*4.41,13.19,6.79),(1.36,.63,.24),rose,(0,s*.57,.13),n=15,m=8)
        eye=joint('KitEye.'+side,neck,(s*3.3,15.11,7.61),(s*3.3,16.56,7.6))
        face.bind=eye
        face.ellipsoid((s*3.32,15.16,7.61),(1.12,1.53,.61),onyx,(.03,s*.37,.04),n=19,m=12)
        face.ellipsoid((s*3.26,14.63,8.09),(.67,.54,.23),gold,(0,s*.34,0),n=15,m=7)
        face.ellipsoid((s*3.28-.31,15.58,8.18),(.39,.42,.18),snow,n=11,m=7)
        face.bind=neck
        face.sweep([(0,13.41,7.93),(s*.67,12.86,7.77),(s*1.29,13.21,7.72)],tip,.106,steps=12,n=5)
        for k in (0,1):face.sweep([(s*5.01,13.22+k*.33,6.53),(s*7.04,13.41+k*.62,6.08),(s*9.91,12.92+k*1.41,5.34)],tip,.058,steps=11,n=5)
    face.ellipsoid((0,13.67,7.91),(.64,.42,.38),tip,n=8,m=4)

def invitation():
    prop('Letter')
    envelope=region('Vellum','Post','Letter','fabric')
    seal=region('SealingWax','Post','Letter','ruby')
    pen=region('Lettering','Post','Letter','metal')
    tablet(envelope,(0,0,0),(22.46,13.75,.41),paper,.3,4)
    def panel(u,v):
        x=(u-.5)*22.22
        y=6.57-v*(1-abs(u*2-1))*9.32
        return (x,y,.29+v*.154),ivory.lerp(pearl,v)
    envelope.surface(34,8,panel,False,True)
    for s in (-1,1):
        pen.sweep([(11.21*s,6.74,.44),(0,-2.8,.47)],bronze,.074,steps=24,n=5)
        pen.sweep([(11.21*s,-6.69,.44),(3.57*s,-.17,.41)],bronze,.059,steps=24,n=5)
    seal.ellipsoid((0,-2.01,.57),(2.18,2.21,.45),burgundy,n=24,m=10)
    crescent(pen,(0,-2.01,1.03),1.35,.15,gold)
    hoop(pen,0,-2.01,.998,1.97,1.99,.081,gold)
    for i in range(6):
        x=-9.34+i*.31
        pen.sweep([(x,4.46-i*1.91,-.36),(x+11.77+i%3*2,4.48-i*1.91,-.36)],darkgold,.083,steps=10,n=5)

def watch():
    prop('Pocket')
    shell=region('Timepiece','Time','Pocket','metal')
    face=region('MidnightDial','Time','Pocket','ink')
    shell.ellipsoid((0,0,0),(6.39,6.32,1.35),darkgold,n=40,m=17)
    face.ellipsoid((0,0,.91),(5.86,5.86,.77),indigo,n=43,m=15)
    for r in (6.19,5.59):hoop(shell,0,0,1.09,r,r,.25,gold)
    hoop(shell,0,7,0,1.31,1.39,.244,gold)
    for k in range(60):
        a=tau*k/60
        radius=5.39
        p=lambda r:(r*sin(a),r*cos(a),1.77)
        face.sweep([p(radius),p(4.44 if k%5==0 else 5.12)],sun,.091 if k%5==0 else .056,n=5,steps=3)
    for j,key in enumerate(['Minute','Hour']):
        hand=joint(key,'Pocket',(0,0,1.92),(0,4.67,1.92))
        shell.bind=hand
        shell.sweep([(0,-.86,1.92+.19*j),(0,2,1.92+.19*j),(0,4.89-1.42*j,1.92+.19*j)],gold if j else pearl,
            lambda t:.03+.27*sin(pi*t),steps=14,n=7)
    shell.bind='Pocket'
    shell.ellipsoid((0,0,2.11),(.44,.44,.33),gold,n=12,m=6)
    for i in range(8):hoop(shell,0,8.62+i*.79,0,.28+.13*(i%2),.59,.088,gold)
def create():
    tea();controller();parasol();familiar();invitation();watch()

