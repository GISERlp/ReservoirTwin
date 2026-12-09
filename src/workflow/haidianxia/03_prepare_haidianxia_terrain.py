"""生成海甸峡水电站 4 m 微地貌地形、曲流河道中心线、1024px RGBA 地质 Splat/AO 图、
512px 水深/岸距/峡谷阴影图与 12,000 株 Sentinel-2 染色植被二进制文件。

局部 1:1 米制坐标系（右手系，以 Sentinel-2 / Google Maps 精测 316 m 大坝坝轴中点为原点）：
  +X = 沿坝轴朝西南/右岸（面向下游时的右岸，碾压混凝土非溢流重力坝段方向）
  -X = 沿坝轴朝东北/左岸（面向下游时的左岸，3 孔泄洪冲沙闸、左岸引水进水口及锁林厂房方向）
  +Y = 垂直坝轴朝东南（下游泄洪方向，实测方位角 132.10°）
  -Y = 垂直坝轴朝西北（上游库区方向）
  +Z = 相对大坝消力池尾水基准面（Z_datum = 1977.0 m EGM2008）的高程

中间产物写至 data/haidianxia/；前端运行时自包含资产包写至 src/app/frontend/public/scenes/haidianxia/。
"""

from __future__ import annotations

import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from pyproj import Transformer
from scipy.ndimage import binary_closing, binary_dilation, distance_transform_edt, gaussian_filter, label
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra

REPO_ROOT = Path(r"D:\a_lp\ReservoirTwin")
DATA_DIR = REPO_ROOT / "data/haidianxia"
REPORT_DIR = REPO_ROOT / "reports/haidianxia-dem-dam-v1"
SCENE_BUNDLE_DIR = REPO_ROOT / "src/app/frontend/static-assets/scenes/haidianxia"
DATA_DIR.mkdir(parents=True, exist_ok=True)
REPORT_DIR.mkdir(parents=True, exist_ok=True)
SCENE_BUNDLE_DIR.mkdir(parents=True, exist_ok=True)

# 1. 加载 10m 配准数据集
d = np.load(DATA_DIR / "haidianxia_aligned_10m.npz")
fabdem_utm = d["fabdem"].astype(np.float64)
ndwi_utm = d["ndwi"].astype(np.float64)
s2_rgb_utm = d["s2_rgb"].astype(np.float64)  # (3, H, W)
left, bottom, right, top = [float(v) for v in d["bounds"]]
H_utm, W_utm = fabdem_utm.shape

# 大坝摄影测量精测基准（交叉核验 Sentinel-2 2026-08-13 + Google Maps 2026 + 官方 316 m 坝长）
# SW 端紧邻西南白色盘山道路 (386908, 3884405)，NE 端至左岸山体 (387105, 3884623)
SW_E, SW_N = 386908.0, 3884405.0
NE_E, NE_N = 387105.0, 3884623.0
dE, dN = NE_E - SW_E, NE_N - SW_N
VISIBLE_DAM_LEN = math.hypot(dE, dN)   # 293.8 m 可见坝顶，含两岸入岩坝肩总长 316.0 m
DESIGN_DAM_LEN = 316.0
EX = np.array([-dE / VISIBLE_DAM_LEN, -dN / VISIBLE_DAM_LEN], dtype=np.float64)  # +X = 右岸(SW)
EY = np.array([dN / VISIBLE_DAM_LEN, -dE / VISIBLE_DAM_LEN], dtype=np.float64)   # +Y = 下游(SE, 132.10°)
ORIGIN_E = 0.5 * (SW_E + NE_E)
ORIGIN_N = 0.5 * (SW_N + NE_N)
AZIMUTH_DN_DEG = math.degrees(math.atan2(EY[0], EY[1])) % 360.0

to_wgs = Transformer.from_crs("EPSG:32648", "EPSG:4326", always_xy=True)
ORIGIN_LON, ORIGIN_LAT = to_wgs.transform(ORIGIN_E, ORIGIN_N)

# 高程基准（EGM2008）
DATUM_Z = 1977.0          # 下游消力池尾水基准 = local 0.0 m
SUOLIN_TAIL_EGM = 1972.0  # 锁林厂房河段尾水 = local -5.0 m
POOL_Z_EGM = 1998.5       # FABDEM/Sentinel-2 实测库水位 = local +21.5 m（无缝贴合真实库岸）
NORMAL_POOL_DESIGN = 2002.0
CREST_Z_EGM = 2004.0      # 坝顶高程 = local +27.0 m（最大坝高 46 m）
WAVE_WALL_EGM = 2005.2    # 坝顶防浪墙顶 = local +28.2 m

POOL_LOCAL = POOL_Z_EGM - DATUM_Z        # 21.5 m
CREST_LOCAL = CREST_Z_EGM - DATUM_Z      # 27.0 m
WAVE_LOCAL = WAVE_WALL_EGM - DATUM_Z     # 28.2 m
SUOLIN_TAIL_LOCAL = SUOLIN_TAIL_EGM - DATUM_Z  # -5.0 m


def utm_to_local(e: float, n: float) -> tuple[float, float]:
    ve, vn = e - ORIGIN_E, n - ORIGIN_N
    return float(ve * EX[0] + vn * EX[1]), float(ve * EY[0] + vn * EY[1])


def sample_utm(arr: np.ndarray, qe: np.ndarray, qn: np.ndarray) -> np.ndarray:
    fx = np.clip((qe - left) / 10.0 - 0.5, 0.0, W_utm - 1.0001)
    fy = np.clip((top - qn) / 10.0 - 0.5, 0.0, H_utm - 1.0001)
    x0, y0 = np.floor(fx).astype(int), np.floor(fy).astype(int)
    ux, uy = fx - x0, fy - y0
    return (
        (arr[y0, x0] * (1.0 - ux) + arr[y0, x0 + 1] * ux) * (1.0 - uy)
        + (arr[y0 + 1, x0] * (1.0 - ux) + arr[y0 + 1, x0 + 1] * ux) * uy
    )


def smoothstep(e0: float, e1: float, x: np.ndarray | float) -> np.ndarray | float:
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


# 关键建筑精确 UTM -> 局部坐标（直接由 Sentinel-2 蓝色屋顶 + Google Earth Muse06 0.96 m/px 量测）
PH_X, PH_Y = utm_to_local(387712.0, 3885478.0)
SWY_X, SWY_Y = utm_to_local(387655.0, 3885445.0)
OFF_X, OFF_Y = utm_to_local(387608.0, 3885545.0)
SURGE_X, SURGE_Y = utm_to_local(387478.0, 3885395.0)

# 锁林主厂房精确朝向：主厂房长轴 NNW->SSE（偏西 16°），尾水正交朝向 ENE（东偏北 16°）
v_ene_utm = np.array([math.cos(math.radians(16.0)), math.sin(math.radians(16.0))], dtype=np.float64)
PH_FWD_X = float(v_ene_utm[0] * EX[0] + v_ene_utm[1] * EX[1])
PH_FWD_Y = float(v_ene_utm[0] * EY[0] + v_ene_utm[1] * EY[1])
_ph_fn = math.hypot(PH_FWD_X, PH_FWD_Y)
PH_FWD_X /= _ph_fn
PH_FWD_Y /= _ph_fn

# 厂后弯月形混凝土大护坡顶部控制线（精确贴合 Muse06，留出厂房北侧 ~12m 院坪通道，严防坡脚侵入 72m 主厂房！）
SLOPE_WALL_UTM = [
    (387778.0, 3885602.0),
    (387758.0, 3885566.0),
    (387728.0, 3885540.0),
    (387680.0, 3885529.0),
    (387635.0, 3885514.0),
    (387604.0, 3885486.0),
    (387592.0, 3885446.0),
    (387596.0, 3885412.0),
]
SLOPE_WALL_LOCAL = np.array([utm_to_local(e, n) for e, n in SLOPE_WALL_UTM], dtype=np.float64)

# 西南右坝肩盘山进场白色混凝土道路控制点（见 s2_utm_dam.png 与 grid_dam_topdown.png）
SW_ROAD_UTM = [
    (386790.0, 3884488.0),
    (386845.0, 3884462.0),
    (386885.0, 3884422.0),
    (386908.0, 3884390.0),
    (386936.0, 3884355.0),
    (386960.0, 3884305.0),
]
SW_ROAD_LOCAL = np.array([utm_to_local(e, n) for e, n in SW_ROAD_UTM], dtype=np.float64)

# 锁林河岸东北半岛与南岸杨柳树林区域中心（用于强化实景河岸林带！）
PENIN_N_X, PENIN_N_Y = utm_to_local(387768.0, 3885545.0)
PENIN_S_X, PENIN_S_Y = utm_to_local(387758.0, 3885430.0)

print(f"[海甸峡] 原点 UTM=({ORIGIN_E:.1f}, {ORIGIN_N:.1f}), WGS84=({ORIGIN_LON:.6f}°E, {ORIGIN_LAT:.6f}°N), 下游方位角={AZIMUTH_DN_DEG:.2f}°")
print(f"[海甸峡] 锁林厂房局部坐标: ({PH_X:.1f}, {PH_Y:.1f}), 尾水朝向=({PH_FWD_X:+.3f}, {PH_FWD_Y:+.3f})")
print(f"[海甸峡] 升压站: ({SWY_X:.1f}, {SWY_Y:.1f}), 管理楼: ({OFF_X:.1f}, {OFF_Y:.1f}), 调压井: ({SURGE_X:.1f}, {SURGE_Y:.1f})")

# 2. 在 10m 旋转局部网格上提取真实水体拓扑（2.92 km x 2.92 km，4 个旋转角点 100% 落于 4.8 km 原始栅格内）
HALF_M = 1460.0
STEP_10 = 10.0
N10 = int(round(2 * HALF_M / STEP_10)) + 1  # 293
lx10 = np.linspace(-HALF_M, HALF_M, N10)
ly10 = np.linspace(-HALF_M, HALF_M, N10)
X10, Y10 = np.meshgrid(lx10, ly10)
E10 = ORIGIN_E + X10 * EX[0] + Y10 * EY[0]
N10_utm = ORIGIN_N + X10 * EX[1] + Y10 * EY[1]

fab10 = sample_utm(fabdem_utm, E10, N10_utm)
ndwi10 = sample_utm(ndwi_utm, E10, N10_utm)
rgb10 = np.stack([sample_utm(s2_rgb_utm[c], E10, N10_utm) for c in range(3)], axis=0)

# 2a. 提取上游水库连通域（从坝前 (-20, -60) 生长，严格止于 316 m 大坝上游面！）
dam_barrier = (Y10 > -6.0) & (Y10 < 28.0) & (X10 > -170.0) & (X10 < 175.0)
up_cand = (ndwi10 > 0.025) & (fab10 >= 1990.5) & (~dam_barrier)
lbl_up, _ = label(up_cand)
seed_r = int(np.argmin(np.abs(ly10 - (-65.0))))
seed_c = int(np.argmin(np.abs(lx10 - (-20.0))))
patch_lbl = lbl_up[seed_r - 4:seed_r + 5, seed_c - 4:seed_c + 5]
nonzero_lbls = patch_lbl[patch_lbl > 0]
assert nonzero_lbls.size > 0, "上游库区水体种子未命中 NDWI 水体！"
up_label = int(np.bincount(nonzero_lbls).argmax())
res_mask10 = (lbl_up == up_label)
res_mask10 = binary_closing(res_mask10, iterations=1) & (~dam_barrier)
# 强制清理坝轴下游侧近坝区域（x in [-162, 168], y > -6），确保上游水面止于大坝上游面
res_mask10 = res_mask10 & (~((Y10 > -6.0) & (X10 > -162.0) & (X10 < 168.0)))
dist_up_out10 = distance_transform_edt(~res_mask10) * STEP_10
dist_up_in10 = distance_transform_edt(res_mask10) * STEP_10
print(f"[水体拓扑] 上游库区水体像元: {int(res_mask10.sum())} ({res_mask10.sum() * 100 / 1e4:.2f} ha)")

# 2b. Dijkstra 沿真实河谷低点 + NDWI 追踪整个下游洮河曲流中心线（双槽消力池 -> 东南弯 -> 锁林厂房河段 -> 北出口）
forbidden = res_mask10 | binary_dilation(res_mask10, iterations=2) | ((Y10 < 22.0) & (X10 > -168.0) & (X10 < 172.0))
z_excess = np.maximum(0.0, fab10 - 1966.0)
pixel_cost = 1.0 + 0.35 * (z_excess ** 1.65) - 24.0 * np.clip(ndwi10, 0.0, 0.85)
pixel_cost = np.clip(pixel_cost, 0.35, 5000.0)
pixel_cost = np.where(forbidden, 1e6, pixel_cost)

rows_i, cols_i, vals_i = [], [], []
idx_grid = np.arange(N10 * N10, dtype=np.int32).reshape(N10, N10)
for dr, dc, dist_w in [(-1, 0, 1.0), (1, 0, 1.0), (0, -1, 1.0), (0, 1, 1.0), (-1, -1, 1.414), (-1, 1, 1.414), (1, -1, 1.414), (1, 1, 1.414)]:
    r_s = slice(max(0, -dr), min(N10, N10 - dr))
    c_s = slice(max(0, -dc), min(N10, N10 - dc))
    r_t = slice(max(0, dr), min(N10, N10 + dr))
    c_t = slice(max(0, dc), min(N10, N10 + dc))
    u = idx_grid[r_s, c_s].ravel()
    v = idx_grid[r_t, c_t].ravel()
    w = 0.5 * (pixel_cost[r_s, c_s].ravel() + pixel_cost[r_t, c_t].ravel()) * dist_w
    rows_i.append(u)
    cols_i.append(v)
    vals_i.append(w)

graph = csr_matrix((np.concatenate(vals_i), (np.concatenate(rows_i), np.concatenate(cols_i))), shape=(N10 * N10, N10 * N10))


def rc_of(x: float, y: float) -> tuple[int, int]:
    return int(np.argmin(np.abs(ly10 - y))), int(np.argmin(np.abs(lx10 - x)))


# 起点：错台双槽消力池中心出口 (-70, 108)；中继锚点：锁林真实洮河主槽中心 (387822, 3885500)；终点：北出口边界最低河道像元
start_r, start_c = rc_of(-70.0, 108.0)
mid_x, mid_y = utm_to_local(387822.0, 3885500.0)
mid_r, mid_c = rc_of(mid_x, mid_y)
edge_c = 1
edge_r_cands = np.flatnonzero((ly10 >= -560.0) & (ly10 <= 120.0))
end_r = int(edge_r_cands[int(np.argmin(fab10[edge_r_cands, edge_c] - 20.0 * np.clip(ndwi10[edge_r_cands, edge_c], 0, 1)))])
end_c = edge_c

start_idx = int(idx_grid[start_r, start_c])
mid_idx = int(idx_grid[mid_r, mid_c])
end_idx = int(idx_grid[end_r, end_c])


def trace_path(src_idx: int, dst_idx: int) -> list[int]:
    _, pred = dijkstra(graph, directed=True, indices=src_idx, return_predecessors=True)
    nodes = []
    cur_n = dst_idx
    while cur_n != -9999 and cur_n != src_idx:
        nodes.append(cur_n)
        cur_n = int(pred[cur_n])
    nodes.append(src_idx)
    nodes.reverse()
    return nodes


seg1_nodes = trace_path(start_idx, mid_idx)
seg2_nodes = trace_path(mid_idx, end_idx)
path_nodes = seg1_nodes + seg2_nodes[1:]
assert len(path_nodes) > 40, f"下游河道追踪异常，仅 {len(path_nodes)} 节点"

raw_rx = np.array([lx10[n % N10] for n in path_nodes], dtype=np.float64)
raw_ry = np.array([ly10[n // N10] for n in path_nodes], dtype=np.float64)
raw_rz = np.array([fab10[n // N10, n % N10] for n in path_nodes], dtype=np.float64)

sm_rx = gaussian_filter(raw_rx, sigma=2.2)
sm_ry = gaussian_filter(raw_ry, sigma=2.2)
sm_rx[0], sm_ry[0] = -70.0, 104.0
ds = np.hypot(np.diff(sm_rx), np.diff(sm_ry))
cum_s = np.concatenate([[0.0], np.cumsum(ds)])
total_river_len = float(cum_s[-1])
n_river_pts = max(80, int(round(total_river_len / 10.0)))
s_uniform = np.linspace(0.0, total_river_len, n_river_pts)
rt_x = np.interp(s_uniform, cum_s, sm_rx)
rt_y = np.interp(s_uniform, cum_s, sm_ry)
rt_z_raw = np.interp(s_uniform, cum_s, raw_rz)

# 锁林厂房河段中心点与尾水口距离核算（沿着真实 ENE 尾水方向求交，确保短阔喇叭形尾水湾！）
d_ph_river = np.hypot(rt_x - PH_X, rt_y - PH_Y)
ph_river_idx = int(np.argmin(d_ph_river))
s_ph = float(s_uniform[ph_river_idx])
# 计算从厂房中心沿 PH_FWD 向量到河道中心线的实际距离
proj_river_along = (rt_x - PH_X) * PH_FWD_X + (rt_y - PH_Y) * PH_FWD_Y
proj_river_perp = np.abs(-(rt_x - PH_X) * PH_FWD_Y + (rt_y - PH_Y) * PH_FWD_X)
cand_tr = np.where(proj_river_along > 35.0, proj_river_perp, 1e6)
tr_hit_idx = int(np.argmin(cand_tr))
tail_dist_m = float(np.clip(proj_river_along[tr_hit_idx], 62.0, 125.0))
print(
    f"[下游曲流] 总追踪河长={total_river_len:.0f}m, 锁林厂房距河心={d_ph_river[ph_river_idx]:.1f}m @ s={s_ph:.0f}m, "
    f"沿尾水正交轴距河心={tail_dist_m:.1f}m (河心 {rt_x[tr_hit_idx]:.1f}, {rt_y[tr_hit_idx]:.1f})"
)

rt_z_smooth = gaussian_filter(rt_z_raw, sigma=6.0)
rt_z_target = np.interp(
    s_uniform,
    [0.0, 80.0, s_ph, total_river_len],
    [DATUM_Z, DATUM_Z - 0.3, SUOLIN_TAIL_EGM, SUOLIN_TAIL_EGM - 1.6],
)
rt_z_egm = np.minimum.accumulate(0.35 * np.minimum(rt_z_smooth, rt_z_target + 1.5) + 0.65 * rt_z_target)
rt_z_egm[:4] = DATUM_Z
rt_z_local = rt_z_egm - DATUM_Z

# 3. 升采样至 4m 高精度局部网格（731 x 731 = 2.92 km x 2.92 km）
STEP_4 = 4.0
N4 = int(round(2 * HALF_M / STEP_4)) + 1  # 731
tx4 = np.linspace(-HALF_M, HALF_M, N4)
ty4 = np.linspace(-HALF_M, HALF_M, N4)
X4, Y4 = np.meshgrid(tx4, ty4)
E4 = ORIGIN_E + X4 * EX[0] + Y4 * EY[0]
N4_utm = ORIGIN_N + X4 * EX[1] + Y4 * EY[1]

fab4 = sample_utm(fabdem_utm, E4, N4_utm)
ndwi4 = sample_utm(ndwi_utm, E4, N4_utm)
s2_r4 = sample_utm(s2_rgb_utm[0], E4, N4_utm)
s2_g4 = sample_utm(s2_rgb_utm[1], E4, N4_utm)
s2_b4 = sample_utm(s2_rgb_utm[2], E4, N4_utm)


def sample_10(arr: np.ndarray, qx: np.ndarray, qy: np.ndarray) -> np.ndarray:
    fx = np.clip((qx + HALF_M) / STEP_10, 0.0, N10 - 1.0001)
    fy = np.clip((qy + HALF_M) / STEP_10, 0.0, N10 - 1.0001)
    x0, y0 = np.floor(fx).astype(int), np.floor(fy).astype(int)
    ux, uy = fx - x0, fy - y0
    return (
        (arr[y0, x0] * (1.0 - ux) + arr[y0, x0 + 1] * ux) * (1.0 - uy)
        + (arr[y0 + 1, x0] * (1.0 - ux) + arr[y0 + 1, x0 + 1] * ux) * uy
    )


res_mask4 = sample_10(res_mask10.astype(np.float64), X4, Y4) > 0.35
dist_up_out4 = sample_10(dist_up_out10, X4, Y4)
dist_up_in4 = sample_10(dist_up_in10, X4, Y4)

# 10m 向量化求最近河道距离与水面高程，再双线性升采样至 4m
dx_r = X10[:, :, None] - rt_x[None, None, :]
dy_r = Y10[:, :, None] - rt_y[None, None, :]
d2_r = dx_r * dx_r + dy_r * dy_r
nearest_ri = np.argmin(d2_r, axis=2)
river_dist10 = np.sqrt(np.take_along_axis(d2_r, nearest_ri[:, :, None], axis=2)[:, :, 0])
river_z10 = rt_z_local[nearest_ri]

river_dist4 = sample_10(river_dist10, X4, Y4)
river_z4 = sample_10(river_z10, X4, Y4)


def rect_mask(x0: float, x1: float, y0: float, y1: float, pad: float = 12.0) -> np.ndarray:
    mx = smoothstep(x0 - pad, x0, X4) * (1.0 - smoothstep(x1, x1 + pad, X4))
    my = smoothstep(y0 - pad, y0, Y4) * (1.0 - smoothstep(y1, y1 + pad, Y4))
    return mx * my


def polyline_dist(px: np.ndarray, py: np.ndarray, pts: np.ndarray) -> np.ndarray:
    """计算网格上每个点到二维折线的最短欧氏距离。"""
    min_d2 = np.full_like(px, 1e12, dtype=np.float64)
    for k in range(len(pts) - 1):
        ax, ay = float(pts[k, 0]), float(pts[k, 1])
        bx, by = float(pts[k + 1, 0]), float(pts[k + 1, 1])
        abx, aby = bx - ax, by - ay
        ab2 = max(1e-6, abx * abx + aby * aby)
        t = np.clip(((px - ax) * abx + (py - ay) * aby) / ab2, 0.0, 1.0)
        cx, cy = ax + t * abx, ay + t * aby
        d2 = (px - cx) ** 2 + (py - cy) ** 2
        min_d2 = np.minimum(min_d2, d2)
    return np.sqrt(min_d2)


# 4. 宏观 DEM 水工整平（严丝合缝匹配 316 m 大坝、错台双槽消力池、左岸进水口、锁林厂房及河床）
z_base4 = gaussian_filter(fab4 - DATUM_Z, sigma=0.75)

# 4a. 上游库盆水下疏浚与库岸防穿帮保护
w_in4 = smoothstep(0.0, 48.0, dist_up_in4)
z_base4 = np.where(res_mask4, np.minimum(z_base4, POOL_LOCAL - 1.4 - 18.0 * w_in4), z_base4)
near_up_dry = (~res_mask4) & (dist_up_out4 < 42.0) & (Y4 < -7.0) & (z_base4 < POOL_LOCAL + 1.2)
z_base4 = np.where(near_up_dry, np.maximum(z_base4, POOL_LOCAL + 0.7 + 0.28 * dist_up_out4), z_base4)

# 4b. 错台双槽消力池底板整平：
#   - 东北左槽（3 孔泄洪冲沙闸，x in [-107, -57], y in [-8, +104]）：更长更深 (-4.2 m)
#   - 西南右槽（2 孔溢流表孔坝段，x in [-58, -30], y in [-8, +76]）：较短 (-3.2 m)
#   - 下游防冲消力墩护坦（x in [-107, -30], y in [72, +124]）：-2.8 m
sluice_basin_cut = rect_mask(-107.0, -57.0, -8.0, 104.0, pad=12.0)
overflow_basin_cut = rect_mask(-58.0, -30.0, -8.0, 76.0, pad=10.0)
baffle_apron_cut = rect_mask(-107.0, -30.0, 72.0, 124.0, pad=12.0)
z_base4 = z_base4 * (1.0 - sluice_basin_cut) + np.minimum(z_base4, -4.2) * sluice_basin_cut
z_base4 = z_base4 * (1.0 - overflow_basin_cut) + np.minimum(z_base4, -3.2) * overflow_basin_cut
z_base4 = z_base4 * (1.0 - baffle_apron_cut) + np.minimum(z_base4, -2.8) * baffle_apron_cut

# 大坝上游面（含 316 m 全长右岸 RCC 坝前水下库盆，避免水体前缘露底）
up_apron = rect_mask(-106.0, 140.0, -28.0, -4.5, pad=10.0) * (1.0 - smoothstep(POOL_LOCAL + 1.2, POOL_LOCAL + 5.5, fab4 - DATUM_Z))
z_base4 = np.minimum(z_base4, z_base4 * (1.0 - up_apron) + (POOL_LOCAL - 6.0) * up_apron)

# 4c. 左岸发电引水进水口前沿水下池槽 + 进水口平台与机楼庭院（x in [-144, -108], y in [-76, -10]）
intake_pad = rect_mask(-142.0, -112.0, -72.0, -10.0, pad=12.0)
z_base4 = z_base4 * (1.0 - intake_pad) + (CREST_LOCAL - 0.25) * intake_pad
intake_front = rect_mask(-111.0, -88.0, -76.0, -14.0, pad=8.0)
z_base4 = np.minimum(z_base4, z_base4 * (1.0 - intake_front) + (POOL_LOCAL - 7.5) * intake_front)

# 4d. 下游洮河曲流河床开挖（峡谷段半宽 25m，锁林宽谷河段自然展宽至 35m，完美贴合 HD_GSRB_01 宽阔翡翠洮河！）
suolin_wide = 1.0 - smoothstep(180.0, 420.0, np.hypot(X4 - PH_X, Y4 - PH_Y))
ch_half_w = 25.0 + 10.0 * suolin_wide
ch_w = 1.0 - smoothstep(ch_half_w - 6.0, ch_half_w + 15.0, river_dist4)
ch_w = np.where(res_mask4 | (dist_up_out4 < 18.0), 0.0, ch_w)
z_base4 = np.minimum(z_base4, z_base4 * (1.0 - ch_w) + (river_z4 - 3.6) * ch_w)

# 4e. 锁林 60 MW 厂房下台地 + 110 kV 升压站 + 厂后弯月大护坡连续斜坡 + 短阔喇叭尾水湾 + 上台地管理楼精确整平
PH_DECK_Z = SUOLIN_TAIL_LOCAL + 6.4  # 1978.4 m EGM2008（= local +1.4 m）
OFF_DECK_Z = max(
    PH_DECK_Z + 14.2,
    float(sample_utm(fabdem_utm, np.array([[387608.0]]), np.array([[3885545.0]]))[0, 0]) - DATUM_Z - 2.0,
)  # 约 local +15.6..17.5 m（高出厂房院坪 ~15 m，与 HD_GSRB_01 厂后大护坡高度 100% 吻合！）

# 计算 4m 网格上每一点相对厂后大护坡弯弧的有符号法向距离（正=厂房/升压站低院坪侧，负=管理楼上台地侧）
def signed_polyline_dist(px: np.ndarray, py: np.ndarray, pts: np.ndarray, ref_x: float, ref_y: float) -> tuple[np.ndarray, np.ndarray]:
    best_d2 = np.full_like(px, 1e12, dtype=np.float64)
    best_sign = np.ones_like(px, dtype=np.float64)
    for k in range(len(pts) - 1):
        ax, ay = float(pts[k, 0]), float(pts[k, 1])
        bx, by = float(pts[k + 1, 0]), float(pts[k + 1, 1])
        abx, aby = bx - ax, by - ay
        ab_len = max(1e-5, math.hypot(abx, aby))
        t = np.clip(((px - ax) * abx + (py - ay) * aby) / (ab_len * ab_len), 0.0, 1.0)
        cx, cy = ax + t * abx, ay + t * aby
        d2 = (px - cx) ** 2 + (py - cy) ** 2
        # 法向指向参考点（厂房侧）为正
        nx_s, ny_s = -aby / ab_len, abx / ab_len
        mx, my = 0.5 * (ax + bx), 0.5 * (ay + by)
        if nx_s * (ref_x - mx) + ny_s * (ref_y - my) < 0.0:
            nx_s, ny_s = -nx_s, -ny_s
        dot_n = (px - cx) * nx_s + (py - cy) * ny_s
        better = d2 < best_d2
        best_d2 = np.where(better, d2, best_d2)
        best_sign = np.where(better, np.where(dot_n >= 0.0, 1.0, -1.0), best_sign)
    dist = np.sqrt(best_d2)
    return dist, dist * best_sign


slope_wall_dist4, slope_wall_signed4 = signed_polyline_dist(X4, Y4, SLOPE_WALL_LOCAL, PH_X, PH_Y)

# 锁林厂区连续双级台地整平（斜坡略退入山体 3.5 m，确保 3D 混凝土大护坡 100% 饱满覆面无露土！）：
suolin_complex_mask = (1.0 - smoothstep(82.0, 128.0, np.hypot(X4 - (PH_X + 18.0), Y4 - (PH_Y - 22.0))))
suolin_complex_mask *= (1.0 - smoothstep(14.0, 32.0, (X4 - PH_X) * PH_FWD_X + (Y4 - PH_Y) * PH_FWD_Y))
ramp_t = np.clip((slope_wall_signed4 + 3.5) / 16.0, 0.0, 1.0)
suolin_target_z = OFF_DECK_Z * (1.0 - ramp_t) + PH_DECK_Z * ramp_t
z_base4 = z_base4 * (1.0 - suolin_complex_mask) + suolin_target_z * suolin_complex_mask

# 用厂房局部坐标系 (u_ph = 朝河道 ENE, v_ph = 朝北北西 NNW) 精细收整厂房及升压站院坪 + 短阔喇叭尾水湾
rel_px, rel_py = X4 - PH_X, Y4 - PH_Y
u_ph = rel_px * PH_FWD_X + rel_py * PH_FWD_Y
v_ph = -rel_px * PH_FWD_Y + rel_py * PH_FWD_X

ph_yard_pad = (
    smoothstep(-58.0, -40.0, u_ph)
    * (1.0 - smoothstep(16.0, 26.0, u_ph))
    * smoothstep(-60.0, -44.0, v_ph)
    * (1.0 - smoothstep(38.0, 48.0, v_ph))
    * smoothstep(10.0, 18.0, slope_wall_signed4)
)
z_base4 = z_base4 * (1.0 - ph_yard_pad) + PH_DECK_Z * ph_yard_pad

swy_pad = rect_mask(SWY_X - 30.0, SWY_X + 30.0, SWY_Y - 32.0, SWY_Y + 32.0, pad=12.0) * smoothstep(10.0, 18.0, slope_wall_signed4)
z_base4 = z_base4 * (1.0 - swy_pad) + (PH_DECK_Z + 0.3) * swy_pad

# 短阔喇叭形尾水湾（从厂房东墙 u_ph = +12 m 完整开挖至洮河主槽，消除一切水边穿帮黑缝！）
tr_half_w = 24.0 + 11.0 * smoothstep(20.0, tail_dist_m, u_ph)
tailrace_cut = (
    smoothstep(10.0, 17.0, u_ph)
    * (1.0 - smoothstep(tail_dist_m + 14.0, tail_dist_m + 28.0, u_ph))
    * (1.0 - smoothstep(tr_half_w - 3.0, tr_half_w + 10.0, np.abs(v_ph)))
)
z_base4 = np.minimum(z_base4, z_base4 * (1.0 - tailrace_cut) + (SUOLIN_TAIL_LOCAL - 3.8) * tailrace_cut)

# 上台地（管理楼 + 蓝色运动场）
off_pad = rect_mask(OFF_X - 42.0, OFF_X + 42.0, OFF_Y - 34.0, OFF_Y + 34.0, pad=16.0) * (1.0 - smoothstep(-6.0, 4.0, slope_wall_signed4))
z_base4 = z_base4 * (1.0 - off_pad) + OFF_DECK_Z * off_pad

# 调压井圆台轻微整平
surge_z_ref = float(sample_utm(fabdem_utm, np.array([[387478.0]]), np.array([[3885395.0]]))[0, 0]) - DATUM_Z
surge_pad = 1.0 - smoothstep(18.0, 32.0, np.hypot(X4 - SURGE_X, Y4 - SURGE_Y))
z_base4 = z_base4 * (1.0 - surge_pad) + surge_z_ref * surge_pad

# 5. 构建两套解耦掩膜：
#   - prot：地形微地貌保护掩膜（保护大坝、消力池、进水口、锁林厂区、道路、库岸与河道不被噪声扰动）
#   - foliage_block：紧贴混凝土实体轮廓的植被禁区（允许右岸 RCC 坝脚林带 + 锁林东北/南岸杨柳树半岛茂密生林！）
sw_road_dist4 = polyline_dist(X4, Y4, SW_ROAD_LOCAL)

prot = np.zeros_like(z_base4)
prot = np.maximum(prot, rect_mask(-164.0, 168.0, -30.0, 30.0, pad=14.0))            # 316 m 大坝全长
prot = np.maximum(prot, rect_mask(-114.0, -24.0, -14.0, 128.0, pad=14.0))           # 双槽消力池与消力墩
prot = np.maximum(prot, rect_mask(-148.0, -90.0, -82.0, -6.0, pad=12.0))            # 左岸进水口与机楼庭院
prot = np.maximum(prot, suolin_complex_mask)
prot = np.maximum(prot, ph_yard_pad)
prot = np.maximum(prot, swy_pad)
prot = np.maximum(prot, tailrace_cut)
prot = np.maximum(prot, off_pad)
prot = np.maximum(prot, 1.0 - smoothstep(14.0, 26.0, slope_wall_dist4))             # 厂后大护坡弯弧
prot = np.maximum(prot, 1.0 - smoothstep(6.0, 14.0, sw_road_dist4))                 # 西南右坝肩道路
prot = np.maximum(prot, surge_pad)                                                   # 调压井
shore_prot = np.where(res_mask4, 1.0, 1.0 - smoothstep(1.0, 11.0, dist_up_out4))
river_prot = 1.0 - smoothstep(18.0, 35.0, river_dist4)
prot = np.maximum(prot, np.maximum(shore_prot, river_prot))
free_w = 1.0 - np.clip(prot, 0.0, 1.0)

# 紧致混凝土禁树区（仅排除实体建构筑物 + 路面 + 水面，让大坝右岸坝脚森林与锁林河岸杨柳林紧贴建筑生长！）
foliage_block = np.zeros_like(z_base4, dtype=bool)
foliage_block |= (X4 > -162.0) & (X4 < 166.0) & (Y4 > -12.0) & (Y4 < 23.0)          # 大坝本体（允许 y>23 右岸坝脚茂密生林！）
foliage_block |= (X4 > -112.0) & (X4 < -28.0) & (Y4 > -12.0) & (Y4 < 126.0)         # 双槽消力池与消力墩区
foliage_block |= (X4 > -108.0) & (X4 < -88.0) & (Y4 >= 120.0) & (Y4 < 166.0)        # 左岸下游护岸道路带
foliage_block |= (X4 > -145.0) & (X4 < -104.0) & (Y4 > -78.0) & (Y4 < -4.0)         # 左岸进水口庭院与控制楼
foliage_block |= (sw_road_dist4 < 10.5)                                              # 西南右坝肩进场路
# 锁林厂区精确禁树区：排除主/副厂房、升压站、尾水湾、大护坡、管理楼、调压井；明确保留东北半岛 & 南岸河岸林带！
foliage_block |= (u_ph > -46.0) & (u_ph < 20.0) & (v_ph > -48.0) & (v_ph < 46.0)    # 主/副厂房院坪
foliage_block |= (u_ph >= 16.0) & (u_ph < tail_dist_m + 14.0) & (np.abs(v_ph) < tr_half_w + 3.0)  # 尾水湾水面及护墙
foliage_block |= (np.abs(X4 - SWY_X) < 30.0) & (np.abs(Y4 - SWY_Y) < 34.0)          # 110 kV 升压站
foliage_block |= (slope_wall_dist4 < 18.0)                                           # 厂后光滑混凝土大护坡
foliage_block |= (np.abs(X4 - OFF_X) < 34.0) & (np.abs(Y4 - OFF_Y) < 28.0)          # 管理楼与运动场
foliage_block |= (np.hypot(X4 - SURGE_X, Y4 - SURGE_Y) < 24.0)                       # 调压井圆台


def make_noise_grid(seed: int, grid_n: int) -> np.ndarray:
    return np.random.default_rng(seed).uniform(-1.0, 1.0, (grid_n, grid_n))


def sample_periodic_noise(grid: np.ndarray, ux: np.ndarray, uy: np.ndarray) -> np.ndarray:
    n = grid.shape[0]
    fx = np.mod(ux, n)
    fy = np.mod(uy, n)
    x0 = np.floor(fx).astype(int) % n
    y0 = np.floor(fy).astype(int) % n
    x1 = (x0 + 1) % n
    y1 = (y0 + 1) % n
    tx = fx - np.floor(fx)
    ty = fy - np.floor(fy)
    sx = tx * tx * tx * (tx * (tx * 6.0 - 15.0) + 10.0)
    sy = ty * ty * ty * (ty * (ty * 6.0 - 15.0) + 10.0)
    return (
        (grid[y0, x0] * (1.0 - sx) + grid[y0, x1] * sx) * (1.0 - sy)
        + (grid[y1, x0] * (1.0 - sx) + grid[y1, x1] * sx) * sy
    )


g_n1 = make_noise_grid(4201, 128)
g_n2 = make_noise_grid(4202, 128)
g_n3 = make_noise_grid(4203, 128)
g_n4 = make_noise_grid(4204, 128)

z_macro_smooth = gaussian_filter(z_base4, sigma=3.5)
gy_m, gx_m = np.gradient(z_macro_smooth, STEP_4)
slope_macro = np.hypot(gx_m, gy_m)
inv_sl = 1.0 / np.maximum(slope_macro, 0.08)
down_x, down_y = -gx_m * inv_sl, -gy_m * inv_sl
cont_x, cont_y = -down_y, down_x

warp_x = sample_periodic_noise(g_n1, X4 / 180.0, Y4 / 180.0) * 28.0
warp_y = sample_periodic_noise(g_n2, X4 / 180.0 + 13.7, Y4 / 180.0 - 7.3) * 28.0
XW, YW = X4 + warp_x, Y4 + warp_y

r1 = 1.0 - np.abs(sample_periodic_noise(g_n1, XW / 140.0, YW / 140.0))
r2 = 1.0 - np.abs(sample_periodic_noise(g_n2, XW / 65.0 + 4.1, YW / 65.0 - 2.9))
r3 = 1.0 - np.abs(sample_periodic_noise(g_n3, XW / 30.0 - 1.8, YW / 30.0 + 6.5))
ridge_field = (r1 * r1 - 0.38) * 6.5 + (r2 * r2 - 0.38) * 3.2 * (0.45 + 0.55 * r1) + (r3 * r3 - 0.38) * 1.4

u_cont = (XW * cont_x + YW * cont_y) / 38.0
u_down = (XW * down_x + YW * down_y) / 145.0
gully1 = 1.0 - np.abs(sample_periodic_noise(g_n3, u_cont, u_down))
gully_w = smoothstep(0.32, 0.78, slope_macro) * (1.0 - smoothstep(1.4, 2.2, slope_macro))
gully_disp = ((gully1 * gully1 - 0.42) * 4.2) * gully_w

# 仅极陡崖壁雕刻有机岩层，彻底杜绝缓坡人工等高线波纹
strata_phase = (z_base4 + 0.14 * XW - 0.11 * YW) * 0.34 + sample_periodic_noise(g_n2, XW / 55.0, YW / 55.0) * 5.2
cliff_ledge = np.sin(strata_phase) * 1.45 * smoothstep(0.76, 1.25, slope_macro)

slope_amp = 0.22 + 0.78 * smoothstep(0.28, 1.00, slope_macro)
delta_z = np.clip((ridge_field * slope_amp + gully_disp + cliff_ledge) * free_w, -10.0, 10.0)
z_eroded4 = z_base4 + delta_z

z_eroded4 = np.where(res_mask4, np.minimum(z_eroded4, POOL_LOCAL - 1.2), z_eroded4)
z_eroded4 = np.where(near_up_dry, np.maximum(z_eroded4, POOL_LOCAL + 0.6), z_eroded4)
print(f"[微地貌] 4m 侵蚀 delta_z: min={delta_z.min():.2f}m, max={delta_z.max():.2f}m, std={delta_z.std():.2f}m")

# 6. 烘焙 1024x1024 RGBA 地质 Splat 图（R=曲率, G=陡崖裸岩, B=8方位峡谷AO, A=消落带与河滩）
gy_e, gx_e = np.gradient(z_eroded4, STEP_4)
slope_e = np.hypot(gx_e, gy_e)
curv_fine = z_eroded4 - gaussian_filter(z_eroded4, sigma=2.2)
curv_med = z_eroded4 - gaussian_filter(z_eroded4, sigma=5.5)
curvature = np.clip(0.5 + (curv_fine * 0.085 + curv_med * 0.032), 0.0, 1.0)


def sample_4m(arr: np.ndarray, qx: np.ndarray, qy: np.ndarray) -> np.ndarray:
    fx = np.clip((qx + HALF_M) / STEP_4, 0.0, N4 - 1.0001)
    fy = np.clip((qy + HALF_M) / STEP_4, 0.0, N4 - 1.0001)
    x0, y0 = np.floor(fx).astype(int), np.floor(fy).astype(int)
    ux, uy = fx - x0, fy - y0
    return (
        (arr[y0, x0] * (1.0 - ux) + arr[y0, x0 + 1] * ux) * (1.0 - uy)
        + (arr[y0 + 1, x0] * (1.0 - ux) + arr[y0 + 1, x0 + 1] * ux) * uy
    )


ao_accum = np.zeros_like(z_eroded4)
for ang in np.linspace(0.0, 2.0 * math.pi, 8, endpoint=False):
    dx_a, dy_a = math.cos(ang), math.sin(ang)
    max_tan = np.zeros_like(z_eroded4)
    for dist_m in (12.0, 28.0, 62.0, 125.0):
        zh = sample_4m(z_eroded4, X4 + dx_a * dist_m, Y4 + dy_a * dist_m)
        max_tan = np.maximum(max_tan, np.maximum(0.0, (zh - z_eroded4) / dist_m))
    ao_accum += 1.0 / np.sqrt(1.0 + max_tan * max_tan)
geo_ao = np.clip((ao_accum / 8.0) ** 1.35, 0.28, 1.0)
gully_ao = np.clip(1.0 - np.maximum(0.0, 0.48 - curvature) * 0.85, 0.62, 1.0)
geo_ao = np.clip(geo_ao * gully_ao, 0.25, 1.0)

n_band = sample_periodic_noise(g_n3, X4 / 40.0, Y4 / 40.0)
dd_mask = (
    smoothstep(POOL_LOCAL - 2.0, POOL_LOCAL + 0.3, z_eroded4)
    * (1.0 - smoothstep(POOL_LOCAL + 3.2 + n_band * 1.4, POOL_LOCAL + 5.8 + n_band * 1.4, z_eroded4))
    * (1.0 - smoothstep(0.0, 38.0, dist_up_out4))
)
shoal_mask = (
    (1.0 - smoothstep(18.0, 50.0, river_dist4))
    * (1.0 - smoothstep(river_z4 + 1.8, river_z4 + 8.5, z_eroded4))
    * (1.0 - smoothstep(0.45, 0.85, slope_e))
    * (~res_mask4).astype(np.float64)
)
drawdown_shoal4 = np.clip(np.maximum(dd_mask, shoal_mask * 0.85), 0.0, 1.0)
cliff_mask4 = np.clip(smoothstep(0.68, 1.32, slope_e) + np.maximum(0.0, curvature - 0.62) * 1.10, 0.0, 1.0)

geo_rgba = np.stack([
    curvature[::-1, :],
    cliff_mask4[::-1, :],
    geo_ao[::-1, :],
    drawdown_shoal4[::-1, :],
], axis=-1)
geo_splat_path = SCENE_BUNDLE_DIR / "geo-splat.png"
Image.fromarray((geo_rgba * 255.0).clip(0, 255).astype(np.uint8), mode="RGBA").resize((1024, 1024), Image.Resampling.BILINEAR).save(geo_splat_path, optimize=True)
print(f"[完成] 1024px Geo-Splat: {geo_splat_path} ({geo_splat_path.stat().st_size / 1024:.1f} KB)")

# 7. 构建 2048x2048 夏季实景宏观地形反照率图（仅在紧致混凝土区中和卫星旧影，完整保留大坝右岸坝脚绿林与锁林河岸绿半岛！）
rgb_4 = np.stack([s2_r4, s2_g4, s2_b4], axis=-1)[::-1, :, :]
p1, p99 = np.percentile(rgb_4, [1.2, 99.5])
rgb_norm = np.clip((rgb_4 - p1) / max(p99 - p1, 1.0), 0.0, 1.0)
rgb_norm = np.power(rgb_norm, 1.02) * 0.94

exg4 = 2.0 * rgb_norm[:, :, 1] - rgb_norm[:, :, 0] - rgb_norm[:, :, 2]
veg4 = smoothstep(0.015, 0.14, exg4)

# 紧致中和 3D 建构筑物脚底旧影（彻底消除主厂房地面卫星蓝屋顶残影，同时不中和右岸坝脚森林与锁林杨柳半岛！）
ph_blue_clear = (np.hypot(X4[::-1, :] - PH_X, Y4[::-1, :] - PH_Y) < 58.0).astype(np.float64)
neut_mask = gaussian_filter(np.maximum(foliage_block[::-1, :].astype(np.float64), ph_blue_clear), sigma=2.5)
neut_mask = np.clip(neut_mask, 0.0, 1.0)
rgb_norm = rgb_norm * (1.0 - 0.85 * neut_mask[:, :, None]) + np.array([0.48, 0.47, 0.43])[None, None, :] * (0.85 * neut_mask[:, :, None])

curv_f = curvature[::-1, :]
cliff_f = cliff_mask4[::-1, :]
ao_f = geo_ao[::-1, :]
dd_f = drawdown_shoal4[::-1, :]
res_f = res_mask4[::-1, :]
z_f = z_eroded4[::-1, :]

fol_col = np.stack([
    0.11 + 0.07 * curv_f,
    0.27 + 0.15 * np.clip(curv_f * 0.6 + veg4 * 0.5, 0, 1),
    0.09 + 0.05 * curv_f,
], axis=-1)
fol_w = np.clip(veg4 * 0.44 * (1.0 - cliff_f) * (1.0 - dd_f), 0.0, 0.42)
macro_rgb = rgb_norm * (1.0 - fol_w[:, :, None]) + fol_col * fol_w[:, :, None]

rock_dark = np.array([0.36, 0.32, 0.27])
rock_pale = np.array([0.58, 0.50, 0.40])
cliff_rgb = rock_dark[None, None, :] * (1.0 - curv_f[:, :, None]) + rock_pale[None, None, :] * curv_f[:, :, None]
macro_rgb = macro_rgb * (1.0 - cliff_f[:, :, None] * 0.55) + cliff_rgb * (cliff_f[:, :, None] * 0.55)

dd_rgb = np.array([0.66, 0.60, 0.49])
macro_rgb = macro_rgb * (1.0 - dd_f[:, :, None] * 0.52) + dd_rgb[None, None, :] * (dd_f[:, :, None] * 0.52)
macro_rgb *= (0.70 + 0.34 * ao_f[:, :, None])

depth_f = np.maximum(0.0, POOL_LOCAL - z_f)
bed_t = smoothstep(0.0, 10.0, depth_f)
bed_col = np.array([0.38, 0.44, 0.32])[None, None, :] * (1.0 - bed_t[:, :, None]) + np.array([0.07, 0.19, 0.16])[None, None, :] * bed_t[:, :, None]
macro_rgb = np.where(res_f[:, :, None], macro_rgb * 0.15 + bed_col * 0.85, macro_rgb)

base_2k = np.array(
    Image.fromarray((macro_rgb * 255.0).clip(0, 255).astype(np.uint8)).resize((2048, 2048), Image.Resampling.BICUBIC),
    dtype=np.float32,
) / 255.0
grain = np.random.default_rng(20261209).normal(0.0, 0.025, (2048, 2048)).astype(np.float32)
base_2k = np.clip(base_2k * (1.0 + grain[:, :, None]), 0.0, 1.0)
tex_path = DATA_DIR / "haidianxia_terrain_2048.jpg"
Image.fromarray((base_2k * 255.0).astype(np.uint8)).save(tex_path, quality=91)
print("[完成] 2048px 宏观地形反照率图:", tex_path)

# 8. 生成 512x512 水深/岸距/峡谷日照数据图
dist_shore4 = gaussian_filter(distance_transform_edt(res_mask4) * STEP_4, sigma=1.1)
water_depth4 = gaussian_filter(
    np.where(res_mask4, np.maximum(0.0, POOL_LOCAL - z_eroded4), np.maximum(0.0, river_z4 - z_eroded4)),
    sigma=1.2,
)
sun_dx, sun_dy, sun_tan = 0.55, 0.68, 0.88
shadow_occ = np.zeros_like(z_eroded4)
for step_m in (20, 40, 70, 110, 160, 220, 300, 400):
    z_hit = sample_4m(z_eroded4, X4 + sun_dx * step_m, Y4 + sun_dy * step_m)
    shadow_occ = np.maximum(shadow_occ, smoothstep(-6.0, 22.0, z_hit - (z_eroded4 + sun_tan * step_m)))
sun_vis4 = 1.0 - gaussian_filter(shadow_occ, sigma=2.0) * 0.72

water_rgb = np.stack([
    np.clip(water_depth4[::-1, :] / 24.0, 0.0, 1.0),
    np.clip(dist_shore4[::-1, :] / 55.0, 0.0, 1.0),
    np.clip(sun_vis4[::-1, :], 0.0, 1.0),
], axis=-1)
water_data_path = SCENE_BUNDLE_DIR / "water-data.png"
Image.fromarray((water_rgb * 255.0).clip(0, 255).astype(np.uint8)).resize((512, 512), Image.Resampling.BILINEAR).save(water_data_path, optimize=True)
print(f"[完成] 512px 水体数据图: {water_data_path} ({water_data_path.stat().st_size / 1024:.1f} KB)")

# 9. 采样 12,000 株 Sentinel-2 染色乔灌植被（强加密右岸 RCC 坝脚林带、左岸陡坡绿林及锁林河岸东北/南侧杨柳半岛！）
rng_f = np.random.default_rng(20261210)
exg_direct = exg4[::-1, :]
s2_col_direct = rgb_norm[::-1, :, :]

in_bounds = (np.abs(X4) < HALF_M - 110.0) & (np.abs(Y4) < HALF_M - 110.0)
not_water = (~res_mask4) & (river_dist4 > (ch_half_w - 2.0))
above_water = np.where(dist_up_out4 < 40.0, z_eroded4 > POOL_LOCAL + 1.8, z_eroded4 > river_z4 + 1.8)
not_sheer = slope_e < 1.18
not_civil = ~foliage_block

# 重点实景茂林区加权（对照 grid_dam_topdown.png、海甸峡_B04_02、HD_GSRB_01！）
dam_toe_forest = (X4 > -26.0) & (X4 < 155.0) & (Y4 > 23.0) & (Y4 < 145.0)
left_dam_hill = (X4 > -195.0) & (X4 < -105.0) & (Y4 > 15.0) & (Y4 < 175.0)
suolin_penin_n = np.hypot(X4 - PENIN_N_X, Y4 - PENIN_N_Y) < 46.0
suolin_penin_s = np.hypot(X4 - PENIN_S_X, Y4 - PENIN_S_Y) < 42.0
hero_grove = dam_toe_forest | left_dam_hill | suolin_penin_n | suolin_penin_s

green_enough = (exg_direct > 0.022) | hero_grove
dist_dam = np.hypot(X4, Y4)
dist_ph = np.hypot(X4 - PH_X, Y4 - PH_Y)
near_boost = np.where(hero_grove, 4.8, np.where((dist_dam < 650.0) | (dist_ph < 480.0), 1.65, 0.55))
veg_weight = smoothstep(0.015, 0.14, exg_direct) * 0.80 + 0.20

elig = in_bounds & not_water & above_water & not_sheer & not_civil & green_enough
prob_map = np.where(elig, near_boost * veg_weight * (1.0 - smoothstep(0.78, 1.18, slope_e)), 0.0)
flat_p = prob_map.ravel()
total_p = float(flat_p.sum())
assert total_p > 0.0, "植被采样候选区为空！"

N_TREES = 12000
chosen = rng_f.choice(flat_p.size, size=N_TREES, replace=True, p=flat_p / total_p)
cy_idx, cx_idx = np.divmod(chosen, N4)
jx = tx4[cx_idx] + rng_f.uniform(-2.6, 2.6, N_TREES)
jy = ty4[cy_idx] + rng_f.uniform(-2.6, 2.6, N_TREES)
jz = sample_4m(z_eroded4, jx, jy)
j_slope = sample_4m(slope_e, jx, jy)
in_suolin_grove = (np.hypot(jx - PENIN_N_X, jy - PENIN_N_Y) < 48.0) | (np.hypot(jx - PENIN_S_X, jy - PENIN_S_Y) < 44.0)
j_scale = rng_f.uniform(0.72, 1.52, N_TREES) * np.where(in_suolin_grove, 1.28, np.where(j_slope > 0.72, 0.80, 1.04))

s2_r_t = sample_4m(s2_col_direct[:, :, 0], jx, jy)
s2_g_t = sample_4m(s2_col_direct[:, :, 1], jx, jy)
tone_var = rng_f.uniform(-0.06, 0.06, N_TREES)
col_r = np.clip(0.11 + s2_r_t * 0.22 + tone_var, 0.06, 0.32)
col_g = np.clip(0.28 + s2_g_t * 0.36 + tone_var, 0.18, 0.56)
col_b = np.clip(0.08 + s2_r_t * 0.12 + tone_var * 0.5, 0.05, 0.20)

fol_packed = np.empty((N_TREES, 7), dtype=np.int16)
fol_packed[:, 0] = np.round(jx * 10.0).astype(np.int16)
fol_packed[:, 1] = np.round(jy * 10.0).astype(np.int16)
fol_packed[:, 2] = np.round(jz * 10.0).astype(np.int16)
fol_packed[:, 3] = np.round(j_scale * 100.0).astype(np.int16)
fol_packed[:, 4] = np.round(col_r * 255.0).astype(np.int16)
fol_packed[:, 5] = np.round(col_g * 255.0).astype(np.int16)
fol_packed[:, 6] = np.round(col_b * 255.0).astype(np.int16)

fol_bin_path = SCENE_BUNDLE_DIR / "foliage.bin"
fol_packed.tofile(fol_bin_path)
print(f"[完成] {N_TREES} 株植被二进制: {fol_bin_path} ({fol_bin_path.stat().st_size / 1024:.1f} KB)")

# 10. 输出 2D 拓扑自检图（核对 316 m 大坝、错台双槽、大护坡弯弧、锁林厂房及下游曲流零错位）
chk = Image.fromarray((macro_rgb * 255.0).clip(0, 255).astype(np.uint8)).resize((731, 731), Image.Resampling.BILINEAR)
draw = ImageDraw.Draw(chk)


def l2px(x: float, y: float) -> tuple[int, int]:
    px = int((x + HALF_M) / (2 * HALF_M) * 730)
    py = int((HALF_M - y) / (2 * HALF_M) * 730)
    return px, py


pts_line = [l2px(float(rt_x[k]), float(rt_y[k])) for k in range(len(rt_x))]
draw.line(pts_line, fill=(0, 240, 255), width=3)
# 316 m 大坝线（-156 -> +160）
draw.line([l2px(-156.0, 0.0), l2px(160.0, 0.0)], fill=(255, 60, 60), width=4)
# 厂后大护坡弯弧（洋红）
draw.line([l2px(float(p[0]), float(p[1])) for p in SLOPE_WALL_LOCAL], fill=(255, 80, 220), width=3)
# 西南右坝肩盘山路（亮白）
draw.line([l2px(float(p[0]), float(p[1])) for p in SW_ROAD_LOCAL], fill=(255, 255, 255), width=2)
for lbl_txt, lx, ly, col in [
    ("DAM_316m", 0, 0, (255, 80, 80)),
    ("SUOLIN_PH", PH_X, PH_Y, (60, 160, 255)),
    ("OFF", OFF_X, OFF_Y, (240, 240, 240)),
    ("SURGE", SURGE_X, SURGE_Y, (255, 210, 60)),
]:
    px, py = l2px(lx, ly)
    draw.ellipse([px - 6, py - 6, px + 6, py + 6], outline=col, width=2)
    draw.text((px + 8, py - 8), lbl_txt, fill=col)

chk_path = REPO_ROOT / "runtime/runs/20261209_haidianxia/01_topology_check.png"
chk_path.parent.mkdir(parents=True, exist_ok=True)
chk.save(chk_path)
print("[自检图] 拓扑核验图已保存:", chk_path)

# 11. 保存 4m 地形与水系数据给 Blender 脚本使用
np.savez_compressed(
    DATA_DIR / "haidianxia_mesh_inputs.npz",
    tx=tx4,
    ty=ty4,
    z_eroded=z_eroded4,
    z_base=z_base4,
    slope=slope_e,
    curvature=curvature,
    prot=prot,
    res_mask=res_mask4,
    rt_x=rt_x,
    rt_y=rt_y,
    rt_z=rt_z_local,
    rt_s=s_uniform,
    ph_xy=np.array([PH_X, PH_Y, PH_DECK_Z], dtype=np.float64),
    swy_xy=np.array([SWY_X, SWY_Y, PH_DECK_Z + 0.5], dtype=np.float64),
    off_xy=np.array([OFF_X, OFF_Y, OFF_DECK_Z], dtype=np.float64),
    surge_xy=np.array([SURGE_X, SURGE_Y, float(sample_4m(z_eroded4, np.array([[SURGE_X]]), np.array([[SURGE_Y]]))[0, 0])], dtype=np.float64),
    tail_dir=np.array([PH_FWD_X, PH_FWD_Y, tail_dist_m], dtype=np.float64),
    slope_wall_pts=SLOPE_WALL_LOCAL,
    sw_road_pts=SW_ROAD_LOCAL,
    ex_utm=EX,
    ey_utm=EY,
)

anchor_spec = {
    "version": 2,
    "site_id": "haidianxia",
    "name": "海甸峡水电站",
    "crs": "EPSG:32648",
    "vertical_datum": "EGM2008",
    "origin_utm": {"easting": round(ORIGIN_E, 2), "northing": round(ORIGIN_N, 2), "datum_z_egm2008_m": DATUM_Z},
    "origin_wgs84": {"lon": round(ORIGIN_LON, 6), "lat": round(ORIGIN_LAT, 6)},
    "downstream_azimuth_deg": round(AZIMUTH_DN_DEG, 2),
    "dam_length_m": DESIGN_DAM_LEN,
    "dam_visible_crest_m": round(VISIBLE_DAM_LEN, 1),
    "max_dam_height_m": 46.0,
    "domain_half_extent_m": HALF_M,
    "grid_step_m": STEP_4,
    "foliage_count": N_TREES,
    "elevations_egm2008_m": {
        "wave_wall_top": WAVE_WALL_EGM,
        "dam_crest": CREST_Z_EGM,
        "normal_storage_level_engineering": NORMAL_POOL_DESIGN,
        "display_pool_level": POOL_Z_EGM,
        "downstream_tailwater": DATUM_Z,
        "suolin_tailwater": SUOLIN_TAIL_EGM,
    },
    "elevations_local_m": {
        "wave_wall_top": round(WAVE_LOCAL, 2),
        "dam_crest": round(CREST_LOCAL, 2),
        "display_pool_level": round(POOL_LOCAL, 2),
        "downstream_tailwater": 0.0,
        "suolin_tailwater": round(SUOLIN_TAIL_LOCAL, 2),
    },
    "suolin_powerhouse_local": {
        "powerhouse": [round(PH_X, 1), round(PH_Y, 1), round(PH_DECK_Z, 2)],
        "switchyard": [round(SWY_X, 1), round(SWY_Y, 1), round(PH_DECK_Z + 0.5, 2)],
        "office": [round(OFF_X, 1), round(OFF_Y, 1), round(OFF_DECK_Z, 2)],
        "surge_shaft": [round(SURGE_X, 1), round(SURGE_Y, 1)],
    },
    "sources": [
        "FABDEM v1-2 Bare-Earth DTM (University of Bristol, N35E103) + 4m procedural valley micro-geomorphology",
        "Copernicus GLO-30 DSM (EU/ESA/DLR/Airbus, N35_00_E103_00)",
        "Copernicus Sentinel-2 L2A 10m (S2A_48SUD_20260813_0_L2A, cloud 0.0025%; cross-checked with 2026-10-30 local reference pack)",
        "Poly Haven CC0 1.0 PBR texture sets (rock_face, rocky_terrain, aerial_grass_rock)",
        "Photogrammetric cross-calibration against public engineering specs (316 m crest, 46 m max height, 3-bay sluice + 2-bay overflow + RCC dam, 60 MW Suolin powerhouse)",
    ],
}
(REPORT_DIR / "haidianxia_v1_anchor_spec.json").write_text(json.dumps(anchor_spec, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print("[完成] 精校锚点规范与 4m 网格输入包全部生成完毕！")
