"""Original procedural UV material library. Packed GLB / Blender textures.
All colour fields are generated from thread directions, scrolls and petal distances.
No external image assets or reference pixels are used.
"""
from pathlib import Path
import struct
import zlib
import bpy
import numpy as np
from numpy import cos,sin,pi,exp,sqrt,arctan2,minimum,maximum
from functools import lru_cache

folder=Path(__file__).parent/'Textiles'
folder.mkdir(exist_ok=True)
tau=2*pi
def sat(x):return np.clip(x,0,1)
def line(distance,width):return exp(-np.minimum(14,(distance/width)**2))
def center(x):return np.remainder(x+.5,1.)-.5
def png(name,data):
    # RGB8, top row first, delta prefilter to keep repeated threads compact.
    a=np.rint(sat(data)*255).astype('uint8')[::-1]
    h,w,_=a.shape
    d=a.copy()
    d[:,1:]-=a[:,:-1]
    rows=np.column_stack([np.ones(h,dtype='uint8'),d.reshape(h,-1)])
    pack=lambda n:struct.pack('>I',n)
    def chunk(t,x):return pack(len(x))+t+x+pack(zlib.crc32(t+x)&0xffffffff)
    name.write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>2I5B',w,h,8,2,0,0,0))
                     +chunk(b'IDAT',zlib.compress(rows.tobytes(),4))+chunk(b'IEND',b''))

def jacquard(u,v,nx,ny):
    # Reflected ogee lattice. A pair of scrolls sprouts from each flower.
    x=abs(center(nx*u));y=center(ny*v)
    edge=x-.25-.194*cos(tau*y)
    rim=line(edge,.012)+.55*line(edge+.037,.006)
    r=sqrt(x*x+(y/.91)**2)
    a=arctan2(x,y)
    flower=line(r-.106-.033*cos(6*a),.018)+.66*line(r-.061,.008)+.92*line(r,.025)
    petal=line(x-.054*sin(pi*(y-.084)/.227),.014)*sat((y-.09)*92)*sat((.321-y)*92)
    r2=sqrt((x-.174)**2+((y-.007)*.88)**2)
    curl=line(r2-.079-.011*arctan2(x-.174,y-.007),.012)*sat((.21-x)*86)
    stem=line(x-.164-.09*cos(11*y),.015)*sat((.242-y)*41)*sat((y+.198)*62)
    bead=line(r2,.025)+line(x,.019)*line(abs(y)-.38,.043)
    branch=maximum(stem,curl)
    inner=maximum(flower,maximum(petal,bead))
    ornament=maximum(rim,maximum(inner,branch))
    medallion=.45*line(edge,.077)+.72*line(r,.15)
    return sat(ornament),medallion

def maps(name,u,v):
    # All fields are periodic horizontally and have matching values at UV seams.
    U=u*tau;V=v*tau
    weave=.46*cos(U*176+sin(112*V))+.42*sin(V*142+cos(96*U))+.12*cos(U*92+V*111)
    def rgb(x,y,z):return np.stack(np.broadcast_arrays(x,y,z,u+v)[:3],axis=-1).astype('f')
    metal=0
    if name in ('Velours','Brocade','Nightfall'):
        nx,ny={'Velours':(8,3),'Brocade':(14,1),'Nightfall':(6,5)}[name]
        l,shade=jacquard(u,v,nx,ny)
        band=line(center(v*ny+.5),.016)
        field=.805+.018*weave+.084*shade
        color=rgb(field+.18*l+.07*band,field+.092*l,field+.138*l)
        height=.39*l+.11*shade+.024*weave+.1*band
        rough=.81-.38*l-.16*shade-.02*weave
        metal=.14*l
        strength=2.21
    elif name=='LoopKnit':
        # Interleaved knit loops and deeper vertical ribs on the roll neck.
        x=center(u*54);y=center(v*37+.47*abs(x))
        stitch=.56*line(x-.156,.106)+.56*line(x+.156,.106)
        twist=sin(31.5*x+V*38+.7*sin(U*54))*.051
        rib=.71*cos(U*54+.082*sin(V*3))+.29*cos(U*108)
        f=.834+.103*rib+twist+.053*stitch+.011*weave
        color=rgb(f+.043*stitch,f+.017*weave,f+.033*stitch)
        height=.284*rib+.14*line(y,.139)+.041*weave
        rough=.951-.089*stitch-.065*rib;strength=1.94
    elif name=='Shell':
        # Pearly cotton with very small chevrons, a fine horizontal grain and matte response.
        cross=.59*sin(171*U+.21*cos(47*V))+.34*cos(135*V+.33*cos(87*U))
        wrink=.35*cos(9*U+.24*cos(3*V))+.18*sin(17*U+1.23*sin(15*V))
        sel=.39*line(center(4*u-.25),.0032)+.18*line(center(3*v-.5),.0042)
        f=.947+.018*wrink+.008*cross+.017*weave+.023*sel
        color=rgb(f+.012,f+.007,f+.028)
        height=.026*cross+.032*weave+.081*wrink+.134*sel
        rough=.78-.16*sel-.037*weave;strength=1.63
    elif name=='JetTwill':
        bias=sin(87*U+103*V+.24*cos(21*U))*.53+.33*cos(181*U+206*V)
        line1=line(center(u*4-.39),.006)
        f=.892+.036*bias+.027*weave-.044*line1
        color=rgb(f+.01,f+.011,f+.05)
        height=.034*bias+.012*weave-.197*line1
        rough=.833-.059*bias-.034*line1;strength=1.69
    elif name=='Rosette':
        x=abs(center(u*32));y=center(v)
        r=sqrt(x*x+y*y)
        rose=line(r-.227-.063*cos(arctan2(x,y)*8),.025)+line(r-.113,.022)
        selvedge=line(abs(y)-.39-.03*cos(U*32),.036)
        f=sat(rose+selvedge+.65*line(r,.058))
        net=(cos(5*V+64*U)*sin(5*V-64*U)+1)*.5
        field=.84+.037*net+.026*weave
        color=rgb(field+.17*f,field+.165*f-.057*(1-f),field+.14*f-.041*(1-f))
        height=.47*f+.071*net+.032*weave
        rough=.7-.21*f;strength=1.63
    elif name=='Cashmere':
        # Tiny tonal chevrons running down the legs, fully opaque.
        x=center(11*u);y=center(v*20+abs(x)*.63)
        f=line(y,.125)+.46*line(x,.073)
        a=.892+.044*f+.018*weave
        color=rgb(a+.018*f,a,a+.033*f);height=.086*f+.014*weave
        rough=.72-.073*f;strength=1.51
    elif name=='KidLeather':
        # Tumbled grain, seam piping with punched stitches.
        grain=.26*sin(61*U+.78*sin(19*V)+.48*cos(31*U))+.24*cos(49*V+sin(47*U))+.24*sin(81*V+sin(21*U)+sin(43*V))
        e=abs(center(u))-.236
        groove=line(e,.005)
        stitch=line(abs(e)-.012,.003)*sat((cos(V*32)+.41)*2)
        f=.913+.043*grain-.14*groove+.021*weave
        color=rgb(f+.18*stitch,f+.11*stitch,f+.038*stitch)
        height=.068*grain-.32*groove+.16*stitch
        rough=.48+.063*grain+.24*groove-.15*stitch;strength=1.23
    elif name=='Ribbon':
        f=cos(113*U+.22*sin(3*V))*.57+.38*sin(12*U-3*V)
        line1=line(center(u*4),.072)
        color=rgb(.966+.019*f+.038*line1,.932+.042*f,.95+.038*f+.022*line1)
        height=.011*weave+.029*f+.081*line1;rough=.39-.07*line1+.029*weave;strength=1.12
    elif name=='Peony':
        # Directional fibre breakup, a few brighter individual filaments.
        q=U+.031*sin(2*V+sin(U*5))+.023*sin(3*V+U*4)
        locks=.46*sin(13*q+.67*sin(U*4))+.32*cos(23*q+.31*sin(3*V))+.21*sin(41*q+1.57*cos(U*7))
        fibres=.48*cos(92*q+.71*cos(U*12))+.33*sin(147*q)+.19*sin(203*q)
        filament=line(center(7*q/tau),.021)*(.33+.61*sin(V+U*4)**2)
        a=.954+.039*locks+.013*fibres+.054*filament
        color=rgb(a+.016,a-.021+.021*locks+.026*filament,a+.006)
        height=.081*locks+.012*fibres+.068*filament;rough=.47-.08*locks-.086*filament;strength=1.66
    elif name=='Garnet':
        # Radial coordinates are angle and distance from the pupil.
        a=U+.021*sin(V*2+U*11)+.04*sin(8*U+V)
        f=.33*sin(52*a)+.3*cos(77*a)+.23*sin(122*a)+.14*sin(23*a+V*3)
        flare=sat(f*1.42+.17)*line(v-.63,.27)
        ring=.57*line(v-.404-.025*sin(14*U),.027)+.95*line(v-.857,.015)
        lb=.77+.14*line(v-.71,.22)+.081*f
        color=rgb(lb+.19*flare+.21*ring,lb-.19+.39*flare+.24*ring,lb+.1*flare-.19*ring)
        height=.064*flare+.08*ring;rough=.205-.094*flare;strength=.92
    elif name=='Enamel':
        shade=(1+sin(11*U+.34*sin(9*V)))*.5
        f=sat(shade*8-4.1)*line(v-.43,.31)
        color=rgb(.9+.13*f,.76+.21*f,.83+.17*f)
        height=.029*shade;rough=.194+.11*f;metal=.15;strength=.9
    elif name=='Porcelain':
        # A soft under-lid tint and a translucent flush; UV seam falls on the nose.
        x=abs(center(u));eye=line(x-.068,.046)*line(v-.468,.065)
        cheek=line(x-.101,.048)*line(v-.282,.051)
        nose=line(x,.016)*line(v-.254,.036)
        freckle=0
        for xc,yc in [(.071,.274),(.095,.264),(.091,.285),(.133,.284),(.084,.257)]:
            freckle=freckle+line(x-xc,.0017)*line(v-yc,.0029)
        color=rgb(.999-.045*eye-.09*freckle,1-.115*eye-.109*cheek-.082*nose-.22*freckle,1-.067*eye-.056*cheek-.039*nose-.19*freckle)
        height=.081*cheek+.038*nose;rough=.76-.18*nose-.06*cheek;strength=.71
    else:raise KeyError(name)
    dx=np.roll(height,1,1)-np.roll(height,-1,1)
    dy=np.roll(height,1,0)-np.roll(height,-1,0)
    gradient=rgb(dx*strength,dy*strength,1)
    normal=.5+.5*gradient/np.linalg.norm(gradient,axis=2,keepdims=True)
    mr=rgb(1,rough,metal)
    return color,normal,mr

@lru_cache(maxsize=32)
def generate(name):
    files=[folder/(name+'_'+part+'.png') for part in ('Base','Normal','RoughMetal')]
    if not all(p.is_file() and p.stat().st_mtime>Path(__file__).stat().st_mtime for p in files):
        w,h={'Brocade':(2048,512),'Rosette':(2048,256),'Nightfall':(1024,2048),'Velours':(1024,1024),
            'Garnet':(1024,512),'Peony':(1024,1024),'Porcelain':(1024,512),
            'Shell':(1024,1024),'JetTwill':(512,1024),'LoopKnit':(1024,1024),'KidLeather':(1024,1024),'Cashmere':(512,1024),'Enamel':(256,256),'Ribbon':(512,512)}[name]
        u=(np.arange(w,dtype='f')[None,:]+.5)/w;v=(np.arange(h,dtype='f')[:,None]+.5)/h
        for p,a in zip(files,maps(name,u,v)):png(p,a)
    images=[]
    for i,p in enumerate(files):
        image=bpy.data.images.load(str(p))
        if i:image.colorspace_settings.name='Non-Color'
        image.pack()
        images.append(image)
    return images

def fabric(name,group,kind):
    if name.startswith(('CloudShell','CloudSleeve','CloudHood','CloudCuffs','CloudPiping')):return 'Shell'
    if name.startswith(('CityTwill','CloudTrim','CloudLining','FlightPocket')):return 'JetTwill'
    if name.startswith(('Ribbed','CottonCord')):return 'LoopKnit'
    if name.startswith('Trainer'):return 'KidLeather'
    if name=='Porcelain':return 'Porcelain'
    if name.startswith('Cornea'):return 'Garnet'
    if kind=='ink':return None
    if name.startswith(('Lacquered','Gaiters')):return 'KidLeather'
    if name.startswith('Stockings'):return 'Cashmere'
    if name.startswith(('Lace','IvoryPetticoat','SleeveEpaulette','Collarette','Organza')):return 'Rosette'
    if name in ('Peplum','SecondFlounce','KnifePleats','CopperFrill','Overtunic','FestivalHem'):return 'Brocade'
    if name=='VelvetTrain':return 'Nightfall'
    if name.startswith(('TailoredVelvet','PagodaCuffs','MoonSleeve','Sleeve.','GarnetInset','Canopy','Vest')):return 'Velours'
    if kind=='hair' and not name.startswith('Familiar'):return 'Peony'
    if kind=='ruby':return 'Enamel'
    if kind=='satin' and group not in ('Portrait','Hands'):return 'Ribbon'
    return None

active=[]
def connect(mat,source,bsdf,piece):
    key=fabric(piece.name,piece.group,piece.kind)
    if not key:return
    tree=mat.node_tree
    tex=[]
    for i,image in enumerate(generate(key)):
        node=tree.nodes.new('ShaderNodeTexImage')
        node.image=image;node.location=(-1020,350-330*i)
        node.label=image.name
        tex.append(node)
    tree.links.new(tex[0].outputs[0],bsdf.inputs['Base Color'])
    normal=tree.nodes.new('ShaderNodeNormalMap')
    normal.location=(-540,-80)
    tree.links.new(tex[1].outputs[0],normal.inputs['Color'])
    tree.links.new(normal.outputs[0],bsdf.inputs['Normal'])
    separate=tree.nodes.new('ShaderNodeSeparateColor')
    separate.location=(-540,-440)
    tree.links.new(tex[2].outputs[0],separate.inputs[0])
    tree.links.new(separate.outputs[1],bsdf.inputs['Roughness'])
    tree.links.new(separate.outputs[2],bsdf.inputs['Metallic'])
    active.append((tree,source,tex[0],bsdf))

def for_blender():
    # The glTF exporter multiplies COLOR_0 automatically. Make that multiply
    # explicit in the editable Blender graph after exporting the skinned GLB.
    for tree,source,tex,bsdf in active:
        m=tree.nodes.new('ShaderNodeMixRGB')
        m.location=(-165,365)
        m.blend_type='MULTIPLY';m.inputs[0].default_value=1
        tree.links.new(tex.outputs[0],m.inputs[1]);tree.links.new(source.outputs[0],m.inputs[2])
        tree.links.new(m.outputs[0],bsdf.inputs['Base Color'])
        bsdf.location=(150,300)
        tree.nodes.get('Material Output').location=(490,300)

