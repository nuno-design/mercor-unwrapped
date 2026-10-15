"""Editable 3D reconstruction of assets/art-earnings.svg.

The original uses isometric projection. Dimensions below are in illustration
units (one unit is 0.01m), so silhouettes can be compared at the same scale.
The soft, illustrated shading is painted into vertex colors, rather than
replacing the model with a billboard. Run with Blender 4.5 in background mode.
"""
from pathlib import Path
import math
import json
import struct
import re
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'assets' / 'models'
PREVIEWS = ROOT / '.artifacts'
OUTPUT.mkdir(parents=True, exist_ok=True)
PREVIEWS.mkdir(exist_ok=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
bpy.context.preferences.filepaths.save_version = 0


def rgb(h):
    return tuple(int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))


def linear(c):
    return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4


def mix(a, b, t):
    t = max(0, min(1, t))
    return tuple(x * (1-t) + y * t for x, y in zip(a, b))


WHITE, LAVENDER = rgb('#FBF9FD'), rgb('#BBB7F7')
PALE, INK = rgb('#E1E0FB'), rgb('#6565FA')


def projection(p):
    x, y, z = p
    return 250 + math.sqrt(3) / 2 * (x + y), 370 + (x-y)/2 - z


def gradient(a, b, ca, cb):
    dx, dy = b[0]-a[0], b[1]-a[1]
    def color(p):
        u, v = projection(p)
        return mix(ca, cb, ((u-a[0])*dx+(v-a[1])*dy)/(dx*dx+dy*dy))
    return color


paint = bpy.data.materials.new('Illustration shading — hand painted vertex colors')
paint.use_nodes = True
nodes = paint.node_tree.nodes
nodes.clear()
out = nodes.new('ShaderNodeOutputMaterial')
emission = nodes.new('ShaderNodeEmission')
vertex = nodes.new('ShaderNodeVertexColor')
vertex.layer_name = 'Illustration'
paint.node_tree.links.new(vertex.outputs['Color'], emission.inputs['Color'])
geometry=nodes.new('ShaderNodeNewGeometry')
transparent_back=nodes.new('ShaderNodeBsdfTransparent')
face_mix=nodes.new('ShaderNodeMixShader')
paint.node_tree.links.new(geometry.outputs['Backfacing'],face_mix.inputs[0])
paint.node_tree.links.new(emission.outputs[0],face_mix.inputs[1])
paint.node_tree.links.new(transparent_back.outputs[0],face_mix.inputs[2])
paint.node_tree.links.new(face_mix.outputs[0],out.inputs['Surface'])
paint.use_backface_culling = True

bpy.ops.object.empty_add(type='PLAIN_AXES')
model = bpy.context.object
model.name = 'MercorPiggyBank'
model.scale = (.01, .01, .01)


def mesh(name, verts, faces, color, smooth=True):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.parent = model
    data.materials.append(paint)
    colors = data.color_attributes.new(name='Illustration', type='FLOAT_COLOR', domain='POINT')
    for i, v in enumerate(verts):
        c = color(v) if callable(color) else color
        colors.data[i].color = (*[linear(ch) for ch in c[:3]], c[3] if len(c)>3 else 1)
    for poly in data.polygons:
        poly.use_smooth = smooth
    return obj


def outline(name, points, color=PALE, radius=.40, closed=True):
    curve = bpy.data.curves.new(name, 'CURVE')
    curve.dimensions = '3D'
    curve.resolution_u = 1
    curve.bevel_depth = radius
    curve.bevel_resolution = 2
    spline = curve.splines.new('POLY')
    spline.points.add(len(points)-1)
    for point, co in zip(spline.points, points):
        point.co = (*co, 1)
    spline.use_cyclic_u = closed
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    obj.parent = model
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target='MESH')
    obj.select_set(False)
    data = obj.data
    data.materials.append(paint)
    colors = data.color_attributes.new(name='Illustration', type='FLOAT_COLOR', domain='POINT')
    for i, v in enumerate(data.vertices):
        c = color(v.co) if callable(color) else color
        colors.data[i].color = (*[linear(ch) for ch in c[:3]], c[3] if len(c)>3 else 1)
    return obj


# The body's silhouette is two round ends connected by a short barrel, exactly
# as in the vector: not a stretched sphere or a box with a separate head.
axis = Vector((83, 0, -10)).normalized()
side = Vector((0, 1, 0))
up = axis.cross(side)
back = Vector((-43, 10, 111))
front = Vector((40, 10, 101))
radius = 98
verts, faces = [], []
rings, segments = 64, 96
for i in range(rings+1):
    theta = math.pi*i/rings
    center = front if theta <= math.pi/2 else back
    for j in range(segments):
        phi = math.tau*j/segments
        p = center + radius * (axis*math.cos(theta) + (side*math.cos(phi)+up*math.sin(phi))*math.sin(theta))
        if theta<=math.pi/2:p.z+=max(0,p.z-front.z)*.11
        verts.append(tuple(p))
for i in range(rings):
    for j in range(segments):
        a=i*segments+j; b=i*segments+(j+1)%segments
        faces.append((a, a+segments, b+segments, b))


def body_color(p):
    u, v = projection(p)
    # Main pale radial gradient from the Figma source, plus restrained contact
    # shading where the legs and ears sit against the rounded body.
    du,dv=u-184.352,v-152.184
    angle=math.radians(51.8031)
    xx=(du*math.cos(angle)+dv*math.sin(angle))/554.298
    yy=(-du*math.sin(angle)+dv*math.cos(angle))/841.252
    base=mix(WHITE,LAVENDER,(math.hypot(xx,yy)-.14805)/(.918269-.14805))
    shadow=0
    for cx,cy,sx,sy,strength in [(268,387,23,43,.63),(180,340,23,45,.28),(291,242,19,46,.17),(369,201,24,16,.2)]:
        shadow+=strength*math.exp(-((u-cx)/sx)**2-((v-cy)/sy)**2)
    return mix(base,rgb('#9790F7'),shadow)


body=mesh('Rounded barrel body',verts,faces,body_color)
body.location=(-14,14,-14)
# Reverse-facing hull supplies a delicate lavender silhouette at every angle.
body_outline=body.copy(); body_outline.data=body.data.copy()
bpy.context.collection.objects.link(body_outline)
body_outline.name='Body hairline contour'
body_outline.hide_render=False
for v in body_outline.data.vertices:
    v.co += v.normal*.42
for polygon in body_outline.data.polygons:
    polygon.flip()
for c in body_outline.data.color_attributes['Illustration'].data:
    c.color=(*map(linear,PALE),1)


# Long domed legs, with small flat soles and no extra hooves.
def leg(name, x, y, height=104, r=27.4):
    verts, faces=[],[]
    dome=42
    profile=[(0,r-1.2),(1.2,r),(height-dome,r)]
    profile += [(height-dome+dome*math.sin(math.pi/2*k/20),r*math.cos(math.pi/2*k/20)) for k in range(1,21)]
    for z,rr in profile:
        for j in range(96):
            a=math.tau*j/96
            lean=14*max(0,(z-(height-dome))/dome)
            advance=32*z/height
            verts.append((x+rr*math.cos(a)-lean+advance,y+rr*math.sin(a)-advance,z-lean/2+advance))
    for i in range(len(profile)-1):
        for j in range(96):
            a=i*96+j; b=i*96+(j+1)%96
            faces.append((a,b,b+96,a+96))
    faces.append(tuple(range(95,-1,-1)))
    # A gentle horizontal gradient keeps the same white-to-lavender finish.
    shade=gradient((152.60,302.22),(245.53,293.89),WHITE,LAVENDER) if name=='Rear near leg' else gradient((207.82,342.73),(319.27,333.55),WHITE,LAVENDER)
    if 'far' in name:shade=gradient((222.083,399.967),(305.285,345.544),rgb('#F0EFFD'),LAVENDER)
    obj=mesh(name,verts,faces,shade)
    outline(name+' sole',[(x+r*math.cos(t),y+r*math.sin(t),.8) for t in [j*math.tau/96 for j in range(96)]],PALE,.42)
    hull=obj.copy();hull.data=obj.data.copy()
    bpy.context.collection.objects.link(hull)
    hull.name=name+' hairline contour'
    hull.hide_render=False
    for v in hull.data.vertices:v.co+=v.normal*.4
    for poly in hull.data.polygons:poly.flip()
    for c in hull.data.color_attributes['Illustration'].data:c.color=(*map(linear,PALE),1)
    return obj


leg('Rear near leg',-44,-67,104)
leg('Front near leg',51,-69,104)
leg('Front far leg',59,20,99)
leg('Rear far leg',-44,20,99)


# A disc extruded along X has the same diagonal face as the original snout.
def disc_x(name, x, y, z, ry, rz, depth, face_color, side_color, rim_color=PALE):
    verts=[]
    n=128
    # Concentric face rings make smooth painted gradients independent of triangulation.
    for r in [0,.2,.4,.6,.8,1]:
        for j in range(n):
            t=math.tau*j/n
            verts.append((x,y+ry*r*math.cos(t),z+rz*r*math.sin(t)))
    faces=[]
    for i in range(5):
        for j in range(n):
            a=i*n+j;b=i*n+(j+1)%n
            faces.append((a,a+n,b+n,b))
    front_obj=mesh(name+' face',verts,faces,face_color)
    verts=[];faces=[]
    for xx in [x-depth,x]:
        for j in range(n):
            t=math.tau*j/n
            verts.append((xx,y+ry*math.cos(t),z+rz*math.sin(t)))
    for j in range(n):
        k=(j+1)%n;faces.append((j,k,k+n,j+n))
    faces.append(tuple(range(n-1,-1,-1)))
    mesh(name+' depth',verts,faces,side_color)
    outline(name+' face rim',[(x+.05,y+ry*math.cos(t),z+rz*math.sin(t)) for t in [j*math.tau/n for j in range(n)]],rim_color,.35)
    return front_obj


snout_shade=gradient((348.44,306.17),(304.47,382.46),WHITE,LAVENDER)
disc_x('Snout',158,15,88.5,37,38,41,rgb('#F0EFFD'),snout_shade)
for y in [-.7,31.4]:
    disc_x('Nostril',158.15,y,88.5,6.6,12.4,.15,rgb('#A1A3F7'),rgb('#A1A3F7'),INK)

# Eyes are slightly curved, thin ovals on the bank, not raised eyeballs.
# Lift them along the viewing ray until they rest on the rounded front surface.
def eye(name, u, v):
    base=Vector((120,(u-250)/.866025-120,0))
    base.z=370+(base.x-base.y)/2-v
    view=Vector((1,-1,1))
    # Ellipse patches follow the actual curved mesh using ray intersections.
    verts=[];faces=[];n=96
    for rr in [0,.25,.5,.75,1]:
        for j in range(n):
            t=math.tau*j/n
            p=base+Vector((0,8.45*rr*math.cos(t),16*rr*math.sin(t)))
            direction=view.normalized()
            hit,location,normal,index=body.ray_cast(p+direction*600-body.location,-direction)
            if hit:p=location+body.location+direction*.3
            verts.append(tuple(p))
    for i in range(4):
        for j in range(n):
            a=i*n+j;b=i*n+(j+1)%n;faces.append((a,a+n,b+n,b))
    mesh(name,verts,faces,rgb('#A1A3F7'))
    outline(name+' contour',verts[-n:],INK,.4)


eye('Near oval eye',339.38,294.45)
eye('Far oval eye',387.45,266.55)


# Trace the two curved ear contours, then give them actual thickness. The
# illustration's ears are long curved wedges, not straight triangular cones.
def path_points(path):
    tokens=re.findall(r'[MCLZ]|-?\d+(?:\.\d+)?',path)
    result=[];i=0;current=(0,0)
    while i<len(tokens):
        command=tokens[i];i+=1
        if command=='Z':break
        if command in ['M','L']:
            current=tuple(map(float,tokens[i:i+2]));i+=2;result.append(current)
        elif command=='C':
            values=list(map(float,tokens[i:i+6]));i+=6
            a=current;b=values[:2];c=values[2:4];d=values[4:]
            for step in range(1,13):
                t=step/12
                result.append(tuple((1-t)**3*a[k]+3*(1-t)**2*t*b[k]+3*(1-t)*t*t*c[k]+t**3*d[k] for k in [0,1]))
            current=tuple(d)
    return result


def traced_ear(name,path):
    shape=path_points(path)
    front_points=[]
    for u,v in shape:
        x=97;y=(u-250)/.866025-x;z=370+(x-y)/2-v
        front_points.append((x,y,z))
    back_points=[(x-14,y,z) for x,y,z in front_points]
    n=len(shape)
    # The closed vector contours are clockwise in screen coordinates.
    verts=front_points+back_points
    faces=[tuple(range(n-1,-1,-1)),tuple(range(n,2*n))]
    faces += [(j,(j+1)%n,(j+1)%n+n,j+n) for j in range(n)]
    shade=gradient((0,225 if 'Near' in name else 175),(0,165 if 'Near' in name else 125),rgb('#D8D9FB'),rgb('#EFEEFD'))
    obj=mesh(name,verts,faces,shade)
    data=obj.data
    data.color_attributes.remove(data.color_attributes['Illustration'])
    colors=data.color_attributes.new(name='Illustration',type='FLOAT_COLOR',domain='CORNER')
    for poly in data.polygons:
        for li in poly.loop_indices:
            p=verts[data.loops[li].vertex_index]
            join=(poly.index>=62) if 'Near' in name else (38<=poly.index<50)
            c=shade(p) if poly.index==0 else (body_color(p) if join else WHITE)
            colors.data[li].color=(*map(linear,c),1)
    outline(name+' front contour',front_points,PALE,.4)
    outline(name+' back contour',back_points,PALE,.4)


traced_ear('Near curved ear',
    'M263.256 295.211 C263.256 268.814 266.696 242.599 272.274 221.541 '
    'C275.061 211.014 278.391 201.746 282.11 194.376 '
    'C285.829 187.005 289.971 181.473 294.365 178.544 '
    'C299.807 174.916 304.855 175.796 309.209 180.168 '
    'C313.568 184.547 317.285 192.473 320.06 203.148 '
    'C304.073 215.636 290.16 231.304 280.159 247.569 '
    'C270.159 263.832 264.088 280.659 264.088 294.656 Z')
traced_ear('Far curved ear',
    'M356.755 138.089 C360.882 135.338 364.786 135.179 368.326 137.167 '
    'C371.864 139.154 375.065 143.299 377.804 149.233 '
    'C383.283 161.102 386.946 180.205 387.714 203.856 '
    'C380.217 189.43 362.31 179.125 331.436 197.33 '
    'C333.836 182.577 337.552 169.696 341.911 159.505 '
    'C346.265 149.328 351.313 141.717 356.755 138.089 Z')


# Project the precisely measured slot onto the curved barrel surface, so its
# outline stays rectangular in the reference view without floating above it.
view=Vector((1,-1,1)).normalized()
verts=[];faces=[]
for i in range(25):
    x=-51.4+72.1237*i/24
    for j in range(9):
        y=10-13.4323*j/8
        p=Vector((x,y,210))
        hit,location,normal,index=body.ray_cast(p+view*600-body.location,-view)
        verts.append(tuple(location+body.location+view*.85) if hit else tuple(p))
for i in range(24):
    for j in range(8):
        a=i*9+j;faces.append((a,a+1,a+10,a+9))
mesh('Lavender coin slot',verts,faces,rgb('#9899F7'))
perimeter=verts[::9]+verts[-8:]+verts[8::9][-2::-1]+verts[1:8][::-1]
outline('Slot fine outline',perimeter,INK,.4)


# A vertical coin perpendicular to the face of the pig, with a thin bevel.
coin_face=gradient((202.652,52.4981),(341.825,294.647),rgb('#A1A3FF'),rgb('#1919EF'))
coin_edge=gradient((195.746,26.4791),(223.825,88.1281),rgb('#FFFFFF'),rgb('#8786EF'))
verts=[];faces=[];n=128
for rr in [0,.2,.4,.6,.8,1]:
    for j in range(n):
        t=math.tau*j/n
        verts.append((-32+40.7*rr*math.cos(t),10,266+40.7*rr*math.sin(t)))
for i in range(5):
    for j in range(n):
        a=i*n+j;b=i*n+(j+1)%n;faces.append((a,a+n,b+n,b))
mesh('Coin front face',verts,faces,coin_face)
verts=[];faces=[]
for y in [10,23.65]:
    for j in range(n):
        t=math.tau*j/n;verts.append((-32+40.7*math.cos(t),y,266+40.7*math.sin(t)))
for j in range(n):
    k=(j+1)%n;faces.append((j,j+n,k+n,k))
faces.append(tuple(range(2*n-1,n-1,-1)))
mesh('Coin narrow edge and back',verts,faces,coin_edge)
for y in [10,23.65]:
    outline('Coin hairline rim',[(x,y,z) for x,_,z in verts[:n]],INK if y>10 else rgb('#C4C2FF'),.32)

# Soft contact and directional shadows, painted onto ground meshes.
shadow_paint=paint.copy()
shadow_paint.name='Illustrated ground shadows'
shadow_nodes=shadow_paint.node_tree.nodes
shadow_emission=next(n for n in shadow_nodes if n.type=='EMISSION')
shadow_vertex=next(n for n in shadow_nodes if n.type=='VERTEX_COLOR')
shadow_output=next(n for n in shadow_nodes if n.type=='OUTPUT_MATERIAL')
transparent=shadow_nodes.new('ShaderNodeBsdfTransparent')
shadow_mix=shadow_nodes.new('ShaderNodeMixShader')
shadow_paint.node_tree.links.new(shadow_vertex.outputs['Alpha'],shadow_mix.inputs[0])
shadow_paint.node_tree.links.new(transparent.outputs[0],shadow_mix.inputs[1])
shadow_paint.node_tree.links.new(shadow_emission.outputs[0],shadow_mix.inputs[2])
shadow_paint.node_tree.links.new(shadow_mix.outputs[0],shadow_output.inputs['Surface'])
for x,y in [(-44,-67),(51,-69),(59,20)]:
    r=28
    verts=[];faces=[];n=96
    for rr in [0,.7,1,1.15]:
        for j in range(n):
            t=j*math.tau/n;verts.append((x+r*rr*math.cos(t),y+r*rr*math.sin(t),-.12))
    for i in range(3):
        for j in range(n):
            a=i*n+j;b=i*n+(j+1)%n;faces.append((a,a+n,b+n,b))
    def contact(p):
        distance=math.hypot(p[0]-x,p[1]-y)/r
        return (*rgb('#8382FC'),.30*max(0,min(1,(1.15-distance)/.35)))
    obj=mesh('Soft contact shadow',verts,faces,contact)
    obj.data.materials[0]=shadow_paint
    verts=[(x-7,y-24.6,-.2),(x+95,y-24.6,-.2),(x+95,y+24.6,-.2),(x-7,y+24.6,-.2)]
    obj=mesh('Directional shadow',verts,[(0,1,2,3)],lambda p:(*rgb('#6666FA'),.18*max(0,1-(p[0]-x+7)/102)))
    obj.data.materials[0]=shadow_paint

# The camera uses the same 30° ground axes and verticals as the SVG.
center=Vector((.057735,.057735,1.10))
bpy.ops.object.camera_add(location=center+Vector((6,-6,6)))
camera=bpy.context.object
camera.name='Isometric reference camera'
camera.rotation_euler=(center-camera.location).to_track_quat('-Z','Y').to_euler()
camera.data.type='ORTHO'
camera.data.ortho_scale=5.2*math.sqrt(2/3)
scene=bpy.context.scene
scene.camera=camera
world=bpy.data.worlds.new('White illustration studio')
world.use_nodes=True
world.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1)
scene.world=world
scene.render.engine='CYCLES'
scene.cycles.samples=24
scene.cycles.use_denoising=True
scene.render.resolution_x=800
scene.render.resolution_y=800
scene.render.resolution_percentage=100
scene.view_settings.view_transform='Standard'
scene.view_settings.look='None'
scene.view_settings.exposure=0
scene.render.image_settings.file_format='PNG'
scene.render.filepath=str(PREVIEWS/'piggy-bank-blender.png')
bpy.ops.object.select_all(action='DESELECT')
model.select_set(True)
for obj in model.children_recursive:obj.select_set(True)
bpy.context.view_layer.objects.active=model
bpy.ops.wm.save_as_mainfile(filepath=str(OUTPUT/'mercor-piggy-bank.blend'))
bpy.ops.export_scene.gltf(filepath=str(OUTPUT/'mercor-piggy-bank.glb'),export_format='GLB',
    use_selection=True,export_apply=True,export_materials='EXPORT',export_yup=True,
    export_animations=False,export_cameras=False,export_lights=False)
# Blender's emission export cannot express vertex-colored emission directly.
# Use the standard glTF unlit extension, preserving the painted linear colors.
glb=OUTPUT/'mercor-piggy-bank.glb'
raw=glb.read_bytes()
length=struct.unpack_from('<I',raw,12)[0]
doc=json.loads(raw[20:20+length])
for mat in doc['materials']:
    mat.pop('emissiveFactor',None)
    mat['pbrMetallicRoughness']={'baseColorFactor':[1,1,1,1],'metallicFactor':0,'roughnessFactor':1}
    mat.setdefault('extensions',{})['KHR_materials_unlit']={}
    if mat['name']=='Illustrated ground shadows':mat['alphaMode']='BLEND'
for m in doc['meshes']:
    for prim in m['primitives']:
        if 'COLOR_1' in prim['attributes']:
            prim['attributes']['COLOR_0']=prim['attributes'].pop('COLOR_1')
doc.setdefault('extensionsUsed',[]).append('KHR_materials_unlit')
chunk=json.dumps(doc,separators=(',',':')).encode()
chunk+=b' '*((-len(chunk))%4)
rest=raw[20+length:]
glb.write_bytes(struct.pack('<III',0x46546C67,2,20+len(chunk)+len(rest))+struct.pack('<II',len(chunk),0x4E4F534A)+chunk+rest)
bpy.ops.render.render(write_still=True)
print('Saved editable model, GLB, and isometric comparison render.')
