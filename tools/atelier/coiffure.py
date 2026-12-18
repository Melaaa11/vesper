from sculpt import *

milk=hexcolor(0xfff9f8)
cream=hexcolor(0xffedf0)
pink=hexcolor(0xf4aec4)
peach=hexcolor(0xffcfdf)
rose=hexcolor(0x9b365b)
maroon=hexcolor(0x782846)
ink=hexcolor(0x572a49)

def lock(mesh,rows,seed,normal=(0,0,1),roll=0,kind='fringe',faces=14,steps=32):
    if faces>=14:
        faces=round(faces*1.52)
        steps=round(steps*1.37)
    elif faces>=9:
        faces+=3
        steps=round(steps*1.2)
    # A ridged, asymmetric leaf section produces a separate edge and highlight for each lock.
    path=[Vector(row[:3]) for row in rows]
    sizes=[Vector(row[3:]) for row in rows]
    frames=[]
    for i in range(steps+1):
        t=i/steps
        p=interpolate(path,t)
        w,d=interpolate(sizes,t)
        tangent=(interpolate(path,t+.0002)-interpolate(path,t-.0002)).normalized()
        axis=Vector(normal).cross(tangent).normalized()
        axis=Matrix.Rotation(roll*t,3,tangent)@axis
        frames.append((p,axis*max(w,.009),tangent.cross(axis)*max(.017,d)))
    def surf(u,t):
        p,x,z=frames[round(steps*t)]
        a=tau*u
        d=sin(a)
        pos=p+x*d+z*cos(a)*(1-.33*abs(d)+.129*cos(4*d+seed*.8+t))
        height=pos.y
        light=clamp(.55+.35*cos(a-.196)+.074*sin(seed*4.29)+.021*sin(13*d-seed))
        if kind=='tail':
            light=clamp(.44+.25*cos(a-.3)+.093*sin(seed*4.29)+.27*cos(seed*1.77+t*7)+.09*sin(11*d+seed))
        tint=rose.lerp(peach,light)
        if kind=='tail':
            tint=tint.lerp(maroon,.417*smooth(t)+.11*(1-smooth(t*4)))
            tint=tint.lerp(cream,.57*peak((height-126+4*d)/11)*light)
            tint=tint.lerp(cream,.44*peak((height-66-4*d)/8)*light)
        elif kind=='back':
            tint=tint.lerp(maroon,.39*smooth(t))
        else:
            tint=tint.lerp(milk,.89*clamp((height-138)/22)*light)
            tint=tint.lerp(rose,.29*peak((height-151)/4.3))
            tint=tint.lerp(rose,.13*(1-smooth(t/.21)))
        # Hand-placed glints at the curved sections, plus a darker root around the parting.
        loc=155.22+.042*(pos.x+1.5)**2+.47*sin(seed*3.1)+.52*d
        flash=clamp(1-abs(height-loc)/(1.31+.87*cos(d*9+seed)))
        if height>150:
            tint=tint.lerp(hexcolor(0xfffbf9),clamp(flash)*light*.76)
        if kind!='tail' and height>146:
            # Pearl tips against the burgundy underpainting. Scalloped shadow breaks
            # align across adjacent locks but never repeat along the parting.
            scallop=1.13*sin(2.69*seed+d*3.1)+.72*cos(seed+.71*d)
            line=158.61-.041*pos.x**2+scallop-.81*d+1.18*cos(5.1*d+seed*.5)
            cloud=smooth((height-line+.37)/1.08)
            shade=clamp(.19+.23*peak((height-153.5)/3.76))
            tint=tint.lerp(rose,shade*(1-cloud)*.69)
            tint=tint.lerp(milk,cloud*(.47+.47*light))
            tint=tint.lerp(milk,peak((height-line+1.19)/.44)*.57*light)
            if d<-.68:tint=tint.lerp(ink,.183*(1-.82*cloud))
            # Broken, curved highlights follow the volume of the whole fringe.
            if kind=='fringe' and cos(a)>.1:
                trace=155.21-.039*pos.x**2+.41*sin(seed*1.72)+.48*d+.21*sin(4*d)
                spot=peak((height-trace)/(.26+.15*abs(d)))
                shine=spot*peak((d+.16)/.49)+.71*peak((height-trace+.51)/.24)*peak((d-.58)/.24)
                tint=tint.lerp(milk,clamp(shine)*.76)
                tint=tint.lerp(cream,.116*peak((height-145.24)/3.96))
        if kind=='tail':
            ridge=1.13*sin(d*5.31+seed*3.07)+2.21*cos(d+seed)
            tint=tint.lerp(milk,.35*light*peak((height-132.08+ridge)/2.86))
            tint=tint.lerp(milk,.47*smooth((height-135)/17)*(.22+.78*light))
            if .26<d<.54 and cos(a)>0:
                tint=tint.lerp(milk,.26*light*peak((d-.41)/.082))
            tint=tint.lerp(ink,.14*(1-light)*smooth((128-height)/67))
        if cos(a)>.05 and .45<abs(d)<.91:
            tint=tint.lerp(milk,.38*peak((d-.645)/.11)*light)
        if abs(d)>.927:
            tint=tint.lerp(ink,.462 if kind=='fringe' else .362)
        elif .32<d<.54 and cos(a)>0:
            tint=tint.lerp(milk,.34*light)
        return pos,tint
    mesh.surface(faces,steps,surf,True,True)

def peak(v):return exp(-v*v)

def create():
    cap=region('Underhair','Hair','Head','hair')
    def scalp(u,t):
        a=u*tau
        edge=-1.09+1.65*smooth((cos(a)-.22)/.61)
        v=mix(edge,pi/2-.0001,t)
        x=12.48*sin(a)*cos(v)
        z=-.6+11.89*cos(a)*cos(v)
        y=148.76+14.76*sin(v)
        return (x,y,z),maroon.lerp(cream,clamp((y-135)/28))
    cap.surface(86,28,scalp)
    joint('Parting','Head',(-1,159.4,8.7),(0,148.1,11.3))
    def bangs(p):
        return weights([(149,'Parting'),(158.9,'Head')],p[1])
    fringe=region('SilkFringe','Hair',bangs,'hair')
    comb=region('BabyHair','Hair',bangs,'hair')
    # Uneven parting, small flyaways and long, sharply cut strands framing the jaw.
    strands=[
      [(-1,163.36,1,.28,.14),(-1.59,161.52,6.49,1.12,.62),(-1.7,157.58,10.36,1.41,.7),(-1.03,151.66,11.67,1.27,.61),(.2,147.45,11.3,.45,.22),(1.37,144.27,10.98,.016,.02)],
      [(-.71,163.37,1,.33,.2),(.8,161.6,6.2,1.42,.77),(1.32,157.48,10.27,1.97,.92),(1.71,152.68,11.63,1.7,.74),(1.72,149.02,11.26,.65,.32),(2.11,147.02,10.65,.018,.02)],
      [(-1.6,163.38,1.18,.66,.28),(-3.38,161.08,6.64,1.21,.66),(-3.98,156.71,10.03,1.35,.86),(-3.38,151.43,11.61,1.28,.51),(-1.99,146.07,11.19,.57,.26),(-.94,143.64,10.81,.02,.02)],
      [(-1.16,163.21,.94,.27,.15),(-4.84,161.36,5.17,1.39,.69),(-6.07,156.72,9.12,1.84,.85),(-5.87,152.61,10.49,1.41,.63),(-5.14,150.39,10.54,.66,.32),(-3.65,148.04,10.47,.014,.02)],
      [(0,163.28,1,.27,.16),(2.63,161.4,6.22,1.42,.74),(3.87,157.55,9.67,1.75,.95),(4.55,153.48,11.04,1.41,.76),(5.07,150.36,10.84,.87,.41),(5.45,148.51,10.11,.013,.024)],
      [(-.62,163.59,.66,.27,.14),(4.45,161.94,4.52,1.64,.77),(6.37,158.33,8.65,1.83,.77),(6.11,154.41,10.04,1.26,.74),(6.44,150.97,10.16,1.03,.39),(7.52,147.48,9.21,.02,.02)],
      [(-2.51,163.42,.7,.21,.17),(-6.13,160.97,4.63,1.38,.67),(-7.74,157.08,8.02,1.51,.71),(-8.04,153.31,9.18,1.53,.81),(-7.72,148.37,9.5,.84,.42),(-7.52,146.26,9.12,.019,.02)]
    ]
    for i,path in enumerate(strands):
        swept=[]
        for k,(x,y,z,w,d) in enumerate(path):
            q=k/(len(path)-1)
            arc=sin(q*pi)
            delta=[-.44,.274,-.43,-.39,.33,.41,-.49][i]
            swept.append((x-.86*arc*cos(i*1.3)+.36*q*q*sin(4*i)+delta*arc**1.5,
                y+.37*q*sin(i*2.7)+.77*arc**2+.31*(i in [4,5])*q,
                z+.23*q+.58*arc**2,w*(1.158-.122*arc**3),d*.734))
        lock(fringe,swept,i,roll=.23*(-1)**i,faces=22,steps=51)
        # A few fine strands break the front silhouette below the main locks.
        for j in (0,1):
            wisp=[]
            for n,(x,y,z,w,d) in enumerate(swept):
                v=n/(len(swept)-1)
                sign=1 if (i+j)%2 else -1
                offset=.77*w+.23+.31*v*v+.171*sin(5.41*v+i)
                thickness=.011+.055*sin(pi*v)**.47
                wisp.append((x+sign*offset,y-.89*v*v+.073*j,z+.763*d+.053*sin(6.3*v),thickness,thickness*.76))
            lock(comb,wisp,126+i+j,steps=32,faces=6)
    for i,r in enumerate(strands):
        if i not in (0,1,3,5,6):continue
        crest=[]
        for k,(x,y,z,w,d) in enumerate(r):
            f=k/(len(r)-1)
            crest.append((x+(-1)**i*(w*.61+.48*sin(f*4.2)),y-.55*f,z+d*.87+.13,
                .025+.12*sin(pi*f),.035+.035*sin(pi*f)))
        lock(comb,crest,25+i,steps=25,faces=6)
    for s,side in [(1,'L'),(-1,'R')]:
        root=-1*s
        def mirror(rows):return [(x*s,y,z,w,d) for x,y,z,w,d in rows]
        front=[
          [(root,163.47,1,.25,.14),(5.56,161.52,4.7,1.54,.64),(8.05,157.03,7.88,1.67,.88),(8.74,151.1,9.32,1.37,.66),(8.91,145.68,8.59,.91,.47),(8.16,141.93,8.11,.36,.19),(7.45,140.05,7.32,.014,.018)],
          [(root,163.52,.38,.27,.12),(6.73,161.32,3.98,1.76,.7),(9.48,157.53,6.62,1.67,.93),(10.1,151.39,7.96,1.54,.81),(9.83,144.1,7.69,1.34,.72),(9.22,139.43,7.03,.74,.36),(7.48,136.31,5.4,.02,.02)],
          [(3,163.11,.3,.38,.14),(7.22,160.74,3.46,1.28,.69),(10.91,156.47,5.66,1.49,.97),(11.82,150.72,6.13,1.35,.76),(11.42,144.34,5.91,1.09,.61),(10.47,136.76,4.83,.52,.33),(11.56,132.09,4.14,.02,.015)],
          [(3,162.92,-.94,.28,.21),(9.04,160.04,2.24,1.81,.79),(12.48,154.66,3.08,1.56,1.12),(12.93,148.32,3.57,1.37,.92),(12.42,143.04,3.65,.93,.58),(12.91,139.71,2.69,.041,.013)]]
        base=joint('Lock.'+side,'Head',(s*9.3,154.6,7.44),(s*10.51,144.1,6.98))
        end=joint('LockEnd.'+side,base,(s*10.51,144.1,6.98),(s*9.48,133.4,5.51))
        def fly(p):
            return weights([(138,end),(147.1,base),(154.8,'Head')],p.y)
        fringe.bind=comb.bind=fly
        for k,r in enumerate(front):
            rows=[(x+.31*sin(j*1.92+k)+.271*sin(j*.91),y-(k%2)*1.52*(j/(len(r)-1))**3,z+.22,w*1.126,d*.962) for j,(x,y,z,w,d) in enumerate(r)]
            lock(fringe,mirror(rows),12+k*s,(.41*s,0,1),.3*s,faces=16,steps=40)
        lock(fringe,mirror([(7,159.2,5,.25,.16),(10.57,154.1,7.64,.74,.45),(11.49,147.44,7.82,.81,.39),
            (11.01,140.55,7.18,.74,.34),(9.82,134.41,6.92,.47,.21),(10.71,130.9,6.85,.19,.11),(11.43,129.44,6.77,.013,.012)]),43+s,(.23*s,0,1),s*.39)
        for k in range(3):
            p=mirror([(1.41,163.31,1,.08,.04),(6.1+k*.59,160.52,6.45-k*.56,.22,.11),
                (9.17+k,154.36,9.62-k*.94,.31,.16),(9.7+k*1.35,145.03,8.94-k*.86,.24,.14),
                (9.2+k*.53,138.9-k*1.49,7.81-k*.77,.1,.066),(7.1+k*2.83,137.11-k*1.83,6.27,.012,.014)])
            lock(comb,p,18+k,steps=26,faces=8)
        for i in range(8):
            a=.036+i*.207
            h=sin(a);z=-cos(a)
            def rad(r,y,w,d,drift=0):return (s*(r*h+drift),y,z*r-.94,w,d)
            lock(cap,[rad(.51,163.31,.27,.22),rad(7.05,161.39,1.48,.65),
                rad(11.42,155.91,1.83,.89),rad(12.51,149.49,1.89,1.26),
                rad(11.94,142.54,1.85,1.28),rad(9.89,136.29,1.36,.74,-.36),
                rad(8.06,132.05+2.35*sin(4*i),.027,.049,-.34)],30+i,(s*h,0,z),.14,'back',10,26)
        tails(s,side)
        pin(s,side)
    # Fine, distinct broken arcs over the main bangs.
    comb.bind=bangs
    for j in range(3):
        q=j*.28
        lock(comb,[(-2.31,163.37,1.43,.04,.034),(-3.7-q,161.28,7.41,.148,.098),
            (-4.65-q,157.41,10.38,.191,.069),(-4.37-q,152.61,11.31,.153,.079),
            (-2.67-q,147.98,11.72,.071,.061),(-.95-q,144.1+j*.82,10.91,.013,.008)],82+j,roll=.11*j,faces=7,steps=34)
    lock(comb,[(1.51,163.48,.58,.04,.028),(4.31,161.16,6.53,.125,.061),
      (6.34,157.27,9.87,.174,.07),(6.74,151.36,10.14,.161,.053),
      (7.17,147.42,9.44,.092,.03),(7.13,145.43,9.22,.011,.013)],87,faces=8,steps=33)
    mark=region('Obsidian','Accessory','Head','satin')
    # Each obsidian lozenge is individually curved over the outside fringe.
    # A thin silver bezel stops it from disappearing into a moving strand.
    rim=region('BarretteEdge','Accessory','Head','metal')
    for s in [-1,1]:
        def diamond(x,y,z=0):
            return Vector((s*(8.66+x-.18*y),154.73+y,10.911-.597*x-.169*y+.063*y*y+z))
        def top(u,v):
            x=.847*(1-abs(2*v-1))*(2*u-1)
            y=(v-.5)*4.11
            return diamond(x,y,.155*(1-abs(u-.5)*2)),hexcolor(0x2a1325).lerp(hexcolor(0x754054),.59*smooth((.5-u)*2))
        mark.surface(8,24,top,False,s<0)
        pts=[diamond(0,2.055),diamond(.847,0),diamond(0,-2.055),diamond(-.847,0),diamond(0,2.055)]
        for a,b in zip(pts,pts[1:]):rim.sweep([a,b],hexcolor(0xd7adb0),.044,steps=9,n=5)
        mark.ellipsoid(diamond(0,0,.17),(.135,.184,.131),hexcolor(0x9c3157),n=9,m=5)
    joint('Cowlick','Head',(-2.34,162.9,.61),(.27,166.1,.36))
    comb.bind='Cowlick'
    lock(comb,[(-2.46,162.92,.93,.05,.03),(-3.84,164.19,-.58,.26,.18),
      (-.6,165.04,-.7,.26,.15),(3.73,163.58,-1.03,.13,.09),(6.24,161.79,.44,.02,.014)],72)
    lock(comb,[(-2.4,163.23,1,.1,.07),(-.73,164.57,1.27,.17,.1),(2.45,163.62,1.68,.04,.03)],71)

def tails(s,side):
    base=[(10.03,155.09,-3.37),(16.31,150.26,-5.75),(20.95,139.06,-6.59),(23.72,124.44,-7.35),
          (27.49,108.44,-9.6),(30.21,92.24,-12.7),(34.18,78.36,-14.36),(34.38,63.85,-16.77),(30.03,52.4,-15.08),(24.13,45.21,-11.43)]
    height=[]
    final=base+[(18.44,43.32,-10.51)]
    def mirror(p):return (s*p[0],p[1],p[2])
    for i,p in enumerate(base):
        key='Tress.'+side+'.'+str(i)
        joint(key,'Head' if i==0 else height[-1][1],mirror(p),mirror(final[i+1]))
        height.append((p[1],key))
    mesh=region('Ponytail.'+side,'Hair',lambda p:weights(height[::-1],p.y),'hair')
    second=[]
    for i in range(1,len(base)):
        key='Wisp.'+side+'.'+str(i)
        joint(key,height[0][1] if i==1 else second[-1][1],mirror(base[i]),mirror(final[i+1]))
        second.append((base[i][1],key))
    def main_chain(p):return weights(height[::-1],p.y)
    def drift(p):return weights(second[::-1]+[height[0]],p.y)
    for strand in range(24):
        a=tau*(strand%13)/13
        trim=strand>=13
        if trim:a=tau*(strand-13)/11+.19
        mesh.bind=drift if trim or strand in (1,6,9,12) else main_chain
        coords=[]
        for i,(x,y,z) in enumerate(base):
            v=i/(len(base)-1)
            phase=a+v*1.74+.34*sin(8*v+strand*2)
            plume=(.146+sin(pi*v)**.601)*(8.77 if trim else 6.37)
            dx=plume*sin(phase)+sin(strand*1.07)*v*v*12.6
            dz=plume*cos(phase)+cos(a*3.47)*v*v*10.35
            dy=(5.4*sin(a*2.22)+4*cos(a*3.65))*v*v
            dx+=sin(v*tau*1.37+strand)*3.24*v+3.46*sin(v*tau*1.14)*sin(pi*v)**.64
            dz+=1.62*cos(8.81*v+.45*sin(a))*sin(pi*v)
            if i>=7:
                dy+=(i-7)**2*(1.71+1.15*sin(a*4.1))
                dx+=v*6.65*sin(a*2.05)
            w=(.39 if trim else 2.927+cos(strand*2)*.887)*(.21+sin(pi*v)**.61)*(1-.37*v)
            if i==9:w=.015
            coords.append((s*(x+dx),y+dy,z+dz,w,w*(.31 if not trim else .49)))
        lock(mesh,coords,strand+37,(s*sin(a),0,cos(a)),s*1.31,'tail',8 if trim else 16,56)
    mesh.bind=drift
    # Long overlapping locks follow their own guide. A tapered parting lets the dark
    # underlayer show through when the outside of a ponytail swings away.
    for i in range(3):
        q=(-1)**i
        r=[(10.73,154,-1.7,.32,.21),(17.92,149.11,-.86,1.52,.62),(22.19,139.48,1.04,1.86,.88),
            (26.31+i*2.81,122.4,-1.93+i*.5,2.24-i*.52,.69),(32+i*3.46,106.98,-3.3,1.72,.59),
            (34+i*3.55,91.46,-5.57-i,1.52-i*.44,.53),(40.59+i*2.9,76.8,-7.2,.96,.29),
            (43.21+i*3.17,64.12+i*2,-9.6,.59,.19),(40.92+i*3.48,56+i*3,-8.78,.31,.16),
            (32.41+i*7.26,54+i*4.3,-7.2,.012,.014)]
        lock(mesh,[(s*x,y,z,w,h) for x,y,z,w,h in r],63+i,(.33*s,0,1),s*.34*q,'tail',16,49)
    # Two S-curves against the more structured rear tresses; both move
    # with the lighter outer chain and turn back in towards the skirt.
    for i in [0,1]:
        path=[(11.71,154.89,-4.24,.39,.16),(18.74,148.51,-3.72,1.94,.72),
          (23.19,139.88,-1.43,2.1,.68),(25.41,128.36,-.67,1.84,.71),
          (25.84,117.13,-2.62,1.59,.48),(27.13,105.31,-5.43,1.084,.32),
          (35.17,93.22,-7.42,1.079,.4),(43.24,82.08,-7.81,.94,.29),
          (45.71,72.11,-9.41,.84,.259),(41.73,66.84,-11.01,.57,.18),
          (36.01,66.94,-11.68,.22,.11),(34.03,71.19,-11.71,.011,.017)]
        lock(mesh,[(s*(x+i*(.94+.156*j)+1.03*sin(.91*j+.71*i)),y+.81*i,z-.24*i,
          w*(1-.66*i),d*(1-.47*i)) for j,(x,y,z,w,d) in enumerate(path)],79+i,(s*.33,0,1),-s*1.126,'tail',13,69)
    for k in range(5):
        d=-1 if k%2 else 1
        path=[(11.51,155,-4,.04,.04),(19,146,-4,.5,.22),(22+d*4,135,-3,.74,.34),
              (27+d*(8+k*.96),116,-4+k,.75,.32),(28+d*(7.6+k),101,-7.74+k*1.15,.59,.19),
              (35+d*(9+k),83,-10.11+k,.48,.22),(34+d*(9.82+k),68,-9.65+k,.34,.14),
              (28+d*(9.14+k),61+k*1.65,-9,.19,.09),(27+d*4,64+k*1.8,-7,.029,.015)]
        lock(mesh,[(s*x,y,z,w,h) for x,y,z,w,h in path],55+k,roll=.31,kind='tail',faces=7,steps=44)

def pin(s,side):
    hinge=joint('Crest.'+side,'Head',(s*12.6,155.71,4.21),(s*22.4,161.92,.1))
    mesh=region('Nightwings','Accessory',hinge,'satin')
    edge=region('WingEdges','Accessory',hinge,'ink')
    outline=[(10.79,155.8),(10.22,159.48),(8.68,162.48),(6.41,165.5),(10.08,164.02),
        (13.58,161.81),(14.27,159.83),(17.96,162.11),(22.49,162.47),
        (20.06,160.3),(18.98,157.92),(18.88,155.87),(23.25,154.82),(19.65,153.33),
        (18.7,151.49),(18.21,149.86),(16.81,150.55),(15.09,151.08),(13.02,149.85),(12.34,152.06)]
    def param(p):
        x,y=p
        return Vector((s*x,y,4.11-.42*(x-11)-.11*(y-155)))
    loop=list(map(param,outline))
    centre=param((14.31,155.79))
    def wing(u,v):
        b=loop[round(u*len(loop))%len(loop)]
        p=centre.lerp(b,v)
        p.z+=1.36*(1-v*v)
        c=hexcolor(0x271625).lerp(hexcolor(0x6e2339),v**1.5*.71)
        return p,c
    mesh.surface(len(loop),8,wing,True,s<0)
    edge.sweep(loop+[loop[0]],hexcolor(0x1c1221),.145,steps=96,n=5)
    for i in (3,8,12,15):
        edge.sweep([param((12,153.71)),centre+Vector((0,0,1.44)),loop[i]],hexcolor(0x3f1225),
                   lambda t:.05+.25*(1-t),steps=14)
    mesh.bind='Head'
    mesh.sweep([(s*10.65,153.43,5.79),(s*12.71,156.81,5.05),(s*13.4,160.81,3.7),
        (s*12.21,164.24,2.22),(s*11.54,167.12,.15)],hexcolor(0x281428),
        lambda t:1.55*(1-t)**.74+.007,steps=24,n=12)
    mesh.ellipsoid((s*12.26,155.61,5.23),(1.25,2.31,.98),hexcolor(0x310d21),(0,0,-s*.44))
    mesh.ellipsoid((s*12.26,155.61,5.69),(.94,1.86,.89),hexcolor(0xb4143a),(0,0,-s*.44),n=7,m=5)

