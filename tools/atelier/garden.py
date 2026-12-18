"""A tied bouquet and three rigged swallowtails for the spring scenes."""
from sculpt import *
from theatre import prop,pearl
from posy import raspberry,wine,flame,shell,rosewhite
from couture import snow,burgundy,damson,black,red,ruby,darkgold,gold,plum
jade=hexcolor(0x1e4b46)
mint=hexcolor(0x70b894)
shellpink=hexcolor(0xff9aae)
melon=hexcolor(0xff6761)
def bouquet():
    prop('Bouquet')
    roses=region('GardenRoses','Florist','Bouquet','satin')
    green=region('BayLeaves','Florist','Bouquet','fabric')
    silk=region('SatinWrap','Florist','Bouquet','satin')
    gilt=region('TiedCord','Florist','Bouquet','metal')
    # The arrangement is a shallow sphere. Each corolla points along its own radius.
    def rose(base,size,facing,tone,k):
        rot=Vector((0,0,1)).rotation_difference(Vector(facing).normalized())
        shadow,bud,rim=tone
        for i in range(13):
            t=i/12
            def petal(u,v):
                breadth=sin(pi*u)**.66
                a=i*2.39996323+.73*k+(u-.5)*(1.26+2.34*t)+.43*v
                radius=(1.03-.867*t)*(.61+.39*breadth)*(.399+.601*v)+.051*sin(4.66*v)
                height=.03+.337*t+(.32+.43*t)*v*(.54+.46*breadth)-.09*sin(8.7*u-.84*i)*v**3
                p=Vector((cos(a)*radius,sin(a)*radius,height))
                c=shadow.lerp(bud,clamp(.19+.757*v+.084*cos(4.6*u+i)))
                c=c.lerp(rim,.77*smooth((v-.712)*3.54))
                return base+rot@(p*size),c
            roses.surface(13,6,petal,False)
        green.ellipsoid(base-rot@Vector((0,0,.62)),(size*.72,size*.89,size*.64),jade,n=11,m=8)
        green.sweep([(cos(k*3.1)*1.99,-10.83+.73*sin(k),sin(k*3.1)*1.74),(cos(k*3.1)*.84,0,sin(k*3.1)*.79),base],jade,.386,n=7,steps=12)
    reds=(wine,raspberry,flame)
    ivory=(shellpink,rosewhite,shell)
    peaches=(burgundy,flame,rosewhite)
    rose(Vector((0,15.2,3.98)),4.21,(.05,.72,.74),reds,8)
    for k in range(7):
        a=k*tau/7+.22
        x,z=cos(a),sin(a)
        rose(Vector((x*7.12,12.57-2.94*z,z*6.66+1.23)),3.21+.53*sin(k*7.7),
          (x*.74,.82-.23*z,.55+.66*z),[peaches,ivory,reds,peaches,reds,ivory,reds][k],k)
    for i in range(17):
        a=i*tau/17
        def leaf(u,v):
            w=(u-.5)*3.59*sin(v*pi)**.63
            rho=6.2+v*(4.22+.79*cos(8*a))+.599*sin(3.14*u)
            height=6+v*(5.2+3.9*cos(i*4.52))-w*.27-2.9*sin(a)
            col=jade.lerp(mint,.147+.38*v+.34*(1-abs(u-.5)*2)**9)
            return Vector((rho*cos(a)-w*sin(a),height,rho*sin(a)+w*cos(a))),col
        green.surface(6,11,leaf,False)
        if i%2==0:
            end=Vector((11.59*cos(a),13.1-3.1*sin(a),10.84*sin(a)))
            green.sweep([(4*cos(a),4,4*sin(a)),end],mint,.09,n=5,steps=8)
            for k in range(5):
                p=end+Vector((.79*sin(k*2.31),k*.49-1.42,.51*cos(k*2.31)))
                silk.ellipsoid(p,(.351,.439,.36),pearl,n=7,m=5)
    def wrapper(u,v):
        a=u*tau
        y=-8.2+v*(16.46+2.8*sin(5*a)-1.81*sin(a))
        radius=2.14+.52*cos(11*a)+.083*y*y
        return Vector((radius*cos(a),y,radius*sin(a))),plum.lerp(damson,.27+.267*sin(a*11-.8))
    silk.surface(168,25,wrapper)
    for v in (.04,.97):
        gilt.sweep([wrapper(i/124,v)[0] for i in range(125)],gold,.073,steps=144,n=5)
    silk.bands([(-1.3,2.77,2.77,0,0),(.09,2.68,2.73,0,0),(1.72,2.99,2.95,0,0)],red,n=46,m=9)
    for side,s in [('L',1),('R',-1)]:
        def bow(u,v):
            a=tau*u
            r=.5-.5*cos(a)
            p=Vector((s*(.15+5.88*r),.71+1.13*r+(v-.5)*(.86+2.27*r),2.89+1.24*sin(a)+.21*sin(v*tau)))
            return p,burgundy.lerp(red,.64+.35*sin(a))
        silk.surface(40,8,bow)
        bone=joint('SilkEnd.'+side,'Bouquet',(s*.53,.29,3.66),(s*1.72,-6,3.76))
        silk.bind=gilt.bind=bone
        def tail(u,v):
            x=s*(.47+3.93*v+1.29*sin(v*6.02))+(u-.5)*(1.33+1.06*v)
            y=-v*(10.61+s*1.37)-(1-sin(pi*u))*v**6
            return Vector((x,y,3.89+.88*sin(v*9.3)+.21*cos(u*pi))),red.lerp(raspberry,.46+.32*cos(v*9))
        silk.surface(9,24,tail,False)
        for u in (.11,.9):gilt.sweep([tail(u,k/20)[0] for k in range(21)],gold,.043,n=5,steps=23)
        silk.bind=gilt.bind='Bouquet'
    gilt.ellipsoid((0,.14,4.27),(1.32,1.51,.71),gold,n=12,m=7)
    roses.ellipsoid((0,.14,4.82),(1.09,1.31,.41),ruby,n=7,m=4)

def moth(number,shade,tip):
    idx=str(number)
    core='Faerie'+idx
    prop(core)
    silk=region('Enamel','Lanterns',core,'satin')
    edge=region('MothVeins','Lanterns',core,'metal')
    silk.ellipsoid((0,0,0),(.41,2.48,.38),wine,n=12,m=10)
    edge.ellipsoid((0,1.8,.07),(.47,.59,.43),gold,n=10,m=7)
    for side,s in [('L',1),('R',-1)]:
        edge.bind=core
        edge.sweep([(0,2,.07),(s*.41,2.88,.18),(s*1.35,3.21,.2)],gold,.054,n=5,steps=8)
        edge.ellipsoid((s*1.33,3.23,.2),(.194,.219,.157),pearl,n=7,m=5)
        bone=joint('Fritillary'+idx+'.'+side,core,(s*.18,.1,0),(s*4,.1,0))
        edge.bind=silk.bind=bone
        for lower in (True,False):
            def wing(u,v):
                w=sin(pi*u)
                if lower:
                    y=-.52-(2.56+2.21*w**.5)*v+.61*u
                    x=.16+v*(1.71+2.33*u+1.29*w**.47)
                    y-=v**9*2.34*exp(-((u-.22)*11)**2)
                else:
                    y=.38+v*(1.11+4.41*u-.51*sin(6.87*u))
                    x=.05+v*(3.46+2.88*u+1.81*w**.46)
                z=.169*sin(7*u)*v+.371*v*v+.13*lower
                fill=shade.lerp(tip,.14+.86*smooth(v-.02))
                fill=wine.lerp(fill,smooth(v*3.9)*smooth((1-v)*6.81))
                return Vector((s*x,y,z)),fill
            silk.surface(44,14,wing,False)
            for v in (.93,):
                edge.sweep([wing(k/36,v)[0] for k in range(37)],gold,.046,n=5,steps=38)
            for j in range(5):
                u=j*.25
                edge.sweep([wing(u,v*.083)[0] for v in range(13)],darkgold,.04,n=5,steps=14)
                dot=wing(.084+j*.208,.78)[0]
                edge.ellipsoid(dot,(.178,.224,.167),shell,n=7,m=5)
            p=wing(.47,.54)[0]
            silk.ellipsoid(p,(.592,.629,.234),damson,n=12,m=9)
            edge.ellipsoid(p,(.326,.391,.292),pearl,n=9,m=7)

def create():
    bouquet()
    for i,c in enumerate([(raspberry,shellpink),(hexcolor(0x7625c2),hexcolor(0xa6e5ff)),(melon,pearl)]):
        moth(i,*c)

