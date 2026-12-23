"""Author original Staunton-inspired 3D pieces and bake transparent sprites.

Run once with Blender 4.3+: blender -b -t 4 -P tools/render_studio_pieces.py
The application uses the resulting PNGs only; Blender is not a runtime dependency.
"""
from pathlib import Path
import math
import bpy
from mathutils import Vector

OUT = Path(__file__).resolve().parents[1] / "assets" / "pieces_studio"
OUT.mkdir(parents=True, exist_ok=True)
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)

def mat(name, color, metal, rough):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bs = m.node_tree.nodes.get("Principled BSDF")
    bs.inputs["Base Color"].default_value = (*color, 1)
    bs.inputs["Metallic"].default_value = metal
    bs.inputs["Roughness"].default_value = rough
    return m

ivory=mat("Ivory ceramic",(.89,.78,.60),.08,.23)
obsidian=mat("Blue-black lacquer",(.032,.056,.073),.27,.24)
bronze=mat("Antique brass",(.53,.32,.12),.62,.30)
steel=mat("Smoke silver",(.25,.36,.39),.62,.28)

def mesh(name,verts,faces,material,smooth=True,bevel=0):
    me=bpy.data.meshes.new(name); me.from_pydata(verts,[],faces);me.update()
    ob=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(ob)
    ob.data.materials.append(material)
    for poly in me.polygons: poly.use_smooth=smooth
    if bevel:
        mod=ob.modifiers.new("Soft crafted edges","BEVEL");mod.width=bevel;mod.segments=3
        mod=ob.modifiers.new("Weighted normals","WEIGHTED_NORMAL")
    return ob

def lathe(name,profile,material):
    n=72
    verts=[(r*math.cos(2*math.pi*i/n),r*math.sin(2*math.pi*i/n),z)
           for z,r in profile for i in range(n)]
    faces=[tuple(reversed(range(n)))]
    for row in range(len(profile)-1):
        for i in range(n):
            j=(i+1)%n
            faces.append((row*n+i,row*n+j,(row+1)*n+j,(row+1)*n+i))
    faces.append(tuple((len(profile)-1)*n+i for i in range(n)))
    return mesh(name,verts,faces,material)

def sphere(name,loc,r,material,scale=(1,1,1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=36,ring_count=20,radius=r,location=loc)
    ob=bpy.context.object;ob.name=name;ob.scale=scale;ob.data.materials.append(material)
    for p in ob.data.polygons:p.use_smooth=True
    return ob

def ring(z,r,t,material):
    bpy.ops.mesh.primitive_torus_add(major_segments=64,minor_segments=12,location=(0,0,z),
        major_radius=r,minor_radius=t)
    bpy.context.object.data.materials.append(material)

def box(name,loc,scale,material,bevel=.035,angle=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc)
    ob=bpy.context.object;ob.name=name;ob.dimensions=scale;ob.rotation_euler.z=angle
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    ob.data.materials.append(material)
    mod=ob.modifiers.new("Bevel","BEVEL");mod.width=bevel;mod.segments=3
    ob.modifiers.new("Normals","WEIGHTED_NORMAL")
    return ob

BASE=[(0,.49),(.045,.60),(.10,.67),(.17,.68),(.23,.65),(.30,.57),(.37,.53),(.43,.54)]
def base(material,accent):
    lathe("Turned plinth",BASE,material);ring(.20,.645,.025,accent)

def piece(kind,body,accent):
    base(body,accent)
    if kind=="pawn":
        lathe("Pawn stem",[(.40,.49),(.55,.48),(.68,.34),(.93,.23),(1.12,.27),(1.19,.38),(1.27,.39),(1.31,.28)],body)
        ring(1.22,.36,.021,accent);sphere("Pawn head",(0,0,1.62),.37,body)
    elif kind=="rook":
        lathe("Tower",[(.41,.53),(.56,.53),(.69,.42),(.84,.36),(1.46,.37),(1.67,.43),(1.75,.54),(1.90,.56),(2.02,.56)],body)
        ring(1.77,.52,.024,accent)
        # Four solid merlons and open recesses, recognizable at sprite scale.
        for i in range(4):
            a=math.pi/4+i*math.pi/2
            box("Crenellation",(.405*math.cos(a),.405*math.sin(a),2.135),(.43,.38,.30),body,.035,a)
    elif kind=="knight":
        lathe("Collar",[(.40,.50),(.52,.54),(.65,.44),(.72,.42)],body)
        ring(.57,.51,.026,accent)
        # Sculpted horse profile, extruded and softened; muzzle, jaw, ears, crest.
        pts=[(-.48,.65),(.43,.65),(.48,1.09),(.43,1.46),(.29,1.85),
             (.04,2.16),(-.06,2.41),(-.23,2.22),(-.34,2.39),(-.39,2.10),
             (-.60,1.93),(-.76,1.69),(-.80,1.47),(-.68,1.34),(-.42,1.40),
             (-.26,1.58),(-.18,1.35),(-.35,1.01)]
        n=len(pts);verts=[(x,y,z) for y in (-.27,.27) for x,z in pts]
        faces=[tuple(range(n)),tuple(reversed(range(n,2*n)))]
        faces += [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
        mesh("Horse head and neck",verts,faces,body,False,.092)
        # Subtle eyes are seated on both cheeks rather than floating decoration.
        for y in (-.264,.264):
            sphere("Eye",(-.38,y,1.95),.056,accent,(1,.45,1))
    elif kind=="bishop":
        lathe("Bishop stem",[(.40,.5),(.59,.48),(.76,.32),(1.25,.22),(1.48,.28),(1.56,.43),(1.65,.44),(1.72,.26)],body)
        ring(1.60,.41,.025,accent)
        mitre=lathe("Mitre",[(1.69,.25),(1.79,.38),(1.96,.40),(2.14,.32),(2.34,.18),(2.49,.045),(2.51,.005)],body)
        # Diagonal recessed slit, carved from the miter.
        cutter=box("Slit cutter",(.17,0,2.23),(.11,1.2,.56),body,0)
        cutter.rotation_euler.y=-.52
        mod=mitre.modifiers.new("Mitre cut","BOOLEAN");mod.operation="DIFFERENCE";mod.object=cutter
        bpy.context.view_layer.objects.active=mitre
        bpy.ops.object.modifier_apply(modifier=mod.name)
        bpy.data.objects.remove(cutter,do_unlink=True)
        sphere("Bishop finial",(0,0,2.55),.075,accent)
    elif kind=="queen":
        lathe("Queen stem",[(.40,.52),(.58,.5),(.79,.35),(1.26,.21),(1.58,.25),(1.69,.46),(1.79,.48),(1.89,.32),(2.02,.38),(2.17,.52),(2.24,.53)],body)
        ring(1.76,.45,.025,accent)
        for i in range(6):
            a=2*math.pi*i/6
            bpy.ops.mesh.primitive_cone_add(vertices=32,radius1=.14,radius2=.055,depth=.32,
                                           location=(.43*math.cos(a),.43*math.sin(a),2.35))
            crown=bpy.context.object;crown.data.materials.append(body)
            sphere("Crown bead",(.43*math.cos(a),.43*math.sin(a),2.54),.085,accent)
        sphere("Queen central jewel",(0,0,2.35),.18,body)
    else:
        lathe("King stem",[(.40,.53),(.58,.5),(.79,.35),(1.29,.22),(1.60,.28),(1.73,.49),(1.85,.49),(1.95,.33),(2.04,.36),(2.17,.49),(2.27,.48),(2.35,.27)],body)
        ring(1.82,.47,.027,accent)
        box("Cross vertical",(0,0,2.56),(.22,.22,.53),body,.035)
        box("Cross arms",(0,0,2.59),(.64,.21,.18),body,.034)

scene=bpy.context.scene
scene.render.engine="CYCLES"
scene.cycles.samples=96
scene.cycles.use_denoising=False
scene.render.resolution_x=256;scene.render.resolution_y=256;scene.render.resolution_percentage=100
scene.render.image_settings.file_format="PNG";scene.render.image_settings.color_mode="RGBA"
scene.render.film_transparent=True
scene.world.color=(.15,.15,.15)
scene.view_settings.view_transform="AgX"
scene.view_settings.look="AgX - Medium High Contrast"
def point_at(ob,target):ob.rotation_euler=(Vector(target)-ob.location).to_track_quat("-Z","Y").to_euler()
bpy.ops.object.camera_add(location=(.6,-8,4.6))
cam=bpy.context.object;point_at(cam,(0,0,1.40));cam.data.type="ORTHO";cam.data.ortho_scale=3.18;scene.camera=cam
def light(name,loc,energy,size,color):
    bpy.ops.object.light_add(type="AREA",location=loc)
    ob=bpy.context.object;ob.name=name;ob.data.energy=energy;ob.data.shape="DISK";ob.data.size=size;ob.data.color=color
    point_at(ob,(0,0,1.3))
light("Warm studio key",(-3.8,-4,6),800,4,(1,.89,.74))
light("Soft cool fill",(3,-4,3),620,4,(.72,.86,1))
light("Edge separation",(1,3,5),1300,3,(.72,.89,1))
light("Top softbox",(-1,0,7),480,3,(1,.97,.9))
rig=set(bpy.context.scene.objects)
def clear_pieces():
    for ob in list(bpy.context.scene.objects):
        if ob not in rig:bpy.data.objects.remove(ob,do_unlink=True)

import sys
if "--gallery" in sys.argv:
    # A studio asset review, not a screenshot of the Flet interface.
    # Both sides share the exact geometry used in the PNG sprite renders.
    clear_pieces()
    tile_light=mat("Warm limestone",(.48,.43,.34),.03,.6)
    tile_dark=mat("Matte sage",(.17,.27,.22),.08,.55)
    plinth=mat("Graphite plinth",(.028,.045,.048),.25,.38)
    scene.render.film_transparent=False
    scene.world.color=(.035,.045,.055)
    box("Tabletop frame",(0,0,-.20),(11.9,6.1,.4),plinth,.13)
    for row,(side,body,accent) in enumerate((("white",ivory,bronze),("black",obsidian,steel))):
        for col,kind in enumerate(("rook","knight","bishop","queen","king","pawn")):
            x=(col-2.5)*1.85;y=(row-.5)*2.6
            box("Inlaid tile",(x,y,.01),(1.83,2.58,.12),tile_light if (row+col)%2==0 else tile_dark,.025)
            before=set(scene.objects);piece(kind,body,accent)
            for ob in set(scene.objects)-before:ob.location+=Vector((x,y,.10))
    for ob in rig:
        if ob.type=="LIGHT":
            ob.location=ob.location*1.8;ob.data.energy*=2.6;ob.data.size*=1.8
            point_at(ob,(0,0,1))
    cam.location=(0,-13,17);point_at(cam,(0,0,.7));cam.data.ortho_scale=13.0
    scene.render.resolution_x=1420;scene.render.resolution_y=880
    scene.cycles.samples=96
    scene.render.image_settings.color_mode="RGB"
    index=sys.argv.index("--gallery")
    scene.render.filepath=str(Path(sys.argv[index+1]).resolve())
    bpy.ops.render.render(write_still=True)
else:
    for side,body,accent in (("white",ivory,bronze),("black",obsidian,steel)):
        for kind in ("pawn","rook","knight","bishop","queen","king"):
            clear_pieces()
            piece(kind,body,accent)
            scene.render.filepath=str(OUT/f"{side}_{kind}.png")
            bpy.ops.render.render(write_still=True)
