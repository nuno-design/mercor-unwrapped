"""Reconstruct the remaining Figma illustrations as editable, solid Blender models.

Run prepare-vector-models.mjs first. Original contours become extruded solids;
vector fills, strokes and gradients become vertex-painted surfaces on those
solids. No illustration image, camera-facing card, or image texture is used.
"""
from pathlib import Path
import bpy, json, math, struct, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
import numpy as np
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets/models'; ART=ROOT/'.artifacts'; OUT.mkdir(exist_ok=True)
VIEW=Vector((1,-1,1)).normalized(); SQ=math.sqrt(3)/2
bpy.context.preferences.filepaths.save_version=0

def linear(v): return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4

def plane(axis,value,p):
    u,v=p; s=(u-260)/SQ
    if axis=='y': x,y=s-value,value; z=400+(x-y)/2-v
    elif axis=='x': x,y=value,s-value; z=400+(x-y)/2-v
    else: z=value; d=2*(v-400+z); x,y=(s+d)/2,(s-d)/2
    return Vector((x,y,z))

def patch_glb(path):
    raw=path.read_bytes(); length=struct.unpack_from('<I',raw,12)[0]; doc=json.loads(raw[20:20+length])
    for m in doc.get('materials',[]):
        m.pop('emissiveFactor',None)
        m['pbrMetallicRoughness']={'baseColorFactor':[1,1,1,1],'metallicFactor':0,'roughnessFactor':1}
        m.setdefault('extensions',{})['KHR_materials_unlit']={};m['doubleSided']=m['name']!='Rear caps'
        if 'translucent' in m['name']:m['alphaMode']='BLEND'
    for m in doc['meshes']:
        for p in m['primitives']:
            if 'COLOR_1' in p['attributes']:p['attributes']['COLOR_0']=p['attributes'].pop('COLOR_1')
    # Unlit illustration meshes do not need normals or duplicate color layers.
    # Weld equal painted vertices and repack only the attributes used at runtime.
    original_accessors=doc['accessors'];original_views=doc['bufferViews'];binary=raw[28+length:]
    packed=bytearray();views=[];accessors=[]
    def read(index):
        a=original_accessors[index];v=original_views[a['bufferView']]
        size={5121:1,5123:2,5125:4,5126:4}[a['componentType']]*{'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']]
        offset=v.get('byteOffset',0)+a.get('byteOffset',0);stride=v.get('byteStride',size)
        return a,[binary[offset+i*stride:offset+i*stride+size] for i in range(a['count'])]
    def write(data,description,target):
        packed.extend(b'\0'*(-len(packed)%4));offset=len(packed);packed.extend(data)
        view=len(views);views.append({'buffer':0,'byteOffset':offset,'byteLength':len(data),'target':target})
        a={k:v for k,v in description.items() if k not in ['bufferView','byteOffset']};a['bufferView']=view
        index=len(accessors);accessors.append(a);return index
    for m in doc['meshes']:
        for p in m['primitives']:
            pa,positions=read(p['attributes']['POSITION']);ca,colors=read(p['attributes']['COLOR_0']);ia,ix=read(p['indices'])
            mapping=[];lookup={};vv=[];cc=[]
            for pos,col in zip(positions,colors):
                key=(*[round(v,5) for v in struct.unpack('<fff',pos)],col)
                if key not in lookup:lookup[key]=len(vv);vv.append(pos);cc.append(col)
                mapping.append(lookup[key])
            fmt={5121:'B',5123:'H',5125:'I'}[ia['componentType']]
            indices=[mapping[struct.unpack('<'+fmt,v)[0]] for v in ix]
            component=5123 if len(vv)<65536 else 5125;index_fmt='H' if component==5123 else 'I'
            p['attributes']={'POSITION':write(b''.join(vv),{**pa,'count':len(vv)},34962),'COLOR_0':write(b''.join(cc),{**ca,'count':len(cc)},34962)}
            p['indices']=write(struct.pack('<'+index_fmt*len(indices),*indices),{'componentType':component,'count':len(indices),'type':'SCALAR'},34963)
    packed.extend(b'\0'*(-len(packed)%4));doc['bufferViews']=views;doc['accessors']=accessors;doc['buffers']=[{'byteLength':len(packed)}]
    doc['extensionsUsed']=list(set(doc.get('extensionsUsed',[])+['KHR_materials_unlit']))
    chunk=json.dumps(doc,separators=(',',':')).encode();chunk+=b' '*(-len(chunk)%4);rest=struct.pack('<II',len(packed),0x004E4942)+packed
    path.write_bytes(struct.pack('<III',0x46546C67,2,20+len(chunk)+len(rest))+struct.pack('<II',len(chunk),0x4E4F534A)+chunk+rest)

class Builder:
    def __init__(self,key):
        self.key=key; self.data=json.loads((ART/f'vector-models/{key}.json').read_text())
        self.primitives=self.data['primitives'];self.pad=(520-self.data['viewBox'][3])/2
        for p in self.primitives:
            for v in p['points']:v[1]+=self.pad
            for loop in p['contours']:
                for v in loop:v[1]+=self.pad
        self.fills={p['index']:p for p in self.primitives if p['type']=='fill'}
        self.parts={};self.mapping={};self.surface_names={};self.buckets={};self.skips=set();self.cuts={};self.analytic={}
        bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
        bpy.ops.object.empty_add(type='PLAIN_AXES');self.root=bpy.context.object;self.root.name='Mercor '+key;self.root.scale=(.01,)*3
        self.materials=[]
        for translucent in [False,True]:
            mat=bpy.data.materials.new('Vector paint'+(' translucent' if translucent else ' opaque'));mat.use_nodes=True
            n=mat.node_tree.nodes;n.clear();out=n.new('ShaderNodeOutputMaterial');em=n.new('ShaderNodeEmission');vc=n.new('ShaderNodeVertexColor');vc.layer_name='Illustration'
            mat.node_tree.links.new(vc.outputs['Color'],em.inputs['Color'])
            if translucent:
                t=n.new('ShaderNodeBsdfTransparent');mix=n.new('ShaderNodeMixShader')
                mat.node_tree.links.new(vc.outputs['Alpha'],mix.inputs[0]);mat.node_tree.links.new(t.outputs[0],mix.inputs[1]);mat.node_tree.links.new(em.outputs[0],mix.inputs[2]);mat.node_tree.links.new(mix.outputs[0],out.inputs['Surface'])
            else:mat.node_tree.links.new(em.outputs[0],out.inputs['Surface'])
            self.materials.append(mat)
        rear=self.materials[0].copy();rear.name='Rear caps';rear.use_backface_culling=True
        n=rear.node_tree.nodes;out=next(x for x in n if x.type=='OUTPUT_MATERIAL');em=next(x for x in n if x.type=='EMISSION')
        geo=n.new('ShaderNodeNewGeometry');trans=n.new('ShaderNodeBsdfTransparent');mix=n.new('ShaderNodeMixShader')
        rear.node_tree.links.new(geo.outputs['Backfacing'],mix.inputs[0]);rear.node_tree.links.new(em.outputs[0],mix.inputs[1]);rear.node_tree.links.new(trans.outputs[0],mix.inputs[2]);rear.node_tree.links.new(mix.outputs[0],out.inputs['Surface'])
        self.materials.append(rear)
    def add(self,name,verts,faces,colors,transparent=False):
        if not faces:return
        k=(name,transparent)
        if k not in self.buckets:self.buckets[k]=[[],[],[]]
        vv,ff,cc=self.buckets[k];base=len(vv);vv.extend(verts);ff.extend([tuple(base+i for i in f) for f in faces]);cc.extend(colors)
    def solid(self,name,index,axis,value,extrusion,indices=(),color=(.91,.90,.99,1),render=True):
        p=self.fills[index];front=[plane(axis,value,v) for v in p['points']];d=Vector(extrusion)
        verts=front+[v+d for v in front];N=len(front)
        faces=list(p['faces'])+[tuple(N+i for i in reversed(f)) for f in p['faces']]
        sides=[]
        for contour in p['contours']:
            for a,b in zip(contour,contour[1:]+contour[:1]):
                if Vector(a)==Vector(b):continue
                pa,pb=plane(axis,value,a),plane(axis,value,b);q=len(verts)
                verts.extend([pa,pb,pb+d,pa+d]);face=(q,q+1,q+2,q+3);faces.append(face);sides.append(face)
        tree=BVHTree.FromPolygons(verts,faces,all_triangles=False)
        axis_index='xyz'.index(axis)
        self.parts[name]={'tree':tree,'axis':axis,'value':value,'limits':sorted([value,value+d[axis_index]])}
        if render:
            # The projected vector surface supplies the visible side walls.
            # Cap its rear with the correctly oriented, culled reverse face.
            self.add(name+' rear cap',verts,[tuple(N+i for i in f) for f in p['faces']],[color]*len(verts),2)
            # Preserve the construction solid separately in the editable file.
            data=bpy.data.meshes.new(name+' construction');data.from_pydata(verts,[],faces);data.update()
            solid=bpy.data.objects.new(name+' construction',data);bpy.context.collection.objects.link(solid);solid.parent=self.root
            solid.hide_render=True;solid.hide_set(True);solid['construction_only']=True
        self.assign(indices,name)
        self.mapping[index]=(axis,value,name)
        return name
    def custom_solid(self,name,contour,axis,value,extrusion):
        from mathutils.geometry import tessellate_polygon
        loop=[Vector((*p,0)) for p in contour]
        triangles=tessellate_polygon([loop]);points=[list(p[:2]) for p in loop]
        lookup={tuple(v):i for i,v in enumerate(loop)}
        temp=-len(self.fills)-1
        self.fills[temp]={'points':points,'faces':[[v if isinstance(v,int) else lookup[tuple(v)] for v in f] for f in triangles],'contours':[points]}
        return self.solid(name,temp,axis,value,extrusion,render=False)
    def assign(self,indices,surface):
        for i in indices:self.mapping[i]=surface
    def flat(self,indices,axis,value,name):self.assign(indices,(axis,value,name))
    def corner(self,name,u,v,z):
        center=plane('z',z,(u,v));s=1/math.sqrt(3)
        self.cuts[name]=[(1,0,-u),(-s,1,s*u-v),(s,1,-s*u-v)]
        def sample(p):
            if p[1]<=v-s*abs(p[0]-u):return plane('z',z,p)
            return plane('y',center.y,p) if p[0]<u else plane('x',center.x,p)
        self.analytic[name]=sample
    def crease_split(self,points,faces,colors,lines):
        points=list(points);colors=list(colors)
        for a,b,c in lines:
            next_faces=[]
            for face in faces:
                values=[a*points[i][0]+b*points[i][1]+c for i in face]
                if min(values)>=-1e-7 or max(values)<=1e-7:next_faces.append(face);continue
                for sign in [-1,1]:
                    polygon=[]
                    for j,i in enumerate(face):
                        k=face[(j+1)%3];vi=values[j]*sign;vk=values[(j+1)%3]*sign
                        if vi>=0:polygon.append(i)
                        if (vi>=0)!=(vk>=0):
                            t=vi/(vi-vk);n=len(points)
                            points.append([x+(y-x)*t for x,y in zip(points[i],points[k])]);colors.append([x+(y-x)*t for x,y in zip(colors[i],colors[k])]);polygon.append(n)
                    for j in range(1,len(polygon)-1):next_faces.append((polygon[0],polygon[j],polygon[j+1]))
            faces=next_faces
        return points,faces,colors
    def sample(self,name,p):
        if name in self.analytic:return self.analytic[name](p)
        part=self.parts[name];base=plane('y',0,p)
        def bounded(point):
            axis=part['axis'];value=point['xyz'.index(axis)];low,high=part['limits']
            return plane(axis,max(low,min(high,value)),p)
        hit,normal,_,_=part['tree'].ray_cast(base+VIEW*2500,-VIEW,5000)
        if hit is not None:return bounded(hit)
        # Fine SVG strokes extend half a pixel outside their solid. Continue the
        # nearest face's plane so the exact vector edge is preserved in 3D.
        for r in [1.2,3,7,16,35]:
            for du,dv in [(r,0),(-r,0),(0,r),(0,-r),(r,r),(-r,-r)]:
                origin=plane('y',0,(p[0]+du,p[1]+dv))
                h,n,_,_=part['tree'].ray_cast(origin+VIEW*2500,-VIEW,5000)
                if h is not None and abs(n.dot(VIEW))>.05:
                    return bounded(base+VIEW*((h-base).dot(n)/VIEW.dot(n)))
        return plane(part['axis'],part['value'],p)
    def project(self,surface,p):
        if isinstance(surface,tuple):return plane(surface[0],surface[1],p)
        if isinstance(surface,list):
            hits=[];base=plane('y',0,p)
            for n in surface:
                h,_,_,_=self.parts[n]['tree'].ray_cast(base+VIEW*2500,-VIEW,5000)
                if h is not None:hits.append(h)
            if hits:return max(hits,key=lambda h:(h-base).dot(VIEW))
            # L-shaped laptop: retain the exact screen plane above its hinge.
            if hasattr(self,'laptop_hinge'):return self.sample('Display frame' if p[1] < 224.8+(self.laptop_hinge-p[0])*.57735 else 'Laptop base',p)
            return self.sample(surface[0],p)
        return self.sample(surface,p)
    def build(self):
        for sequence,p in enumerate(self.primitives):
            i=p['index']
            if i in self.skips:continue
            surface=self.mapping.get(i,('z',0,'Ground'))
            name=self.surface_names.get(i,surface[2] if isinstance(surface,tuple) else ('Housing' if isinstance(surface,list) else surface))
            # Tiny camera-direction offsets avoid z fighting without altering
            # the source silhouette, even for superimposed gradient fills.
            offset=VIEW*(.006*sequence+.02)
            points,faces,colors=self.blurred(p) if p['blur'] and p['type']=='fill' else (p['points'],p['faces'],p['colors'])
            if name in self.cuts:points,faces,colors=self.crease_split(points,faces,colors,self.cuts[name])
            verts=[self.project(surface,v)+offset for v in points]
            transparent=any(c[3]<.999 for c in colors)
            self.add(name+' painted '+('lines' if p['type']=='stroke' else 'faces'),verts,faces,colors,transparent)
        for (name,transparent),(verts,faces,colors) in self.buckets.items():
            data=bpy.data.meshes.new(name);data.from_pydata(verts,[],faces);data.update()
            ob=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(ob);ob.parent=self.root
            data.materials.append(self.materials[int(transparent)])
            attr=data.color_attributes.new(name='Illustration',type='FLOAT_COLOR',domain='POINT')
            for n,c in enumerate(colors):attr.data[n].color=(*[linear(x) for x in c[:3]],c[3])
        self.root['source_vector']='assets/art-'+self.key+'.svg'
        self.root['construction']='Closed extruded contours, painted 3D surfaces, preserved vector gradients'
        center=Vector((0,0,1.4));bpy.ops.object.camera_add(location=center+Vector((6,-6,6)))
        cam=bpy.context.object;cam.name='Matched isometric camera';cam.rotation_euler=(center-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=5.2*math.sqrt(2/3)
        s=bpy.context.scene;s.camera=cam;s.render.engine='CYCLES';s.cycles.samples=12;s.cycles.use_denoising=False
        s.world.color=(1,1,1);s.world.use_nodes=True;s.world.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1)
        s.render.resolution_x=s.render.resolution_y=800;s.render.resolution_percentage=100;s.view_settings.view_transform='Standard';s.view_settings.look='None';s.render.image_settings.file_format='PNG'
        s.render.filepath=str(ART/f'{self.key}-blender.png')
        bpy.ops.object.select_all(action='DESELECT');self.root.select_set(True)
        for ob in self.root.children_recursive:
            if not ob.get('construction_only'):ob.select_set(True)
        bpy.context.view_layer.objects.active=self.root
        bpy.ops.wm.save_as_mainfile(filepath=str(OUT/f'mercor-{self.key}.blend'))
        path=OUT/f'mercor-{self.key}.glb'
        bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',use_selection=True,export_apply=True,export_materials='EXPORT',export_yup=True,export_animations=False,export_cameras=False,export_lights=False,export_extras=True)
        patch_glb(path);bpy.ops.render.render(write_still=True)
        print('FINISHED',self.key,'meshes',len(self.buckets),'bytes',path.stat().st_size)

    def blurred(self,p):
        # Gaussian contact shadows as translucent geometry, not image textures.
        sigma=p['blur'];step=max(1.5,sigma*1.5);a=np.array(p['points']);lo=a.min(axis=0)-sigma*3;hi=a.max(axis=0)+sigma*3
        xs=np.linspace(lo[0],hi[0],math.ceil((hi[0]-lo[0])/step)+1);ys=np.linspace(lo[1],hi[1],math.ceil((hi[1]-lo[1])/step)+1)
        xx,yy=np.meshgrid(xs,ys);points=np.column_stack([xx.ravel(),yy.ravel()]);inside=np.zeros(len(points),dtype=bool);dist=np.full(len(points),float('inf'))
        for loop in p['contours']:
            for aa,bb in zip(loop,loop[1:]+loop[:1]):
                aa=np.array(aa);bb=np.array(bb);edge=bb-aa;dd=np.dot(edge,edge)
                if dd<1e-10:continue
                t=np.clip(((points-aa)*edge).sum(axis=1)/dd,0,1);d=np.linalg.norm(points-(aa+t[:,None]*edge),axis=1);dist=np.minimum(dist,d)
                if abs(bb[1]-aa[1])>1e-9:inside ^= ((aa[1]>points[:,1]) != (bb[1]>points[:,1])) & (points[:,0] < (bb[0]-aa[0])*(points[:,1]-aa[1])/(bb[1]-aa[1])+aa[0])
        tree=KDTree(len(p['points']))
        for i,v in enumerate(p['points']):tree.insert((v[0],v[1],0),i)
        tree.balance();colors=[]
        for q,d,yes in zip(points,dist,inside):
            _,i,_=tree.find((q[0],q[1],0));c=list(p['colors'][i]);c[3]*=.5*(1+math.erf((d if yes else -d)/(sigma*math.sqrt(2))));colors.append(c)
        nx=len(xs);faces=[]
        for y in range(len(ys)-1):
            for x in range(nx-1):
                a=y*nx+x;faces.extend([(a,a+1,a+nx+1),(a,a+nx+1,a+nx)])
        return points.tolist(),faces,colors

def community(b):
    b.solid('Rear shell',4,'y',25,(0,21,0),[3,4])
    b.solid('Front shell',7,'y',4,(0,21,0),[6,7,8])
    b.solid('Rounded flap',10,'y',-8,(0,10,0),[9,10,11])
    b.solid('Front clasp',13,'y',-19,(0,11,0),[12,13],(.60,.60,.97,1))
    b.solid('Handle',17,'y',14,(0,18,0),[16,17],(.64,.63,.98,1))
    b.solid('Left fastening',21,'z',261,(0,0,-7),[20,21],(.65,.64,.98,1))
    b.solid('Right fastening',23,'z',261,(0,0,-7),[22,23],(.65,.64,.98,1))
    b.flat([0,1],'z',-6,'Ground');b.flat([2],'y',25,'Back loop');b.flat([5],'y',4,'Front loop')
    b.flat([14,15,18,19],'z',254,'Handle contact shadows')

def referrals(b):
    b.solid('Rounded platform',5,'z',36,(0,0,-36),range(2,7))
    b.flat([0,1],'z',-.5,'Ground');b.flat([3,7,8,15,16,23,30,31,38,39],'z',36.1,'Card shadows')
    for name,body,front,person,face,y in [('Far card',9,10,13,14,224),('Second card',17,18,21,22,159.5),('Purple card',24,25,28,29,89.5),('Fourth card',32,33,36,37,18.8),('Near card',40,41,44,45,-43.4)]:
        b.solid(name,front,'y',y,(0,30,0),range(body,person),(.94,.93,.99,1) if body!=24 else (.46,.45,.96,1))
        b.solid(name+' person',face,'y',y-11,(0,11,0),[person,face])

def project(b):
    b.solid('Server plinth',3,'z',66,(0,0,-66),range(2,7))
    b.solid('Lower module',11,'z',143,(0,0,-78),[10,11,12,13,14,15,52,55,56])
    b.solid('Purple core',16,'z',189,(0,0,-47),[16,17],(.57,.55,.96,1))
    b.solid('Upper module',19,'z',240,(0,0,-52),range(18,52))
    b.solid('Power dial',8,'y',-105,(0,20,0),[7,8,9])
    b.solid('Control panel',61,'x',64,(-18,0,0),range(60,77))
    b.solid('Upper button',69,'x',70,(-6,0,0),[68,69])
    b.solid('Lower button',71,'x',70,(-6,0,0),[70,71])
    b.flat([0,1],'z',-.5,'Ground');b.flat([6,57,58,59],'y',-90,'Base engraving')
    b.flat(range(20,46),'z',240.1,'Processor contacts')
    b.flat([53,54],'z',240.1,'Upper screw heads')

def growth(b):
    b.solid('Lower plinth',3,'z',28,(0,0,-28),[2,3,4,13,14])
    b.solid('Upper plinth',7,'z',56,(0,0,-28),[6,7,8,9,10,11,12])
    b.solid('Round chart',22,'z',86,(0,0,-30),range(15,28),(.69,.68,.96,1))
    b.solid('First column',29,'y',78,(0,46,0),range(28,34),(.67,.66,.98,1))
    b.solid('Second column',35,'y',78,(0,46,0),range(34,40),(.67,.66,.98,1))
    b.solid('Third column',41,'y',78,(0,46,0),range(40,46),(.67,.66,.98,1))
    b.solid('Achievement medal',48,'y',5,(0,22,0),[46,48,49,50],(.48,.47,.95,1))
    b.solid('Raised checkmark',52,'y',-14,(0,19,0),[51,52])
    b.flat([0,1,47],'z',-.5,'Ground');b.flat([5],'z',28.1,'Platform shadow')
    b.flat(range(18,28),'z',86.1,'Chart segments')
    b.corner('Lower plinth',339.66,381.48,28)
    b.corner('Upper plinth',339.66,333.59,56)
    for name,u,v in [('First column',219.919,140.705),('Second column',269.226,107.591),('Third column',320.076,168.159)]:
        b.corner(name,u,v,plane('y',78,(u,v)).z)

def work(b):
    # The remote-work Figma frame uses the same geometry shifted 10 SVG pixels.
    # Move both horizontal world axes equally to retain its original framing.
    shift=-10/(2*SQ) if b.key=='community' else 0
    b.laptop_hinge=300.64 if b.key=='community' else 310.64
    b.solid('Laptop base',4,'z',15,(0,0,-15),[3,4,5,261])
    b.solid('Display frame',55,'x',-131+shift,(-14,0,0),[55])
    b.solid('Screen glass',263,'x',-130.5+shift,(-1,0,0),range(262,276))
    b.assign([2],['Display frame','Laptop base'])
    b.cuts['Housing']=[(1/math.sqrt(3),1,-(224.8+b.laptop_hinge/math.sqrt(3)))]
    b.flat([0,1],'z',-.5,'Ground');b.flat(range(6,261),'z',16,'Keyboard')
    b.flat([55],'x',-131+shift,'Display frame')
    # Each key is a shallow separate solid; the original tops and edge details
    # remain vector surfaces, including the larger enter and space keys.
    for i in range(210,261):b.solid('Key '+str(i-209),i,'z',17,(0,0,-2),[i],(.72,.72,.97,1))
    b.solid('Floating cursor',277,'x',25+shift,(-39,0,0),[276,277],(.48,.47,.96,1))

def activity(b):
    b.solid('Dashboard housing',6,'y',25,(0,26,0),range(5,27))
    b.flat(range(6,27),'y',25,'Dashboard face')
    b.solid('Raised area chart',28,'y',12,(0,13,0),[27,28],(.55,.54,.96,1))
    bars=[]
    for i in [33,34,35]:
        bars.append(b.solid('Activity bar '+str(i-32),i,'y',12,(0,11,0),[i],(.55,.54,.96,1)))
    b.assign([32],bars)
    b.flat([29,30,31],'y',24.8,'Bar shadows')
    for face in [37,39,41]:b.solid('Window button '+str(face),face,'y',14,(0,11,0),[face-1,face])
    b.flat([0,1],'z',-.5,'Ground');b.flat([2,3,4],'y',25,'Back details')

def domain_expert(b):
    b.solid('Board foot',5,'z',18,(0,0,-18),[3,4,5,6],render=False)
    b.corner('Board foot',284.11,395.1,18)
    b.solid('Board support',8,'y',29,(0,10,0),[8,9])
    b.solid('Presentation board',12,'y',25,(0,20.6,0),[10,11,12,13])
    b.flat([14,15,16,17],'y',24.8,'Lettering shadows')
    # The compound highlight spans all four strips. Keep their painted layers
    # together on the raised board plane, retaining the source painter order.
    b.flat(range(18,32),'y',17.4,'Raised lettering')
    head=b.solid('Expert head',36,'y',-37,(0,24,0),[36],(.58,.56,.96,1))
    body=b.solid('Expert body',37,'y',-37,(0,24,0),[37],(.58,.56,.96,1))
    b.assign([34,35],[head,body])
    b.surface_names.update({34:'Expert figure',35:'Expert figure'})
    b.flat([38,39],'y',-37.01,'Expert outlines')
    b.flat([0,1,2,32,33],'z',-.5,'Ground')
    b.flat([7],'z',18.1,'Support shadow')

FUNCTIONS={'community-briefcase':community,'community':work,'referrals':referrals,'project':project,'growth':growth,'work':work,'work-activity':activity,'domain-expert':domain_expert}
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else list(FUNCTIONS)
for key in args:
    b=Builder(key);FUNCTIONS[key](b);b.build()
