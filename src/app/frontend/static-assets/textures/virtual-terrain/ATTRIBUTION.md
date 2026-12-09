# 虚拟峡谷坝与九甸峡实景地形纹理归属说明

| 本地文件 | 作者与来源 | 许可 |
| --- | --- | --- |
| `rocky_terrain.jpg`、`rocky_terrain_nor.jpg`、`rocky_terrain_arh.jpg` | Amal Kumar 的 Rocky Terrain（Diffuse + 1K Normal GL + 合并 AO/Roughness/Displacement）[Poly Haven](https://polyhaven.com/a/rocky_terrain) | CC0 1.0 |
| `rock_face.jpg`、`rock_face_nor.jpg`、`rock_face_arh.jpg` | Greg Zaal 摄影、Dario Barresi 处理的 Rock Face（Diffuse + 1K Normal GL + 合并 AO/Roughness/Displacement）[Poly Haven](https://polyhaven.com/a/rock_face) | CC0 1.0 |
| `aerial_grass_rock.jpg`、`aerial_grass_rock_nor.jpg`、`aerial_grass_rock_arh.jpg` | Poly Haven 的 Aerial Grass Rock（1K Diffuse + Normal GL + 合并 AO/Roughness/Displacement）[Poly Haven](https://polyhaven.com/a/aerial_grass_rock) | CC0 1.0 |

贴图均从 Poly Haven 官方文件接口下载并完成 MD5 校验（详见 `reports/jiudianxia-dem-dam-v3/cc0_pbr_manifest.json`）。`*_arh.jpg` 为本地无损重打包通道（R=AO, G=Roughness, B=Height/Displacement），用于 WebGL2 四层地质 Height-Blend PBR 渲染。[Poly Haven 许可说明](https://polyhaven.com/license)

程序地形参考了 Three.js 官方的高度网格与远景雾效示例。微地貌侵蚀、实体岩块、植被分布和贴图混合在本项目原创实现。[Three.js 官方地形示例](https://threejs.org/examples/webgl_geometry_terrain.html)
