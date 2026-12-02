# 九甸峡白模检查报告

状态：**未通过验收，需继续修正**。这是独立 Blender 资产任务。模型为可编辑的示意草稿，四张图供检查几何问题。不要将 GLB 用于正式地图定位。

## 数据与已核内容

- 云盘中的 `JD_Copernicus_GLO30_DSM.tif` 已取得，SHA-256 为 `D21C25A21DF0EB5E967996E009820A09C75ADD102CB00D36EDF84907E68B812F`。原栅格 216×180，EPSG:4326、约 1 角秒，资料说明垂直基准 EGM2008。采样到 20 m 网格并不提高原始分辨率。[来源目录](https://drive.google.com/drive/folders/1VpHmLxRIingumFpHcpO-tFBRHMQ62ysU)
- 公开设计论文确认坝型为混凝土面板堆石坝、最大坝高 136.5 m。公开业主工程公告给出坝顶长 232 m、宽 11 m、上游坡比 1:1.4、下游坡比 1:1.5。资产评估资料另有以趾板为基准的坝高 133 m，两个口径分别保留。建模中可见高度 105 m 仅为示意值。[设计论文](https://sjwj.cbpt.cnki.net/portal/journal/portal/client/paper/d643bedb221930ed20a4091fd376acd4) · [业主工程公告](https://manage.gsei.com.cn/index.php/cms/item-view-id-189069-page-1)
- 来源总表与云盘文件夹可访问。用户给出的下游图为 Google Earth 图片，权限边界限于目视。当前未将其用于网格、量测或贴图。Sentinel-2 文件已定位，未用于本版取值。

## 本地参考系与示意

横向局部原点由用户给出的 103°50′02″E、34°55′28″N 换算为 UTM 48N。X 指东、Y 指北、Z 向上，单位米。局部 Z=0 使用 2202 m 数值作为示意基准，工程高程与 DSM 的 EGM2008 基准尚未确认一致，不能作为 Cesium 椭球高。

坝轴沿局部 X，假定上游在 -Y。方向、实际坝轴线、坝肩、可见坝高、坝前水域形状和下游水位均待核，坝前一定区域内的地形为连接示意而非测绘。工程高程来源存在不同值，本版未处理其差异。

## 检查结果

| 项目 | 结果 |
| --- | --- |
| Blender 重开、米制单位、各集合 | PASS，Blender 5.1 实测。 |
| GLB 重新导入 | PASS，8 个网格。 |
| 坝顶尺寸 | PASS，232 × 11 m。 |
| 上下游水面 Y 范围 | PASS，上游 −600～−12 m，下游 171～600 m，边界分离。 |
| 坝体与地形相交 | **FAIL**，BVH 检测上游面 4 对、堆石坝壳 42 对、坝顶 4 对三角形相交。相交结果包括接岸接触和可能的穿插，尚未逐项分类或修正。 |
| 坝体支撑、无悬空、侧视岸水衔接 | **NOT_VERIFIED**，图像可见水面与局部地形边界不自然。 |
| 实际坝轴、上下游方向、地理配准 | **NOT_VERIFIED**，需依据可授权的工程图或测绘资料复核。 |

审查产物包括 `jiudianxia_white_model.blend`、`jiudianxia_white_model.glb`、`parameters.json`、`build_model.py`、`prepare_terrain.py`、`verify_model.py`、`verification.json` 及四张带示意标识的 Blender 渲染图。当前版本仅供识别上述问题。

## 继续处理

1. 检查 DSM 与坝体接触线，分类真实接岸接触与穿插。重新约束地形边界，使坝面可见且支撑连续。
2. 按可核查资料确认坝轴及上下游，重做示意水面与岸线的衔接，保持水下区域未知。
3. 重新渲染四视角，重开 blend、回读 GLB，执行接触、穿插和水面分离检查。符合要求后等待用户审查。
