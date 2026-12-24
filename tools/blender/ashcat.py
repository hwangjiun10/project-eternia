# Run in Blender: blender -b -P tools/blender/ashcat.py
# Generates a stylized, articulated prototype; not a hand-sculpted copy.
import bpy, math
from mathutils import Vector
from pathlib import Path
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
def mat(name, color, metallic=0, rough=.4, glow=0):
    m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*color,1)
    p.inputs['Metallic'].default_value=metallic
    p.inputs['Roughness'].default_value=rough
    p.inputs['Emission Color'].default_value=(*color,1)
    p.inputs['Emission Strength'].default_value=glow
    return m
fur=mat('Amber fur',(1,.49,.035))
red=mat('Crimson mane',(.65,.018,.009),.12)
bright=mat('Flame edges',(1,.09,.015),.1,.32,.12)
bark=mat('Volcanic bark',(.19,.065,.027),.18,.65)
lava=mat('Lava',(.95,.055,.005),.2,.3,1.4)
dark=mat('Obsidian',(.035,.018,.018),.25)
eye=mat('Eyes',(.08,.9,.65),.1,.2,.7)
ivory=mat('Ivory',(.95,.78,.44))
def ball(name,loc,scale,material,parent=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=16,location=loc)
    o=bpy.context.object; o.name=name; o.scale=scale; o.data.materials.append(material)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    for p in o.data.polygons:p.use_smooth=True
    if parent: o.parent=parent; o.location=loc
    return o
def joint(name,loc,parent=None):
    o=bpy.data.objects.new(name,None); bpy.context.collection.objects.link(o)
    if parent:o.parent=parent
    o.location=loc; return o
def spike(name,a,b,r,material,parent=None):
    a,b=Vector(a),Vector(b); d=b-a
    bpy.ops.mesh.primitive_cone_add(vertices=12,radius1=r,radius2=.015,depth=d.length,location=(a+b)/2)
    o=bpy.context.object; o.name=name; o.rotation_euler=d.to_track_quat('Z','Y').to_euler(); o.data.materials.append(material)
    if parent:o.parent=parent
    for p in o.data.polygons:p.use_smooth=True
    return o
# Local forward is -Y. Blender glTF exporter converts to Y-up.
root=joint('Ashcat', (0,0,0))
body=joint('Body',(0,0,0),root)
ball('Torso',(0,.05,1.05),(.58,.94,.48),fur,body)
ball('Chest',(0,-.58,1.13),(.56,.48,.53),fur,body)
head=joint('Head',(0,-.91,1.52),body)
ball('Skull',(0,0,0),(.48,.45,.45),fur,head)
ball('Muzzle',(0,-.35,-.13),(.35,.28,.22),fur,head)
ball('Nose',(0,-.57,-.04),(.14,.1,.09),dark,head)
for side in [-1,1]:
    ball('Eye socket',(side*.26,-.33,.13),(.18,.11,.15),dark,head)
    ball('Eye',(side*.27,-.415,.14),(.12,.06,.09),eye,head)
    spike('Ear',(side*.32,0,.25),(side*.48,.02,.65),.17,fur,head)
    spike('Fang',(side*.19,-.49,-.23),(side*.19,-.5,-.42),.06,ivory,head)
# Curved, tapered mane locks with a ridged cross section.
def lock(name, start, end, width, material, parent):
    a,b=Vector(start),Vector(end)
    axis=(b-a).normalized()
    side=axis.cross(Vector((0,1,0))).normalized()
    if side.length < .1: side=Vector((1,0,0))
    normal=axis.cross(side).normalized()
    verts=[]; faces=[]; rings=9; sides=8
    for j in range(rings):
        t=j/(rings-1)
        center=a.lerp(b,t)+Vector((0,.12*math.sin(math.pi*t),.08*math.sin(math.pi*t)))
        w=width*(.35+.9*math.sin(math.pi*t))*(1-t)**.65+.003
        for k in range(sides):
            ang=2*math.pi*k/sides
            verts.append(tuple(center+side*(w*math.cos(ang))+normal*(w*.48*math.sin(ang))))
    for j in range(rings-1):
        for k in range(sides):
            n=j*sides+k; q=j*sides+(k+1)%sides
            faces.append((n,q,q+sides,n+sides))
    faces.extend([tuple(reversed(range(sides))),tuple((rings-1)*sides+k for k in range(sides))])
    mesh=bpy.data.meshes.new(name); mesh.from_pydata(verts,[],faces); mesh.update()
    obj=bpy.data.objects.new(name,mesh); bpy.context.collection.objects.link(obj)
    obj.parent=parent; obj.data.materials.append(material)
    for poly in mesh.polygons: poly.use_smooth=True
    return obj
# Layered, swept mane blades.
for i in range(22):
    a=2*math.pi*i/22
    x,z=math.cos(a),math.sin(a)
    lock('Mane',(.34*x,.02,.31*z),(.86*x,.48,.86*z),.23,red,head)
    lock('Mane highlight',(.36*x,-.08,.33*z),(.72*x,.22,.72*z),.12,bright,head)
# Join and voxel-remesh the torso and chest into a continuous surface.
parts=[bpy.data.objects.get('Torso'),bpy.data.objects.get('Chest')]
bpy.ops.object.select_all(action='DESELECT')
for obj in parts: obj.select_set(True)
bpy.context.view_layer.objects.active=parts[0]
bpy.ops.object.join()
torso=bpy.context.object; torso.name='Continuous torso'
rem=torso.modifiers.new('Continuous surface','REMESH'); rem.mode='VOXEL'; rem.voxel_size=.055; rem.use_smooth_shade=True
bpy.ops.object.modifier_apply(modifier=rem.name)
sm=torso.modifiers.new('Surface polish','SMOOTH'); sm.iterations=3
bpy.ops.object.modifier_apply(modifier=sm.name)
# Hollow-looking volcanic back vents.
for y in [-.24,.19,.59]:
    for side in [-1,1]:
        x=side*.27
        ball('Bark plate',(x,y,1.43),(.32,.36,.18),bark,body)
        bpy.ops.mesh.primitive_cone_add(vertices=16,radius1=.19,radius2=.16,depth=.35,location=(x,y,1.66))
        o=bpy.context.object;o.name='Volcanic vent';o.data.materials.append(bark);o.parent=body
        ball('Vent glow',(x,y,1.842),(.115,.115,.025),lava,body)
legs=[]
for side in [-1,1]:
    for front in [True,False]:
        y=-.55 if front else .62
        leg=joint('Leg', (side*.39,y,.98),body)
        ball('Upper leg',(0,0,-.28),(.22,.23,.37),fur,leg)
        ball('Paw',(0,-.07,-.79),(.23,.3,.17),fur,leg)
        for k in [-1,0,1]:
            spike('Claw',(k*.12,-.23,-.78),(k*.12,-.37,-.87),.06,red,leg)
        for k in range(3):
            spike('Ankle flame',(side*.12,0,-.62+k*.06),(side*.2,.12,-.39+k*.07),.08,red,leg)
        legs.append(leg)
tail=joint('Tail',(0,.85,1.1),body)
ball('Tail base',(0,.28,0),(.13,.39,.13),fur,tail)
ball('Tail tip',(0,.62,.08),(.11,.26,.11),fur,tail)
spike('Tail flame',(0,.78,.05),(0,1.03,.43),.16,red,tail)
# Separate named actions; export as NLA tracks.
def action(name,frames):
    for obj,axis,values in frames:
        obj.animation_data_create()
        act=bpy.data.actions.new(name+'_'+obj.name)
        obj.animation_data.action=act
        for frame,value in values:
            obj.rotation_euler[axis]=value
            obj.keyframe_insert(data_path='rotation_euler',frame=frame)
        obj.animation_data.action=None
        track=obj.animation_data.nla_tracks.new();track.name=name
        track.strips.new(name,1,act)
action('Idle',[(head,0,[(1,0),(16,.05),(32,0)]),(tail,2,[(1,0),(16,.3),(32,0)])])
action('Walk',[(leg,0,[(1,0),(9,.45 if i%2 else -.45),(17,0),(25,-.45 if i%2 else .45),(33,0)]) for i,leg in enumerate(legs)])
action('Attack',[(head,0,[(1,0),(8,-.3),(14,.25),(22,0)]),(tail,0,[(1,0),(10,.3),(22,0)])])
bpy.context.scene.frame_set(1)
out=Path(__file__).resolve().parents[2]/'assets'/'models'
out.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'ashcat.blend'))
bpy.ops.export_scene.gltf(filepath=str(out/'ashcat.glb'),export_format='GLB',export_animations=True,export_nla_strips=True)
