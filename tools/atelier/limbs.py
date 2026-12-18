from sculpt import *
from couture import black,plum,gold,snow,pale,charcoal,damson,burgundy,red,bow,brooch

skin=hexcolor(0xffe3d8)
skin_shade=hexcolor(0xe89998)
patent=hexcolor(0x251a2a)

def hand(s,side):
    wrist='Hand.'+side
    joint(wrist,'Forearm.'+side,(s*27.77,78.8,11.3),(s*28.62,71.88,13.43))
    def p(x,y,z):
        return Vector((s*(28.62+x),y,13.43+z))
    palm=region('Palm.'+side,'Hands',wrist,'skin')
    def form(q,a,t):
        shade=.124+.132*cos(a*3)+.217*exp(-((q.y-71.76)/.72)**2)+.113*exp(-((q.y-76.23)/.517)**2)
        return q,skin.lerp(skin_shade,clamp(shade))
    # Spread wrist torsion into the forearm instead of letting the end of
    # a rigid hand protrude through the cuff when the palm turns over.
    forearm='Forearm.'+side
    palm.bind=lambda p: weights([(76.81,wrist),(80.58,forearm)],p.y)
    palm.bands([(70.92,1.21,.68,s*28.71,13.7),(71.68,2.38,1.02,s*28.62,13.71),
        (73.05,2.92,1.41,s*28.49,13.33),(74.61,2.79,1.63,s*28.36,12.88),
        (76.12,2.37,1.71,s*28.11,12.26),(78.54,2.17,1.83,s*27.77,11.36),
        (80.41,2.31,2.09,s*27.27,10.54),(82.12,2.55,2.24,s*26.73,9.83),
        (85.62,2.62,2.47,s*25.65,8.29)],skin,n=48,m=44,modify=form)
    for k,(dx,length,r) in enumerate([(-1.94,5.86,.706),(-.555,6.58,.722),(.82,6.19,.686),(2.09,4.69,.583)]):
        lean=(k-1.42)*.34
        dip=.43*(k-1.33)
        rest=72.57-.32*k
        points=[p(dx*.91,rest,-.18),p(dx+.13,rest-length*.38,.44),
            p(dx+.14+lean*.57,rest-length*.7,.34-.25*k),
            p(dx+lean,rest-length+.12*k,-.22-.49*k)]
        digits=[]
        for i in range(3):
            digits.append(joint('Finger.'+side+'.'+str(k)+'.'+str(i),wrist if i==0 else digits[-1],points[i],points[i+1]))
        levels=[(points[3].y+.79,digits[2]),(points[2].y+.44,digits[1]),(points[1].y+.29,digits[0]),(points[0].y+.21,wrist)]
        fingers=region('Fingers.'+side,'Hands',lambda q:weights(levels,q[1]),'skin')
        def ridges(a,t,q):
            knuckle=exp(-((t-.36)/.109)**2)+.63*exp(-((t-.69)/.078)**2)
            line=exp(-((t-.384)/.019)**2)+exp(-((t-.702)/.019)**2)
            return skin.lerp(skin_shade,clamp(.104+.153*t+.101*sin(2*a)+.17*knuckle+.169*line+.041*k))
        fingers.sweep(points,skin,lambda t:r*(1.04-.347*t+.059*sin(t*pi*3)),lambda t:r*(.993-.28*t+.038*sin(3*t*pi)),steps=39,n=21,paint=ridges)
        fingers.ellipsoid(points[-1],(r*.69,r*.72,r*.73),skin.lerp(skin_shade,.3),n=16,m=11)
        nail=region('GarnetNails.'+side,'Hands',digits[-1],'ruby')
        tip=points[-1]+Vector((0,.299,.487+.094*k))
        nail.ellipsoid(tip,(r*.386,r*.711,.102),hexcolor(0xc95a78),(.32+.094*k,0,s*lean*.18),n=16,m=9)
        nail.ellipsoid(tip+Vector((-.069,.026,.097)),(r*.086,r*.229,.033),hexcolor(0xffc7cf),(.32+.094*k,0,s*lean*.18),n=9,m=6)
    a=p(-1.92,75,.09)
    b=p(-3.16,72.93,-.33)
    c=p(-3.69,70.71,-1.23)
    joint('Thumb.'+side,wrist,a,b)
    joint('ThumbTip.'+side,'Thumb.'+side,b,c)
    palm.bind=lambda q:weights([(71.24,'ThumbTip.'+side),(73.34,'Thumb.'+side),(75.19,wrist)],q[1])
    palm.sweep([a,b,c],skin,lambda t:1.44-.783*t,steps=20,n=18,paint=lambda a,t,q:skin.lerp(skin_shade,.15+.219*t+.118*cos(a*2)))
    palm.ellipsoid(c,(.657,.661,.672),skin.lerp(skin_shade,.356),n=18,m=11)

def sleeve(s,side):
    shoulder=joint('Shoulder.'+side,'Chest',(s*5.4,123.4,0),(s*15.51,121.2,-.26))
    upper=joint('Arm.'+side,shoulder,(s*15.51,121.2,-.26),(s*21.57,98.91,2.37))
    lower=joint('Forearm.'+side,upper,(s*21.57,98.91,2.37),(s*27.77,78.8,11.3))
    def at(y):
        t=clamp((121.2-y)/22.29)
        f=clamp((98.91-y)/20.11,0,1.26)
        return (s*(15.51+t*6.06+f*6.2),-.26+2.63*t+8.93*f)
    def fill(rows):
        return [(y,w,d,*at(y)) for y,w,d in rows]
    def hinge(p):
        return weights([(95.3,lower),(102.14,upper),(120.16,upper),(126.42,shoulder)],p[1])
    body=region('Sleeve.'+side,'Dress',hinge,'fabric')
    def crease(p,a,t):
        k=sin(a*7-t*1.7)+.41*sin(a*12+t*4.3)
        f=exp(-((p.y-99.3)/5.3)**2)
        r=.29*k+.49*f*sin(p.y*1.6+a*2.7)
        p.x+=sin(a)*r
        p.z+=cos(a)*r
        return p,black.lerp(charcoal,.42+.25*k+.21*f*cos(p.y*1.7+a*2))
    body.bands(fill([(76,4.4,4.15),(81,4.47,4.1),(88,4.27,4.6),(93.6,4.8,4.75),
      (99,4.91,5.04),(104,4.84,5.04),(111,5.87,5.42),(115.5,5.33,5.32),
      (119.4,5.42,5.21),(122.61,4.56,4.76),(124.83,1.34,.99)]),black,74,72,crease)
    # Finish the sleeve opening as a lined annulus with a slim garnet welt.
    cuffVelvet=region('WristBand.'+side,'Dress',lower,'satin')
    cuffThread=region('WristCord.'+side,'Dress',lower,'metal')
    cuffVelvet.bands(fill([(76.33,1.66,1.61),(75.79,3.54,3.29),(75.81,4.52,4.31),
      (76.67,4.73,4.425),(77.31,4.692,4.427),(77.76,4.52,4.24),(78.09,3.8,3.78)]),damson,n=52,m=16)
    for h in (75.978,77.396):
        x,z=at(h)
        cuffThread.sweep([(x+4.691*sin(i*tau/44),h,z+4.473*cos(i*tau/44)) for i in range(45)],
          gold,.071,steps=49,n=6)
    puff=region('MoonSleeve.'+side,'Dress',hinge,'satin')
    puff.bands(fill([(108,5.62,5.52),(109.33,7.23,7.12),(111.42,8.48,8.63),(116,8.2,8.05),
        (120.1,7.75,7.83),(122.43,6.37,6.54),(124.12,4.7,4.18),(125.1,2.38,2.11),(125.3,.16,.19)]),
        plum,88,43,crease)
    cord=region('ShoulderBraid','Dress',hinge,'satin')
    cord.bands(fill([(106.3,5.86,5.67),(107.8,6.25,6.06),(109.07,7.57,7.29)]),damson,n=44,m=9)
    for h in (107.1,108.79):
        x,z=at(h)
        radius=6.21+(h-107.1)*.84
        cord.sweep([(x+radius*sin(tau*i/32),h,z+(radius-.08)*cos(tau*i/32)) for i in range(33)],red,.13,steps=40,n=6)
    wrist_fan=joint('Cuff.'+side,lower,(s*25.55,86.01,8.12),(s*28.62,74.62,12.98))
    def clapper(p):
        return weights([(78,wrist_fan),(87.91,lower)],p.y)
    fold=region('PagodaCuffs.'+side,'Dress',clapper,'fabric')
    # The slanted hem opens toward the hand. The inner lining and scallops fold with the sleeve.
    def cuff(u,v,add=0):
        a=u*tau
        y=77.51+14.25*v+(1-v)**3*(-3.43*s*sin(a)+1.72*cos(a))
        x,z=at(y)
        ridge=cos(a*9+v*1.37)
        rad=5.1+4.31*(1-v)**1.62+ridge*.58*(1-.89*v)+add
        return Vector((x+rad*sin(a),y,z+rad*cos(a))),black.lerp(charcoal,.3+.28*ridge)
    fold.surface(108,30,cuff)
    fold.surface(108,21,lambda u,v:(cuff(u,v,-.32)[0],damson),True,True)
    fold.surface(108,5,lambda u,v:(cuff(u,0,-.32*v)[0],burgundy))
    def lace(u,v):
        a=u*tau
        p,_=cuff(u,0,-.3)
        r=.68*sin(a*23+v)*(1-v)
        p.x+=r*sin(a)
        p.z+=r*cos(a)
        p.y-=1.73*(1-v)+r*.64
        return p,pale.lerp(snow,clamp(.56+.42*r))
    cuff_lace=region('LaceCuffs.'+side,'Dress',clapper,'fabric')
    cuff_lace.surface(230,12,lace)
    cuff_lace.surface(72,4,lambda u,v:(cuff(u,.65+.34*v,-2.14*(1-v))[0],black),True,True)
    for k in range(4):
        p=cuff(.04*s,.19+k*.189,.174)[0]
        brooch(p,.51,.55,clapper)
    cord.bind=clapper
    cord.sweep([cuff(i/48,.079,.13)[0] for i in range(49)],gold,.088,steps=69,n=5)
    hand(s,side)

def leg(s,side):
    x=s*7.26
    thigh=joint('UpperLeg.'+side,'Hips',(x,85.53,0),(s*6.19,45.55,1.41))
    knee=joint('LowerLeg.'+side,thigh,(s*6.19,45.55,1.41),(s*5.33,9.26,-.34))
    foot=joint('Foot.'+side,knee,(s*5.33,9.26,-.34),(s*6.02,4.79,10.83))
    joint('Toe.'+side,foot,(s*6.02,4.79,10.83),(s*6.83,4.02,14.07))
    def bind(p):
        return weights([(7.2,foot),(13,knee),(42.5,knee),(50,thigh)],p[1])
    tights=region('Stockings.'+side,'Boots',bind,'satin')
    def silk(p,a,t):
        light=clamp(.29+.36*cos(a-.29*s)+.21*exp(-(sin(a-.26*s)*3.1)**2)-.43*smooth((p.y-47)/17))
        return p,hexcolor(0x201624).lerp(hexcolor(0x64455a),light)
    tights.bands([(7,3.37,3.91,s*5.33,0),(10.1,3.12,3.59,s*5.33,-.36),(14.7,2.87,3.37,s*5.44,-.89),
        (21.16,3.57,4.09,s*5.62,-1.27),(29.15,4.65,5.22,s*6.22,-1.5),(33.14,4.88,5.13,s*6.35,-1.08),
        (39.99,4.39,4.5,s*6.27,.41),(43.49,4.32,4.61,s*6.19,1.04),(46.33,4.31,4.99,s*6.19,1.41),
        (49.3,4.56,4.99,s*6.37,1.15),(54,5.18,5.87,s*6.52,.88),(63.4,6.5,7.19,s*6.87,.36),
        (74.93,7.32,8.71,x,.21),(81.59,7.41,8.71,x,0),(88,6.83,7.91,x,-.32)],black,52,71,silk)
    cuff=region('Gaiters.'+side,'Boots',bind,'satin')
    a=s*5.33
    cuff.bands([(6.22,4.09,5.73,a,.71),(10,3.67,4.46,a,-.31),(14,3.34,3.88,s*5.48,-.77),
      (21.4,4.05,4.93,s*5.57,-1.25),(26.42,4.83,5.56,s*6.1,-1.41),(30.29,5.32,5.88,s*6.18,-1.41)],
      black,54,30,lambda p,t,v:(p,black.lerp(plum,.37+.31*cos(6*t))))
    boot=region('LacqueredShoes.'+side,'Boots',foot,'satin')
    def shoe(p,t,v):
        p.x+=s*.067*p.z
        return p,patent.lerp(charcoal,.27+.21*cos(t*3))
    boot.bands([(1.58,4.16,9.68,a,4.53),(2.98,4.42,9.89,a,4.54),(4.36,4.32,9.53,a,4.54),
        (5.7,4.31,8.99,a,4.07),(6.58,4.02,7.26,a,3.11),(8.83,3.81,5.19,a,1.02),(10.18,3.51,4.47,a,.01)],black,54,30,shoe)
    boot.bands([(.16,.11,.11,a,4.5),(.22,4.36,9.88,a,4.68),(1.2,4.57,10.22,a,4.71),(2.04,4.55,10.14,a,4.68),
        (2.31,4.37,10.07,a,4.71)],black,64,15,shoe)
    cuff.bands([(28.38,5.37,5.84,s*6.21,-1.49),(30.6,5.66,6.16,s*6.23,-1.49)],burgundy,n=32,m=5)
    for k in range(5):
        h=10.72+k*3.23
        spread=1.27+.166*k
        z=3.64-.37*sin(k*.83)
        for sign in (-1,1):
            cuff.sweep([(a+sign*spread,h,z),(a+.29*s,h+1.49,z+.49),(a-sign*spread,h+3.26,z+.16)],
                burgundy,.147,steps=8,n=6)
            brooch((a+sign*spread,h,z),.255,.27,knee)
    bow((a+s*.79,6.32,10.53),3.12,foot,tails=.58)
    bow((s*6.03,29.3,4.82),3.46,knee,tails=1.31)

def create():
    neck=region('Throat','Portrait','Neck','skin')
    neck.bands([(122.4,8.77,6.28,0,-.4),(126.7,5.53,4.47,0,-.5),(130.9,4.04,4.04,0,-.59),
        (134.41,3.72,4.01,0,-.48),(138.89,4.71,4.84,0,-.03),(141.29,6.12,5.67,0,0)],
        skin,36,18,lambda p,a,t:(p,skin.lerp(skin_shade,.41+.25*cos(a))))
    for s,side in [(1,'L'),(-1,'R')]:
        sleeve(s,side)
        leg(s,side)

