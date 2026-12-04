# JagoMahjong tile renders (Blender, run headless):
#   blender --background --factory-startup --python art/blender/tile_render.py -- <out_dir> [ivory_texture.png]
# Builds one mahjong tile (ivory front layer + jade-green back layer, rounded bevels) and renders it
# straight-on with Cycles: face.png (front, no symbol: the game draws the symbol on top) and back.png.
import bpy, sys, os, math

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = os.path.abspath(argv[0] if argv else "art/renders")
TEX = argv[1] if len(argv) > 1 else None
os.makedirs(OUT, exist_ok=True)

scn = bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)

# tile size in metres (Hong Kong tile ~ 30 x 40 x 22 mm); X width, Z height, Y depth (front faces -Y)
W, H, D = 0.030, 0.040, 0.022
FRONT = 0.68  # ivory share of the depth

def principled(mat):
    return next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")

def make_mat(name, color, rough, coat, sss=0.0, tex=None, noise=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = principled(m)
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    for k in ("Coat Weight", "Clearcoat"):
        if k in b.inputs: b.inputs[k].default_value = coat; break
    if "Coat Roughness" in b.inputs: b.inputs["Coat Roughness"].default_value = 0.08
    if sss and "Subsurface Weight" in b.inputs:
        b.inputs["Subsurface Weight"].default_value = sss
        if "Subsurface Radius" in b.inputs: b.inputs["Subsurface Radius"].default_value = (0.004, 0.003, 0.002)
    if tex and os.path.exists(tex):
        img = nt.nodes.new("ShaderNodeTexImage"); img.image = bpy.data.images.load(tex)
        coord = nt.nodes.new("ShaderNodeTexCoord"); mapn = nt.nodes.new("ShaderNodeMapping")
        mapn.inputs["Scale"].default_value = (18, 18, 18); mapn.inputs["Rotation"].default_value = (math.pi / 2, 0, 0)
        nt.links.new(coord.outputs["Object"], mapn.inputs["Vector"]); nt.links.new(mapn.outputs["Vector"], img.inputs["Vector"])
        mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.inputs["Factor"].default_value = 0.22
        mix.inputs["A"].default_value = (*color, 1)
        nt.links.new(img.outputs["Color"], mix.inputs["B"]); nt.links.new(mix.outputs["Result"], b.inputs["Base Color"])
    elif noise:
        tx = nt.nodes.new("ShaderNodeTexNoise"); tx.inputs["Scale"].default_value = 900.0
        if "Detail" in tx.inputs: tx.inputs["Detail"].default_value = 6
        ramp = nt.nodes.new("ShaderNodeValToRGB")
        ramp.color_ramp.elements[0].color = (*[c * (1 - noise) for c in color], 1)
        ramp.color_ramp.elements[1].color = (*color, 1)
        nt.links.new(tx.outputs["Fac"], ramp.inputs["Fac"]); nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    return m

ivory = make_mat("Ivory", (0.93, 0.89, 0.78), 0.32, 0.6, sss=0.08, tex=TEX, noise=0.05)
jade = make_mat("Jade", (0.012, 0.16, 0.11), 0.22, 0.8, noise=0.15)

def block(name, depth, y, mat):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.active_object; o.name = name
    o.scale = (W, depth, H); o.location = (0, y, 0)
    bpy.ops.object.transform_apply(scale=True)
    bv = o.modifiers.new("Bevel", "BEVEL"); bv.width = 0.0028; bv.segments = 8; bv.limit_method = "NONE"
    o.data.materials.append(mat)
    for p in o.data.polygons: p.use_smooth = True
    return o

fd, bd = D * FRONT, D * (1 - FRONT)
block("TileFront", fd, -D / 2 + fd / 2, ivory)
block("TileBack", bd, D / 2 - bd / 2, jade)

# lights: a big soft key from the top left, a fill, and a dim warm world
def area(name, loc, rot, energy, size):
    bpy.ops.object.light_add(type="AREA", location=loc, rotation=[math.radians(a) for a in rot])
    l = bpy.context.active_object; l.name = name; l.data.energy = energy; l.data.size = size
area("Key", (-0.08, -0.12, 0.14), (55, 0, -35), 0.5, 0.12)
area("Fill", (0.10, -0.10, -0.02), (95, 0, 45), 0.12, 0.15)
w = bpy.data.worlds.new("W"); w.use_nodes = True; scn.world = w
bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND"); bg.inputs["Color"].default_value = (0.45, 0.42, 0.38, 1); bg.inputs["Strength"].default_value = 0.35

# render settings
try: scn.render.engine = "CYCLES"
except TypeError as e: print("engine:", e)
scn.cycles.samples = 96
if hasattr(scn.cycles, "use_denoising"): scn.cycles.use_denoising = True
scn.render.film_transparent = True
scn.render.image_settings.file_format = "PNG"; scn.render.image_settings.color_mode = "RGBA"
scn.view_settings.view_transform = "Standard"

bpy.ops.object.camera_add(); cam = bpy.context.active_object; scn.camera = cam
cam.data.type = "ORTHO"

def shot(fname, loc, rot, ortho, res):
    cam.location = loc; cam.rotation_euler = [math.radians(a) for a in rot]; cam.data.ortho_scale = ortho
    scn.render.resolution_x, scn.render.resolution_y = res
    scn.render.filepath = os.path.join(OUT, fname); bpy.ops.render.render(write_still=True)
    print("wrote", scn.render.filepath)

# straight-on front and back: the frame is exactly the tile outline (W x H), 3:4
shot("face.png", (0, -0.2, 0), (90, 0, 0), H, (240, 320))
for o in (bpy.data.objects["TileFront"], bpy.data.objects["TileBack"]): o.rotation_euler.z = math.pi
shot("back.png", (0, -0.2, 0), (90, 0, 0), H, (240, 320))
for o in (bpy.data.objects["TileFront"], bpy.data.objects["TileBack"]): o.rotation_euler.z = 0
# a 3/4 hero view of the same tile for the preview
cam.data.type = "PERSP"; cam.data.lens = 85
tgt = bpy.data.objects.new("Target", None); scn.collection.objects.link(tgt)
tc = cam.constraints.new("TRACK_TO"); tc.target = tgt; tc.track_axis = "TRACK_NEGATIVE_Z"; tc.up_axis = "UP_Y"
shot("hero.png", (0.16, -0.24, 0.13), (0, 0, 0), H, (800, 600))
