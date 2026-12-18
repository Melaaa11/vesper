"""Ribbon roses, lace collars and pearl drops, skinned to the head and pendant joints."""
from sculpt import *
from couture import snow,pale,burgundy,damson,black,red,ruby,darkgold,gold,plum
rosewhite=hexcolor(0xffe6e1)
flame=hexcolor(0xf76986)
raspberry=hexcolor(0xb80746)
wine=hexcolor(0x63142e)
shell=hexcolor(0xfffbef)

def rosette(base,size,bone,shades):
    hair=bone=='Head'
    petals=region('Rosarium' if hair else 'ChestRose','Roses' if hair else 'Brooches',bone,'satin')
    speck=region('Raindrops' if hair else 'ChestSparks','Roses' if hair else 'Brooches',bone,'metal')
    deep,mid,tip=shades
    # A spiral of broad, slightly furled petals. One edge is tucked under its neighbour.
    for i in range(14):
        turn=i/13
        def blade(u,v):
            open=sin(pi*u)**.64
            theta=2.39996*i+(u-.5)*(1.43+2.01*turn)+.38*v
            spread=(1.03-.81*turn)*(.63+.39*open)
            radi=spread*(.456+.54*v)+.072*sin(v*pi)-.08*(1-open)*v*v
            depth=.14+.36*turn+(.32+.26*turn)*v*(.54+.46*open)-.076*sin(7.13*u+.34*i)*v**3
            q=Vector((cos(theta)*radi,sin(theta)*radi,depth))
            c=deep.lerp(mid,clamp(.171+v*.78+.12*cos(5.43*u+i)))
            c=c.lerp(tip,.64*smooth((v-.74)*4.2))
            return base+size*q,c
        petals.surface(16,7,blade,False)
    speck.ellipsoid(base+Vector((0,0,size*.94)),(.102*size,.117*size,.15*size),gold,n=12,m=7)

def garden(s,side):
    def at(x,y,z=0):return Vector((s*(13.43+x),153.91+y,7.77-.234*x+z))
    base='Head'
    blackSilk=region('LacquerBows','Roses',base,'satin')
    trim=region('DamaskEdges','Roses',base,'metal')
    ivory=region('Organza','Roses',base,'fabric')
    garnet=region('Dew','Roses',base,'ruby')
    # A pleated lace rosette following the curve of the temple.
    def lace(u,v):
        a=u*tau
        radius=(1.06+1.273*v+.11*sin(a*16)+.28*v*cos(8*a))
        x=sin(a)*radius;y=cos(a)*radius*1.08
        z=.062+.29*sin(16*a+.11*v)+.125*v
        return at(x,y,z),pale.lerp(shell,.4+.4*cos(16*a))
    ivory.surface(144,9,lace)
    # Tiny satin loops and gold embroidery, set in front of the matching ruby pin.
    for ith,alpha in enumerate([.67,-.51]):
        def loom(t,v):
            a=t*tau;arc=.52+.48*sin(a)
            x=4.64*arc+.23*sin(2*a)
            y=(v-.5)*(.84+1.56*arc)+.1*sin(3*a)
            return at(.09+x*cos(alpha)-y*sin(alpha),x*sin(alpha)+y*cos(alpha),
                -.34+.76*cos(a)+.21*sin(10.03*v)),plum.lerp(black,.56+.42*cos(a-1))
        blackSilk.surface(40,13,loom)
        for v in (.125,.875):
            trim.sweep([loom(i/33,v)[0] for i in range(34)],darkgold,.057,n=6,steps=40)
    rosette(at(.026,.08,.28),1.94,base,(wine,raspberry,flame))
    rosette(at(1.877,.97,.271),.894,base,(damson,flame,rosewhite))
    for k in range(4):
        a=1.026+k*.37
        trim.ellipsoid(at(2.037*sin(a),2.217*cos(a),.62),(.196,.219,.182),rosewhite,n=12,m=7)
    bead='Pendant.'+side
    trim.bind=ivory.bind=garnet.bind=bead
    for i in range(6):
        x=.689+.065*i
        pt=at(x,-1.69-i*.532,.459)
        ivory.ellipsoid(pt,(.196,.25,.193),shell,n=10,m=7)
    x=1.08
    trim.sweep([at(x+sin(i*tau/32)*.896,-6.027+cos(i*tau/32)*1.46,.473)
      for i in range(33)],gold,.076,n=7,steps=36)
    garnet.ellipsoid(at(x,-6.053,.52),(.622,1.22,.39),ruby,n=7,m=3)
    trim.ellipsoid(at(x,-7.76,.47),(.19,.297,.21),gold,n=11,m=7)
    ivory.ellipsoid(at(x,-8.224,.47),(.286,.397,.291),shell,n=12,m=8)

def collar():
    # A scalloped Valenciennes edging and two draped strands of seed pearls.
    lace=region('OrganzaTie','Brooches','Chest','fabric')
    chain=region('GownLinks','Brooches','Chest','metal')
    def edge(u,v):
        a=tau*u
        k=sin(24*a)
        r=4.59+.87*v+.153*k
        q=Vector((r*sin(a),129.83+v*(.846+.239*sin(12*a)**2)+.18*k,-.47+r*.94*cos(a)))
        return q,pale.lerp(shell,.52+.31*k)
    lace.surface(196,6,edge)
    for s in (-1,1):
        for i in range(2):
            def arc(t):
                return Vector((s*(2.63+t*9.67),123.57+1.04*t-(2.56+i*.914)*sin(t*pi),
                   9.91-.58*t-2.94*t*t+.36*i+.33*sin(t*pi)))
            chain.sweep([arc(k/24) for k in range(25)],gold,.045,n=6,steps=34)
            count=14+2*i
            for j in range(count):
                t=(j+.5)/count
                r=.132+.112*sin(pi*t)
                lace.ellipsoid(arc(t),(r,r,r),shell,n=9,m=6)
        rosette(Vector((s*11.997,124.218,6.108)),1.294,'Chest',(damson,raspberry,flame))

def create():
    for s,side in [(1,'L'),(-1,'R')]:garden(s,side)
    collar()

