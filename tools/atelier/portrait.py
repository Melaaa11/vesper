from sculpt import *

ivory=hexcolor(0xffe7e1)
coral=hexcolor(0xf19c9d)
blush=hexcolor(0xff959f)
cherry=hexcolor(0xb22a48)
liner=hexcolor(0x331328)
shadow=hexcolor(0x8e3549)
spark=hexcolor(0xfffdf5)

# The face is shaped cross-section by cross-section, with a shallower plane around the eyes.
outline=list(map(Vector,[
    (135.78,.09,.13,6.35),(136.07,1.84,3.74,4.19),(136.87,3.98,5.84,2.78),
    (138.17,6.51,7.59,1.62),(139.99,8.88,9.02,.52),(142.21,10.29,9.93,.11),
    (144.85,10.92,10.25,.04),(147.23,11.31,10.45,-.04),(150.94,11.51,10.69,-.23),
    (154.38,11.04,10.32,-.47),(157.42,9.49,9.08,-.51),(159.94,6.69,6.7,-.54),
    (161.37,3.94,4.03,-.43),(162.03,.04,.05,-.46)
]))

@lru_cache(maxsize=16384)
def section(y):
    # Blend adjacent sections in height space. The profile near the chin
    # changes sample spacing rapidly, so differentiating by row leaves kinks.
    if y<136.34 or y>161.1:return sample_profile(outline,y)
    h=min(.61,y-135.81,162.-y)
    return (sample_profile(outline,y-h)+2*sample_profile(outline,y-.5*h)+
        3*sample_profile(outline,y)+2*sample_profile(outline,y+.5*h)+sample_profile(outline,y+h))/9

def peak(x,y):
    return exp(-x*x-y*y)

def cheek(x,y):
    _,rx,rz,z=section(y)
    a=clamp(x/rx,-1,1)
    # Superellipse over the midface. The bridge and nose are integral to the same surface.
    dome=max(0,1-abs(a)**2.32)**.5
    delta=.86*peak(x/.79,(y-142.03)/.91)+.17*peak(x/.89,(y-144.1)/2.12)
    delta+=.27*peak(x/2.06,(y-139.51)/1.08)+.406*peak((abs(x)-5.87)/3.12,(y-142.5)/2.02)
    delta-=.2*peak((abs(x)-4.5)/2.9,(y-145.93)/1.76)
    return z+rz*dome+delta*clamp((1-abs(a))*24)

def face():
    head=region('Porcelain','Portrait','Head','skin')
    def form(u,t):
        a=u*tau
        y=135.781+26.243*t
        _,rx,rz,offset=section(y)
        x=rx*sin(a)
        z=cheek(x,y) if cos(a)>0 else offset+rz*cos(a)
        k=abs(x)
        paint=ivory.lerp(hexcolor(0xd58a99),clamp((1-cos(a))*.3+(1-smooth((y-135.6)/3.3))*.11))
        rouge=.38*peak((k-6.22)/2.76,(y-142.44)/1.33)+.17*peak(x/1.19,(y-142.04)/.92)+.079*peak(x/6,(y-142.6)/1.23)
        paint=paint.lerp(blush,rouge)
        lid=.29*peak((k-5.54)/3.73,(y-147.69)/1.52)
        paint=paint.lerp(hexcolor(0xe8848d),lid)
        paint=paint.lerp(coral,.19*peak(x/1.92,(y-139.49)/.73))
        paint=paint.lerp(hexcolor(0xd98698),smooth((y-147.06)/5.51)*.65)
        if cos(a)>.05:
            # Hairline occlusion narrows along the lower edge of the side locks.
            temple=.22*smooth((k-6.89)/3.17)*smooth((y-139)/7)
            bridge=.17*peak((x+.48)/1.82,(y-147.6)/2.98)
            paint=paint.lerp(hexcolor(0xc15e7b),temple+bridge)
        # A soft jaw and cheeks share the mouth's timing. Fade into the neck
        # and the ears, leaving all lid and hair attachment points fixed.
        front=smooth((cos(a)-.11)/.66)
        jaw=front*smooth((140.51-y)/4.3)*exp(-(x/5.79)**2)
        lift=front*peak((abs(x)-5.67)/3.18,(y-142.42)/1.62)
        if jaw>.0001 or lift>.0001:
            return (x,y,z),paint,{
              'Jaw':(x,y-.43*jaw,z-.19*jaw),
              'Cheeks':(x*(1+.012*lift),y+.132*lift,z+.084*lift)}
        return (x,y,z),paint
    head.surface(184,132,form)
    for s,side in [(1,'L'),(-1,'R')]:
        head.ellipsoid((10.91*s,144.12,.47),(1.54,2.24,1.04),ivory,(.1,.05,-s*.33))
        head.ellipsoid((s*11.37,144.21,1.12),(.83,1.5,.4),coral,(.16,.22,-s*.32))
        eye(s,side)
        for k in range(5):
            x=s*(5.15+k*.526)
            y=142.69-.115*cos(k*1.23)
            head.sweep([(x,y,cheek(x,y)+.095),(x-.256,y-.36,cheek(x-.256,y-.36)+.085)],hexcolor(0xf68b99),
                lambda t:.008+.026*sin(pi*t),steps=5,n=5)
        for k in range(2):
            x=s*(5.91+.49*k)
            head.ellipsoid((x,143.07,cheek(x,143.07)+.11),(.139-.06*k,.062,.032),spark,n=9,m=5)
        x=s*.36
        head.sweep([(x*.8,141.72,cheek(x*.8,141.72)+.035),(x*1.31,141.79,cheek(x*1.31,141.79)+.047)],coral,.031,steps=4,n=5)
    head.ellipsoid((-.16,142.31,cheek(-.16,142.31)+.1),(.126,.071,.04),spark,n=10,m=5)
    mouth()

def eye(s,side):
    cx=s*4.72
    bone=joint('Gaze.'+side,'Head',(cx,145.94,7.9),(cx,145.94,10.14))
    lid=region('Eyeliner.'+side,'Portrait','Head','ink')
    white=region('Sclera.'+side,'Portrait','Head','ink')
    pupil=region('Iris.'+side,'Portrait',bone,'ink')
    crystal=region('Cornea.'+side,'Portrait',bone,'ink')
    brow=region('Brow.'+side,'Portrait','Head','ink')
    key='Blink.'+side
    def roof(u):
        return 145.37+.91*u+2.356*max(0,sin(pi*u))**.714-.051*sin(2*pi*u)
    def floor(u):
        return 145.37+.91*u-1.99*max(0,sin(pi*u))**.664+.138*sin(2*pi*u)
    def xat(u):return s*(1.31+7.13*u)
    def blink_y(u):return 145.12+.55*u-.56*sin(pi*u)
    def xyz_at(x,y,bias):
        return (x,y,cheek(x,y)+bias+(.049 if bias>=.236 else 0))
    def shapes(x,y,depth):
        u=(s*x-1.31)/7.13
        closed=blink_y(u)
        happy=145.06+.91*sin(pi*u)+.39*u
        return {key:xyz_at(x,closed+.002*(y-146),depth*.47),
                'Joy':xyz_at(x,happy+.002*(y-146),depth*.47),
                'Narrow':xyz_at(x,mix(y,closed,.48),depth),
                'Surprise':xyz_at(x,y+.214*(y-146),depth),
                'Worry':xyz_at(x,y+.54*(.43-u)+.11*sin(u*pi),depth),
                'Angry':xyz_at(x,y+1.27*(u-.62),depth),
                'Sly':xyz_at(x,y+(.094-.088*s)*(closed-y),depth)}
    def sclera(u,v):
        x=xat(u)
        y=mix(floor(u),roof(u),v)
        c=hexcolor(0xfffaf7).lerp(hexcolor(0xc395ad),smooth((v-.54)/.46)*.73+.24*abs(u-.5))
        return xyz_at(x,y,.171),c,shapes(x,y,.171)
    white.surface(60,18,sclera,False,s<0)
    # Iris gradients and highlights follow the ocular joint. The iris is cropped to the lid aperture.
    def disk(dx,cy,rx,ry,bias,paint,tilt=0,n=40,m=7):
        def patch(u,t):
            a=u*tau
            r=.004+.996*t
            x=cx+dx+sin(a)*r*rx+cos(a)*r*ry*tilt
            y=cy+cos(a)*r*ry
            w=(x*s-1.31)/7.13
            y=clamp(y,floor(w)-.018,roof(w)+.04)
            c=paint(r,a,y) if callable(paint) else paint
            return xyz_at(x,y,bias),c,shapes(x,y,bias)
        (crystal if callable(paint) else pupil).surface(n,m,patch)
    disk(0,145.97,2.226,2.52,.244,hexcolor(0x39132c),n=84,m=8)
    def iris(r,a,y):
        red=hexcolor(0xffc19b).lerp(hexcolor(0xff2e53),smooth((y-143.84)/1.67))
        red=red.lerp(hexcolor(0x650e35),smooth((y-145.36)/1.93))
        red=red.lerp(hexcolor(0x361028),smooth((y-146.72)/1.09)*.89)
        red=red.lerp(hexcolor(0x250e25),smooth((r-.8)/.21)*.48)
        return red*(.98+.055*cos(29*a)*sin(pi*r))
    disk(0,145.94,2.064,2.38,.283,iris,n=156,m=37)
    disk(0,146.04,1.087,1.46,.304,hexcolor(0x9a1439),n=48)
    disk(0,146.19,.953,1.363,.32,hexcolor(0x4d0d28),n=48)
    disk(0,146.36,.719,1.218,.33,hexcolor(0x260d26),n=52)
    disk(-.926,146.92,.639,.494,.371,hexcolor(0xffdce0),.34,32,5)
    disk(-.921,146.96,.572,.451,.389,spark,.35,32,5)
    disk(-1.337,146.177,.172,.143,.395,spark,.25,16,5)
    disk(.998,144.92,.291,.205,.384,hexcolor(0xffefc6),.04,21,5)
    disk(-.39,144.3,.46,.165,.387,hexcolor(0xffba88),.09,24,5)
    disk(.841,146.915,.11,.094,.395,spark,0,13,4)
    # A faceted four-point reflection, small enough to read as a glint at desktop scale.
    def glint(u,v):
        t=tau*u
        x=cx+1.393+.265*v*cos(t)**3
        y=145.693+.353*v*sin(t)**3
        return xyz_at(x,y,.409),spark,shapes(x,y,.409)
    pupil.surface(32,3,glint)
    # A thin, vanishing crescent in the lower iris catches the light on a glance.
    def halo(u,v):
        a=.37+2.42*u
        x=cx+1.83*cos(a)
        y=146.03-(1.78+.12*v*sin(u*pi))*sin(a)
        return xyz_at(x,y,.353),hexcolor(0xff8375),shapes(x,y,.353)
    pupil.surface(23,2,halo,False)
    for i in range(8):
        a=i*.32+.51
        disk(1.414*cos(a),145.98-1.647*sin(a),.047,.082,.341,hexcolor(0xff9269),-.11,7,3)
    def stroke(fn,width,col,depth=.54,steps=30):
        def line(u,v):
            x,y=fn(u)
            x=xat(x)
            h=width(u)*(v-.5)
            t=(s*x-1.31)/7.13
            m=shapes(x,y+h,depth)
            for k,yy in ((key,blink_y(t)),('Joy',145.06+.91*sin(pi*t)+.39*t)):
                m[k]=xyz_at(x,yy+.89*h+(y-roof(t))*.042,depth)
            m['Narrow']=xyz_at(x,mix(y,blink_y(t),.48)+h,depth)
            return xyz_at(x,y+h,depth),col,m
        lid.surface(steps,4,line,False,s<0)
    stroke(lambda t:(t,roof(t)+.101),lambda t:.038+.615*sin(t*pi*.762)**1.04*(.69+.87*t),liner,steps=56)
    stroke(lambda t:(.15+.85*t,floor(.15+.85*t)-.008),lambda t:.014+.17*t*t,hexcolor(0x914051),.451)
    stroke(lambda t:(.693+.461*t,roof(.693+.307*t)+.162+.71*t**3),lambda t:.034+.61*(1-t)**.5,liner,.555)
    for k in range(4):
        t=.654+.084*k
        stroke(lambda v:(t+.135*v,roof(t)+.01+(.65+.24*k)*v**1.62),
               lambda v:.012+(.35+.042*k)*(1-v)**1.18,liner,.54,9)
    for k in range(3):
        t=.73+.073*k
        stroke(lambda v:(t+.065*v,floor(t)-.21*v),lambda v:.01+.093*(1-v),shadow,.46,5)
    # Tapered lash accents, a slim lid crease and reflected pink on the lower rim.
    stroke(lambda t:(.183+.624*t,roof(.183+.624*t)+.602+.176*sin(pi*t)),
        lambda t:.089*sin(pi*t)**.8+.004,hexcolor(0xc67687),.209,32)
    stroke(lambda t:(.293+.424*t,floor(.293+.424*t)-.149-.072*sin(pi*t)),
        lambda t:.064*sin(pi*t)**.9+.008,hexcolor(0xe09095),.228,23)
    stroke(lambda t:(.792+.296*t,roof(.792+.208*t)+.044+.383*t*t),
        lambda t:.22*sin(pi*t)**1.11+.008,hexcolor(0x6a2840),.59,29)
    def brow_surface(u,v):
        x=xat(.021+.94*u)
        y=149.25+.52*sin(pi*u)-.062*u+(.047+.298*sin(pi*u)**.7)*(v-.5)
        return xyz_at(x,y,.165),hexcolor(0x9b445f),{
            'Narrow':xyz_at(x,y-.8*(1-u)+.28*u,.19),
            'Joy':xyz_at(x,y+.51,.19),
            'Surprise':xyz_at(x,y+1.11-.38*u,.24),
            'Worry':xyz_at(x,y+.95-1.49*u,.21),
            'Angry':xyz_at(x,y-1.66+1.83*u,.19),
            'Sly':xyz_at(x,y+s*(.96-.61*u),.213)}
    brow.surface(27,3,brow_surface,False,s<0)

def mouth():
    lip=region('LipSync','Portrait','Head','ink')
    def curve(x):
        return 139.57+.255*x*x+.009*x-.01*sin(x*pi)+.039*cos(1.72*x*pi)
    def point(u,v,name='Basis',bias=.19):
        t=2*u-1
        radius,a,smile={
            'Basis':(1.65,.116,.061),'AA':(1.76,1.68,.083),'OH':(1.074,1.42,-.19),
            'EE':(2.03,.674,.06),'Joy':(2.13,1.22,.35),'Narrow':(1.51,.123,.14),
            'Surprise':(.82,1.37,-.29),'Worry':(1.419,.116,-.71),'Sly':(1.933,.311,.26),
            'Angry':(1.48,.251,-.662),'Grin':(2.012,1.041,.286),'Laugh':(2.099,1.81,.11),
            'Pout':(1.09,.17,-.41),'Sleep':(1.58,.11,-.26)}[name]
        h=max(0,1-t*t)
        x=t*radius
        y=curve(t)+smile*t*t+a*h*(v-.67)
        if name=='Sly':y+=.217*t+.051*t**3
        if name=='Pout':y+=.22*cos(1.82*pi*t)-.18
        if name=='Angry':y-=.16*t+.12
        return (x,y,cheek(x,y)+bias+(.049 if bias>=.236 else 0))
    def targets(u,v,bias):
        return {k:point(u,v,k,bias) for k in ['AA','OH','EE','Joy','Narrow','Surprise','Angry','Worry','Sly','Grin','Laugh','Pout','Sleep']}
    def interior(u,v):
        color=hexcolor(0xff8c9c).lerp(hexcolor(0x830f35),smooth((v-.16)/.419))
        if v>=.894 and (.15<u<.244 or .756<u<.85):color=spark
        return point(u,v),color,targets(u,v,.19)
    lip.surface(64,18,interior,False)
    for edge in (0,1):
        def contour(u,v):
            point0=point(u,edge,'Basis',.235)
            shape=targets(u,edge,.235)
            def raised(p):return (p[0],p[1]+(v-.5)*(.027+.079*sin(u*pi)),p[2])
            return raised(point0),shadow if edge else cherry,{k:raised(q) for k,q in shape.items()}
        lip.surface(46,4,contour,False)
    def glow(u,v):
        # The lower-lip glint stays just below the moving lip.
        def pos(k):
            x,y,z=point(.36+.21*u,0,k,.125)
            y-=.177+.084*sin(pi*u)+.059*(v-.5)*sin(pi*u)
            return (x,y,cheek(x,y)+.141)
        return pos('Basis'),hexcolor(0xfff9f1),{key:pos(key) for key in targets(.5,0,.1)}
    lip.surface(18,3,glow,False)
    for u in [.2,.8]:
        def canine(t,v):
            x=u+(t-.5)*.105*(v+.001)
            y=.375+.605*v
            return point(x,y,'Basis',.222),spark,targets(x,y,.222)
        lip.surface(5,5,canine,False)

