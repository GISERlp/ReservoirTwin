"""Run in Blender to bake the latest local material study to one web GLB."""
from pathlib import Path
import json
import struct
import bpy

frontend = Path(__file__).resolve().parents[1]
source = frontend.parents[2] / 'reports/jiudianxia-white-model-20261202/material_refined/jiudianxia_material_refined.blend'
target = frontend / 'public/models/jiudianxia-current.glb'
bpy.ops.wm.open_mainfile(filepath=str(source))
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 1
meshes = [obj for obj in scene.objects if obj.type == 'MESH']
for obj in meshes:
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    mesh = obj.data
    coords = [v.co for v in mesh.vertices]
    # Use XY for the open heightfield surfaces, XZ for the vertical wall.
    axes = (0, 2) if '防浪墙' in obj.name else (0, 1)
    uv = mesh.uv_layers.new(name='WebBake')
    mesh.uv_layers.active = uv
    uv.active_render = True
    mins = [min(v[i] for v in coords) for i in axes]
    spans = [max(v[i] for v in coords)-low for i,low in zip(axes,mins)]
    for loop in mesh.loops:
        coord = coords[loop.vertex_index]
        uv.data[loop.index].uv = [0.015 + 0.97*(coord[i]-low)/span for i,low,span in zip(axes,mins,spans)]
    resolution = 1024 if 'DSM' in obj.name or obj.name.startswith('堆石') else 512
    palette = []
    image = bpy.data.images.new(obj.name, resolution, resolution, alpha=False)
    image.colorspace_settings.name = 'sRGB'
    for index, original in enumerate(list(mesh.materials)):
        mat = original.copy()
        mesh.materials[index] = mat
        nodes = mat.node_tree.nodes
        links = mat.node_tree.links
        bsdf = next(node for node in nodes if node.type == 'BSDF_PRINCIPLED')
        output = next(node for node in nodes if node.type == 'OUTPUT_MATERIAL')
        normal_links = list(bsdf.inputs['Normal'].links)
        tex = nodes.new('ShaderNodeTexImage')
        tex.image = image
        nodes.active = tex
        palette.append((mat, bsdf.inputs['Roughness'].default_value, output, bsdf, tex, normal_links))
    # Share one image across material slots so margins follow the entire UV chart.
    for mat, roughness, output, bsdf, tex, _ in palette:
        emit = mat.node_tree.nodes.new('ShaderNodeEmission')
        color = bsdf.inputs['Base Color']
        if color.is_linked:
            mat.node_tree.links.new(color.links[0].from_socket, emit.inputs['Color'])
        else:
            emit.inputs['Color'].default_value = color.default_value
        mat.node_tree.links.new(emit.outputs[0], output.inputs['Surface'])
    bpy.ops.object.bake(type='EMIT', margin=8)
    image.pack()
    for mat, roughness, output, bsdf, tex, normal_links in palette:
        for link in normal_links: mat.node_tree.links.remove(link)
        mat.node_tree.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
        mat.node_tree.links.new(bsdf.outputs[0], output.inputs['Surface'])
        bsdf.inputs['Roughness'].default_value = roughness
    print('BAKED', obj.name, flush=True)

target.parent.mkdir(parents=True, exist_ok=True)
temp = target.with_name('jiudianxia-staging.glb')
for obj in meshes: obj.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(temp), export_format='GLB', use_selection=True,
                          export_cameras=False, export_lights=False)
with temp.open('rb') as file:
    assert file.read(4) == b'glTF'
    file.seek(12)
    size, tag = struct.unpack('<II', file.read(8))
    assert tag == 0x4E4F534A
    document = json.loads(file.read(size))
assert len(document['meshes']) == len(meshes)
assert all('baseColorTexture' in m['pbrMetallicRoughness'] for m in document['materials'])
temp.replace(target)
print(f'EXPORTED {target} {target.stat().st_size} bytes, {len(meshes)} meshes')
