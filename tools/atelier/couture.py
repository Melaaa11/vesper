from sculpt import *

black=hexcolor(0x211c2c)
charcoal=hexcolor(0x3e3042)
plum=hexcolor(0x422337)
damson=hexcolor(0x5c1834)
burgundy=hexcolor(0x9b1236)
red=hexcolor(0xd41b48)
ruby=hexcolor(0xeb2850)
pale=hexcolor(0xf5dfdc)
snow=hexcolor(0xfff0e2)
floss=hexcolor(0xf6c29d)
gold=hexcolor(0xe4ab6e)
darkgold=hexcolor(0xa9714a)
panels=16

def torso(p):
    return weights([(94,'Hips'),(103,'Spine'),(117,'Chest')],p[1])

def brooch(p,r,h,bone,face=1):
    x,y,z=p
    frame=region('Goldsmith','Dress',bone,'metal')
    stone=region('Jewels','Dress',bone,'ruby')
    def edge(a,b):
        return (x+sin(a*tau)*(r+.11*r*cos(b*tau)),y+cos(a*tau)*(h+.11*r*cos(b*tau)),
                z+face*r*(.28+.104*sin(b*tau))),gold
    frame.surface(24,7,edge)
    frame.ellipsoid(p,(r,h,r*.38),darkgold,n=16,m=8)
    stone.ellipsoid((x,y,z+.27*r*face),(r*.85,h*.89,r*.57),red,n=10,m=6)
    if r>1:
        for i in range(12):
            a=tau*i/12
            frame.ellipsoid((x+1.14*r*sin(a),y+1.12*h*cos(a),z+.21*r*face),(.21,.21,.21),floss,n=8,m=5)

def bow(center,r,bone,face=1,tails=1):
    x,y,z=center
    fabric=region('VelvetBows','Dress',bone,'satin')
    stitch=region('RibbonEdges','Dress',bone,'satin')
    for s in (-1,1):
        def p(a,b,c):
            return Vector((x+s*r*a,y+r*b,z+face*r*c))
        def loop(u,v):
            angle=tau*u
            k=sin(angle)*.48+.55
            offset=(v-.5)*(.21+.55*k)
            c=.1+.19*cos(angle)+.075*sin(v*4*pi+.36)*(.52+k)
            q=p(k,.19*k+offset+.06*sin(angle*2),c)
            return q,burgundy.lerp(ruby,clamp(.24+.43*cos(angle)+.16*sin(v*4*pi)))
        fabric.surface(34,12,loop,True,s*face>0)
        for t in (0,1):
            stitch.sweep([loop(i/24,t)[0] for i in range(25)],red,.042,steps=28,n=5)
        if tails:
            dynamic=(y>117 or 82<y<94)
            if dynamic:
                name=('Cravat' if y>117 else 'TrainTie' if face<0 else 'WaistTie.'+('L' if x>0 else 'R'))+'.'+('L' if s>0 else 'R')
                anchor='Chest' if y>117 else 'Hips'
                joint(name,anchor,(x,y,z),(x+s*r*.47,y-1.6*r*tails,z+face*r*.44))
                def tie(q):
                    if y>117:return weights([(y-5,name),(y,'Chest')],q.y)
                    f=smooth((y-q.y)/6.7)
                    base=bone(q)
                    if isinstance(base,str):base={base:1}
                    # Keep at most four joint influences in the exported GLB.
                    base=sorted(base.items(),key=lambda item:-item[1])[:3]
                    total=sum(k for _,k in base)
                    return {name:f,**{key:(1-f)*val/total for key,val in base}}
                fabric.bind=tie
            def trail(u,v):
                t=v*tails
                k=.125+.34*t+.12*sin(t*pi)
                amount=.08+.27*t+.12*sin(t*4.6)
                if y>117:amount=.09+.91*t-.16*t*t
                if y<15:amount=.08+.15*t
                xx=k+(u-.5)*(.31-.061*t)
                yy=-.038-1.59*t+.103*u*v
                q=p(xx,yy,amount+.02*sin(u*7))
                if 82<y<94:
                    k=smooth(v*7)
                    height=clamp((92-q.y)/18.8)
                    radius=13.72+height*(16.16+(1-height)*2.48)+min(5.5,max(0,73.2-q.y)*.71)
                    q.x+=k*(.46*sin(v*6)+.13*x*(92-q.y)/9)
                    zedge=.795*sqrt(max(0,(radius+2.24+.64*sin(v*6.4))**2-q.x*q.x))
                    q.z=mix(q.z,face*(zedge+.38*sin(u*4*pi))-.48,k)
                return q,burgundy.lerp(red,.42+.3*cos(u*tau))
            fabric.surface(7,22,trail,False,s*face>0)
            fabric.bind=bone
    fabric.ellipsoid((x,y,z+.19*r*face),(.225*r,.24*r,.17*r),red,(.18,.03,.13))
    brooch((x,y,z+.33*r*face),r*.167,r*.22,bone,face)

def corset():
    body=region('TailoredVelvet','Dress',torso,'fabric')
    trim=region('Cord','Dress',torso,'satin')
    needle=region('GiltThread','Dress',torso,'metal')
    silk=region('Shirt','Dress',torso,'fabric')
    profile=[
      (87.8,15.17,10.02,0,-.7),(91,14.23,9.96,0,-.54),(95.06,12.27,8.52,0,-.17),
      (99.25,10.94,7.97,0,.01),(103.44,11.38,8.53,0,.12),(108.44,12.73,9.15,0,.38),
      (112.53,14.44,10.21,0,.65),(116.4,15.13,10.54,0,.68),(119.5,15.64,9.93,0,.03),
      (122.6,15.17,8.76,0,-.48),(124.9,12.52,7.32,0,-.59),(126.13,9.45,6.54,0,-.73),
      (128.22,5.61,4.92,0,-.48)]
    data=[np.array(p) for p in profile]
    def shell(u,v,offset=0):
        a=u*tau
        y,w,d,_,z=interpolate(data,v)
        top=clamp((v-.52)*2.12)
        bottom=(1-v)**6
        y+=bottom*(4.17*sin(a)**2-1.12*cos(a*4))
        x=w*sin(a)
        zz=d*cos(a)
        dart=.23*(.5+.5*cos(a*10))
        zz+=(dart+.19*sin(a*2)**2)*(1-top)
        x+=sin(a)*(.24*sin(9*a+v*1.6)+offset)
        zz+=offset*cos(a)
        light=.16+.18*sin(3*a+v)+.16*cos(8*a)+.14*top
        c=black.lerp(charcoal,clamp(light,0,1))
        if v>.753:c=charcoal.lerp(plum,.32)
        return Vector((x,y,z+zz)),c
    body.surface(118,76,shell)
    # Darts wrap around both the front and back and terminate flush with the pointed waist.
    for s in [-1,1]:
        for ang in [.25,.63,1.08,1.82,2.38,2.82]:
            start=.015
            end=.683 if ang<1.6 else .81
            pts=[shell(s*(ang+.03*sin(k*pi/24))/tau,mix(start,end,k/24),.094)[0] for k in range(25)]
            trim.sweep(pts,plum,.127,steps=31,n=7)
            if ang in [.63,2.82]:
                needle.sweep(pts,darkgold,.054,steps=30,n=5)
        for j in range(6):
            pos=shell(s*.328/tau,.241+j*.074,.15)[0]
            needle.ellipsoid(pos,(.465,.473,.267),gold,(0,s*.33,0),n=14,m=7)
            trim.ellipsoid(pos+Vector((0,.01,.17)),(.24,.24,.13),plum,(0,s*.38,0),n=8,m=5)
        for k in range(6):
            a=.21+k*.066
            pts=[shell((pi+s*.186)/tau,a,.18)[0],shell(.5,a+.028,.27)[0],shell((pi-s*.186)/tau,a+.066,.18)[0]]
            trim.sweep(pts,burgundy,.13,steps=9,n=6)
        for off in [.008,.027]:
            pts=[shell(s*.5*k/64,off,.14)[0] for k in range(65)]
            needle.sweep(pts,gold,.086,steps=80,n=5)
    def inset(u,v):
        a=(u-.5)*2*(.035+.62*v**.72)
        along=.61+.37*v
        p,c=shell(a/tau,along,.172+.17*sin(tau*u*6)*v)
        return p,black.lerp(plum,.32+.24*sin(u*8*pi))
    silk.surface(74,35,inset,False)
    for s in (0,1):
        trim.sweep([inset(s,i/22)[0] for i in range(23)],black,.34,steps=32)
        for j in range(15):
            p=inset(s,.32+j*.041)[0]
            silk.ellipsoid(p,(.64,.86,.46),pale,(.08,0,(s-.5)*.8),n=10,m=6)
    silk.bands([(126.4,6.3,5.53,0,-.19),(127.6,5.36,5.1,0,-.15),(129.33,5.17,4.92,0,-.12),
                (131.11,5.49,5.29,0,-.12)],black,n=54,m=12)
    def frill(u,t):
        a=u*tau
        ripple=sin(a*20)*t
        r=5.44+1.11*t+.55*ripple
        return (r*sin(a),130.9+1.87*t+.38*ripple,r*.89*cos(a)-.13),snow.lerp(pale,.52+.45*ripple)
    silk.surface(200,9,frill)
    trim.bands([(127.99,5.49,5.08,0,-.09),(129.57,5.4,5.11,0,-.09)],burgundy,n=48,m=5)
    bow((0,125.99,7.34),6.89,'Chest',tails=1.36)
    brooch((0,125.94,9.61),1.81,2.55,'Chest')

def gown():
    for k in range(panels):
        a=tau*k/panels
        at=lambda r,h:(sin(a)*r,h,cos(a)*r*.77)
        joint('Pleat.'+str(k),'Hips',at(13,93.1),at(22,79))
        joint('Flounce.'+str(k),'Pleat.'+str(k),at(22,79),at(32,59))
    def skin(p):
        t=(atan2(p.x,p.z*1.26)/tau%1)*panels
        i=int(t)
        f=t-i
        lower=smooth((84-p.y)/11)
        h=smooth((p.y-84.5)/7)
        if h>0:
            return {'Hips':h,'Pleat.'+str(i): (1-h)*(1-f),'Pleat.'+str((i+1)%panels):(1-h)*f}
        return {'Pleat.'+str(i):(1-lower)*(1-f),'Pleat.'+str((i+1)%panels):(1-lower)*f,
            'Flounce.'+str(i):lower*(1-f),'Flounce.'+str((i+1)%panels):lower*f}
    def layer(name,y1,y2,r1,r2,base,shade,ripple,scallop,lift,edge):
        piece=region(name,'Dress',skin,'fabric')
        def surf(u,v,d=0):
            a=u*tau
            t=1-v
            f=sin(14*a+.41*t)+.21*sin(28*a+.65*t)
            lace=sin(42*a+t*.74)
            movement=(.15+.85*t)
            rad=mix(r1,r2,t)+t*(1-t)*2.48
            radius=rad+(.63+1.13*t)*f+ripple*lace*movement+d
            h=mix(y1,y2,t)+movement**3*(.61*f+scallop*cos(a*7)+lift*cos(a)+ripple*.36*lace)
            c=shade.lerp(base,clamp(.56+.36*f+.15*lace*ripple+.07*v))
            return Vector((radius*sin(a),h,.795*radius*cos(a)-.48)),c
        piece.surface(336,28,surf)
        if edge:
            lace=region(name+'Trim','Dress',skin,'satin')
            for pos,width in [(.014,.019),(.086,.009)]:
                lace.surface(336,2,lambda u,v:(surf(u,pos+width*v,.091)[0],edge))
        if name=='Peplum':
            lining=region('LaceScallops','Dress',skin,'fabric')
            def cut(u,v):
                yt=mix(-.11,.018,v)+.026*cos(42*tau*u)*(1-v)
                p,_=surf(u,yt,.24+1.28*(1-v)+.29*sin(42*tau*u)*(1-v))
                p.y-=.26*sin(pi*v)
                return p,pale.lerp(snow,.5+.49*cos(42*tau*u))
            lining.surface(420,11,cut)
            needle=region('Embroidery','Dress',skin,'metal')
            for k in range(42):
                a=k/42
                xy=[(-.008,.09),(0,.159),(.008,.09),(0,.03),(-.008,.09)]
                needle.sweep([surf(a+dx,v,.145)[0] for dx,v in xy],darkgold,.067,steps=13,n=5)
    layer('Foundation',91,61.78,12.36,27.56,black,plum,.12,.44,1.52,None)
    layer('IvoryPetticoat',71,58.74,23.01,30.73,pale,hexcolor(0xa77b90),1.17,.82,1.44,snow)
    layer('WineLining',89,60.9,13.13,31.68,burgundy,damson,.37,.76,1.41,red)
    layer('KnifePleats',91,63.31,13.49,31.61,charcoal,black,.61,.8,1.43,damson)
    layer('SecondFlounce',78,67.48,24.3,31.87,plum,black,.65,1.03,1.81,burgundy)
    layer('Peplum',92,73.2,13.72,29.88,charcoal,black,.26,1.68,1.97,gold)
    for s in [-1,1]:
        bow((13.26*s,89.3,8.67),5.79,skin,tails=1.63)
        metal=region('Chains','Dress',skin,'metal')
        for k in range(2):
            def necklace(t):
                a=.9+1.39*t
                y=89-(7.6+3.01*k)*sin(pi*t)
                r=19.25+.98*(89-y)+.81*sin(a*14)
                return (s*sin(a)*r,y,.78*cos(a)*r)
            metal.sweep([necklace(i/42) for i in range(43)],gold,.082,steps=57,n=6)
            for i in range(19):
                metal.ellipsoid(necklace(i/18),(.18,.18,.18),gold,n=8,m=5)
    bow((0,91.74,-11.72),10.78,skin,-1,1.57)

def create():
    corset()
    gown()

