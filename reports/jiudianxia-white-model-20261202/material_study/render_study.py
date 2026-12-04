"""Procedural Jiudianxia material study. Inputs are local metres."""
from pathlib import Path
import bpy
import hashlib

out=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(out.parent/'review_v6'/'jiudianxia_white_model.blend'))
scene=bpy.context.scene
views=['01_reservoir_overview','02_upstream_oblique','03_downstream_toward_dam','04_abutment_side']

def geometry():
    h=hashlib.sha256()
    for o in sorted((o for o in scene.objects if o.type=='MESH'),key=lambda o:o.name):
        for v in o.data.vertices: h.update(bytes(v.co))
        for p in o.data.polygons: h.update(str(tuple(p.vertices)).encode())
    return h.hexdigest()

before=geometry()
def surface(name, colors, scale, grain, relief, roughness, terrain=False):
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    mat.diffuse_color=(*colors[1],1)
    nodes=mat.node_tree.nodes
    link=mat.node_tree.links.new
    shader=next(n for n in nodes if n.type=='BSDF_PRINCIPLED')
    shader.inputs['Roughness'].default_value=roughness
    geo=nodes.new('ShaderNodeNewGeometry')
    def noise(freq,detail):
        n=nodes.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value=freq
        n.inputs['Detail'].default_value=detail
        link(geo.outputs['Position'],n.inputs['Vector'])
        return n.outputs['Fac']
    field=noise(scale,4)
    if terrain:
        sep=nodes.new('ShaderNodeSeparateXYZ')
        link(geo.outputs['True Normal'],sep.inputs[0])
        mix=nodes.new('ShaderNodeMath'); mix.operation='MULTIPLY_ADD'
        link(sep.outputs['Z'],mix.inputs[0]); mix.inputs[1].default_value=.32
        link(field,mix.inputs[2]); field=mix.outputs[0]
    ramp=nodes.new('ShaderNodeValToRGB')
    stops=ramp.color_ramp.elements
    lo,mid,hi=(.42,.71,.94) if terrain else (.22,.50,.78)
    stops[0].position=lo; stops[0].color=(*colors[0],1)
    stops[1].position=hi; stops[1].color=(*colors[2],1)
    stops.new(mid).color=(*colors[1],1)
    link(field,ramp.inputs[0]); link(ramp.outputs[0],shader.inputs['Base Color'])
    bump=nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value=.33
    bump.inputs['Distance'].default_value=relief
    link(noise(grain,2),bump.inputs['Height']); link(bump.outputs[0],shader.inputs['Normal'])
    return mat

rock=surface('下游堆石',[(.10,.085,.071),(.24,.21,.17),(.39,.35,.29)],.36,3.3,.18,.93)
road=surface('Z_RAMP_浅色粒面',[(.36,.32,.26),(.47,.43,.35),(.57,.53,.45)],.65,6,.04,.90)
concrete=surface('面板与坝顶混凝土',[(.33,.33,.30),(.43,.43,.39),(.52,.51,.47)],.11,6,.025,.84)
bank=surface('山坡裸岩草灌_示意',[(.11,.092,.078),(.18,.16,.107),(.074,.104,.052)],.044,1.4,.28,.98,True)
shore=surface('坝趾砾岸',[(.16,.127,.090),(.31,.26,.18),(.43,.37,.27)],.28,2.4,.15,.96)
pool=surface('库水',[(.021,.090,.084),(.023,.099,.092),(.029,.113,.101)],.025,.85,.022,.24)
river=surface('河水',[(.033,.105,.099),(.048,.138,.128),(.065,.161,.15)],.048,1.15,.044,.31)
for o in scene.objects:
    if o.type!='MESH': continue
    for i,old in enumerate(list(o.data.materials)):
        if o.name.startswith('堆石'): new=road if 'Z_RAMP' in old.name else rock
        elif '库水' in o.name: new=pool
        elif '河水' in o.name: new=river
        elif '岸地' in o.name: new=shore
        elif '接岸' in o.name or 'DSM' in o.name: new=bank
        else: new=concrete
        o.data.materials[i]=new
    if ('接岸' in o.name or 'DSM' in o.name):
        # Keep the geometry and its flat shading: terrain polygons are separate tiles.
        o['material_note']='程序材质示意，植被分布未经调查'
def view(name):
    scene.camera=bpy.data.objects[name]
    for v in views:
        label=bpy.data.objects[v+'_label']
        label.hide_render=v!=name; label.hide_set(v!=name)
        label.data.body=v[:2]+'    /    MATERIAL STUDY    /    SCHEMATIC'
view(views[2])
assert geometry()==before
scene['study']='Procedural material appearance only; mapping and field colors illustrative.'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'jiudianxia_material.blend'))
bpy.ops.wm.open_mainfile(filepath=str(out/'jiudianxia_material.blend'))
scene=bpy.context.scene
assert geometry()==before
for v in views:
    view(v); scene.render.filepath=str(out/(v+'.png'))
    bpy.ops.render.render(write_still=True)
print('VERIFIED geometry',before,flush=True)
