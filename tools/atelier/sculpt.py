"""Mesh tools for the Krul character. Dimensions are given in centimetres, +Z toward the viewer."""
import bpy
import textiles
import numpy as np
from mathutils import Vector, Matrix, Euler
from math import sin,cos,tau,pi,sqrt,exp,atan2,asin
from functools import lru_cache

def clamp(x,a=0,b=1):
    return min(b,max(a,x))

def smooth(x):
    v=clamp(x)
    return v*v*(3-2*v)

def mix(a,b,t):
    return a+(b-a)*t

def xyz(v):
    return (v[0]*.01,-v[2]*.01,v[1]*.01)

def hexcolor(c):
    return Vector(((c>>16)/255,((c>>8)&255)/255,(c&255)/255))

def interpolate(points,t):
    # Centripetal-style cubic, parameterized per artist-defined cross-section.
    t=clamp(t)*(len(points)-1)
    i=min(int(t),len(points)-2)
    x=t-i
    p,q=points[i],points[i+1]
    d=(q-points[max(0,i-1)])*.5 if i else q-p
    e=(points[min(i+2,len(points)-1)]-p)*.5 if i+2<len(points) else q-p
    return p+(q-p)*smooth(x)+d*x*(1-x)**2-e*x*x*(1-x)

def sample_profile(rows,h):
    if h<=rows[0][0]:return rows[0]
    for i,b in enumerate(rows[1:]):
        if h<=b[0]:
            a=rows[i]
            return interpolate(rows,(i+(h-a[0])/(b[0]-a[0]))/(len(rows)-1))
    return rows[-1]

def weights(keys,t):
    if t<=keys[0][0]:return keys[0][1]
    for (a,one),(b,two) in zip(keys,keys[1:]):
        if t<=b:
            if one==two:return one
            f=smooth((t-a)/(b-a))
            return {one:1-f,two:f}
    return keys[-1][1]

bones={}
parts={}
collections={}
def joint(name,parent,a,b):
    if name in bones:raise ValueError(name)
    bones[name]=(parent,a,b)
    return name

def region(name,group,bind,kind='fabric'):
    if name not in parts:parts[name]=Piece(name,group,kind)
    obj=parts[name]
    obj.bind=bind
    return obj

def sit_folds(pt):
    x,y,z=pt
    # In a seated pose the front folds rest on the thighs while the heavy side
    # pleats still hang down. The projection preserves each layer's small ripples.
    radial=sqrt(x*x+(z*1.257)**2)
    facing=z*1.257/max(.01,radial)
    front=smooth((facing-.12)/.51)
    outer=clamp((abs(x)-12)/17)
    depth=(92.4-y)/33.2
    v=clamp(depth)
    softness=smooth((92.55-y)/9)
    pleat=radial-(13.7+v*18.6)
    top=94.81-.16*max(0,z-11)-6.83*v*v+.57*pleat-3.1*outer
    top-=5.1*smooth((v-.81)/.26)
    lift=(top-y)*front*softness
    reach=(max(0,12.42+34.61*v+pleat*.36-z))*front*softness
    # Pull the extreme sides away from the cushion and let the back drop in folds.
    return (x*(1+.085*outer*softness),y+lift,z+reach+3.45*outer*softness)

class Piece:
    def __init__(self,name,group,kind):
        self.name=name
        self.group=group
        self.kind=kind
        self.coords=[]
        self.colors=[]
        self.weights=[]
        self.quads=[]
        self.uv=[]
        self.shapes={}

    def vertex(self,point,tint,uv,mods):
        idx=len(self.coords)
        self.coords.append(xyz(point))
        self.uv.append(uv)
        self.colors.append(tuple(tint))
        bind=self.bind(Vector(point)) if callable(self.bind) else self.bind
        mapping={bind:1} if isinstance(bind,str) else bind
        self.weights.append(mapping)
        if point[1]<92.56 and any(k.startswith(('Pleat.','Flounce.','WaistTie.')) for k in mapping):
            self.shapes.setdefault('Seated',{})[idx]=xyz(sit_folds(point))
            x,y,z=point
            grip=smooth((90-y)/19)*smooth((abs(x)-6)/24)
            # Curtsy: the cloth gathers at each fingertip and falls back under gravity.
            side='L' if x>0 else 'R'
            grabbed=(x*(1+.127*grip),y+grip*(5.2+1.6*cos(z*.31)),z+grip*(.63*sin(x*.42)+1.4))
            self.shapes.setdefault('Gather.'+side,{})[idx]=xyz(grabbed)
        if self.group!='Hands' and point[1]<91 and any(k.startswith(('Cuff.','Forearm.')) for k in mapping):
            # Velvet slides back along each forearm independently when the wrists
            # rise. The pleats, pearls and each button follow the same local rail.
            x,y,z=point
            side=1 if x>0 else -1
            base=self.name.startswith(('Sleeve.','WristBand.','WristCord.','CloudSleeve.','RibbedCuff.','CloudCuffs'))
            q=smooth((90-y)/11.9)
            retreat=(2.51 if base else 4.84)*q
            squeeze=1-(.114 if base else .209)*q
            slide=(98.91-y)/20.11
            ax=side*(21.57+6.2*slide)
            az=2.37+8.93*slide
            pulled=(ax+(x-ax)*squeeze-side*.3083*retreat,y+retreat,az+(z-az)*squeeze-.4441*retreat)
            self.shapes.setdefault('SleeveSlide.'+('L' if side>0 else 'R'),{})[idx]=xyz(pulled)
        if self.group=='Sunshade' and 'CanopyPivot' in mapping:
            # Slide the ribs inward and down the shaft as the umbrella folds.
            # Keep the finial and spindle on the pivot.
            x,y,z=point
            rho=sqrt(x*x+z*z)
            t=clamp(rho/46)
            theta=atan2(x,z)
            span=t*(.187+.42*sin(theta*6)**2)
            open_r=1-.902*smooth(rho/5.4)
            fold_r=open_r*(.91+.14*cos(theta*12))
            drop=(sqrt(rho*rho+(60-y)**2)+span*3.1)
            folded=(x*fold_r,mix(y,60-drop,smooth(rho/5.4)),z*fold_r)
            self.shapes.setdefault('CanopyFold',{})[idx]=xyz(folded)
        if self.name.startswith(('SleeveEpaulette','EpaulettePiping')):
            x,y,z=point
            strength=smooth((124.13-y)/4.3)
            self.shapes.setdefault('ShoulderLace',{})[idx]=xyz((x+(1 if x>0 else -1)*.86*strength,y+1.27*strength,z+.6*strength))
        if mods:
            for name,p in mods.items():
                self.shapes.setdefault(name,{})[idx]=xyz(p)

    def surface(self,n,m,fn,wrap=True,flip=False):
        first=len(self.coords)
        size=n if wrap else n+1
        for j in range(m+1):
            for i in range(size):
                u,v=i/n,j/m
                value=fn(u,v)
                pos,col=value[:2]
                self.vertex(pos,col,(u,v),value[2] if len(value)>2 else None)
        for j in range(m):
            for i in range(n):
                a=first+j*size+i
                b=first+j*size+(i+1)%size
                self.quads.append((a,a+size,b+size,b) if flip else (a,b,b+size,a+size))

    def ellipsoid(self,p,r,color,rot=(0,0,0),n=18,m=10):
        origin=Vector(p)
        matrix=Euler(rot).to_matrix()
        def f(u,v):
            a=u*tau
            phi=(v-.5)*3.1414
            c=cos(phi)
            d=Vector((sin(a)*c*r[0],sin(phi)*r[1],cos(a)*c*r[2]))
            return origin+matrix@d,color
        self.surface(n,m,f)

    def sweep(self,points,col,width,depth=None,steps=16,n=8,axis=(0,0,1),twist=0,paint=None):
        path=list(map(Vector,points))
        frames=[]
        for k in range(steps+1):
            t=k/steps
            p=interpolate(path,t)
            tangent=(interpolate(path,t+.0001)-interpolate(path,t-.0001)).normalized()
            if k==0:
                x=Vector(axis).cross(tangent)
                if x.length<.05:x=Vector((1,0,0)).cross(tangent)
            else:
                x=last-tangent*last.dot(tangent)
            last=x.normalized()
            x=Matrix.Rotation(twist*t,3,tangent)@last
            z=tangent.cross(x)
            w=width(t) if callable(width) else width
            d=w if depth is None else depth(t) if callable(depth) else depth
            frames.append((p,x*w,z*d))
        def f(u,t):
            p,x,z=frames[round(t*steps)]
            a=u*tau
            point=p+x*sin(a)+z*cos(a)
            return point,paint(a,t,point) if paint else col
        self.surface(n,steps,f,True,True)

    def bands(self,rows,color,n=40,m=24,modify=None):
        path=list(map(np.array,rows))
        def f(u,v):
            y,rx,rz,x,z=interpolate(path,v)
            a=u*tau
            p=Vector((x+rx*sin(a),y,z+rz*cos(a)))
            return modify(p,a,v) if modify else (p,color)
        self.surface(n,m,f)

    def build(self,rig):
        mesh=bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.coords,[],self.quads)
        mesh.update()
        mesh.polygons.foreach_set('use_smooth',np.ones(len(mesh.polygons),dtype=bool))
        uv=mesh.uv_layers.new(name='Surface')
        idx=np.empty(len(mesh.loops),dtype=np.int32)
        mesh.loops.foreach_get('vertex_index',idx)
        values=np.array(self.uv,np.float32)[idx].reshape(-1,4,2)
        seam=np.ptp(values[:,:,0],axis=1)>.55
        subset=values[seam]
        subset[:,:,0]+=subset[:,:,0]<.5
        values[seam]=subset
        uv.data.foreach_set('uv',values.ravel())
        color=mesh.color_attributes.new(name='Pigment',type='BYTE_COLOR',domain='POINT')
        rgb=np.clip(np.array(self.colors,np.float32),0,1)
        rgba=np.column_stack([rgb,np.ones(len(rgb),dtype=np.float32)])
        color.data.foreach_set('color_srgb',rgba.ravel())
        mat=bpy.data.materials.new(self.name)
        mat.use_nodes=True
        nodes=mat.node_tree.nodes
        shader=nodes.get('Principled BSDF')
        source=nodes.new('ShaderNodeVertexColor')
        source.layer_name='Pigment'
        source.location=(-460,270)
        mat.node_tree.links.new(source.outputs[0],shader.inputs['Base Color'])
        shader.inputs['Roughness'].default_value={'hair':.52,'metal':.3,'ruby':.27,'satin':.47}.get(self.kind,.77)
        shader.inputs['Metallic'].default_value={'metal':.6,'ruby':.2,'satin':.08}.get(self.kind,0)
        textiles.connect(mat,source,shader,self)
        mat.diffuse_color=(*((rgb.mean(axis=0))**2.2),1)
        mesh.materials.append(mat)
        obj=bpy.data.objects.new(self.name,mesh)
        obj['section']=self.group
        obj['finish']=self.kind
        if self.group not in collections:
            group=bpy.data.collections.new(self.group)
            bpy.context.scene.collection.children.link(group)
            collections[self.group]=group
        collections[self.group].objects.link(obj)
        obj.parent=rig
        groups={}
        for i,binding in enumerate(self.weights):
            total=sum(binding.values())
            assert total>.9999 and total<1.0001 and max(binding.values())>.001,(self.name,i,binding)
            for key,amount in binding.items():
                if amount<=.00001:continue
                if key not in bones:raise KeyError((key,self.name))
                if key not in groups:groups[key]=obj.vertex_groups.new(name=key)
                groups[key].add([i],amount/total,'REPLACE')
        if self.shapes:
            obj.shape_key_add(name='Basis')
            for name,edit in self.shapes.items():
                shape=obj.shape_key_add(name=name,from_mix=False)
                for i,p in edit.items():shape.data[i].co=p
        mod=obj.modifiers.new('Deform / Krul','ARMATURE')
        mod.object=rig
        return obj

def assemble():
    arm=bpy.data.armatures.new('Krul • Armature')
    rig=bpy.data.objects.new('Krul_Rig',arm)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active=rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    for key,(parent,a,b) in bones.items():
        bone=arm.edit_bones.new(key)
        bone.head=xyz(a)
        bone.tail=xyz(b)
        if parent:bone.parent=arm.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    arm.display_type='STICK'
    rig.show_in_front=False
    for part in parts.values():
        if part.coords:part.build(rig)
    bpy.context.view_layer.update()
    return rig

