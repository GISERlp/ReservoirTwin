from __future__ import annotations

import math
from dataclasses import dataclass
from datetime import date

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundError, ValidationDomainError
from app.modules.cascade.schemas import (
    CascadeBranch,
    CascadeEdgeMeta,
    CascadeNodeDailyPoint,
    CascadeNodeMeta,
    CascadeNodeOverride,
    CascadeNodeResult,
    CascadePresetMeta,
    CascadeRiskLevel,
    CascadeSimulateOut,
    CascadeSimulateRequest,
    CascadeTopologyOut,
)
from app.modules.reservoirs.repository import ReservoirRepository
from app.modules.reservoirs.service import interpolate_hav_by_storage, interpolate_hav_linear
from app.modules.simulations.repository import SimulationRepository

SECONDS_PER_DAY_MM3 = 86400.0 / 1e6


def _softplus(x: float) -> float:
    if x > 30.0:
        return x
    if x < -30.0:
        return 0.0
    return math.log1p(math.exp(x))


@dataclass(frozen=True)
class _ReachSpec:
    from_site_id: str
    to_site_id: str
    branch: CascadeBranch
    lag_days: int
    alpha_route: float
    reach_label: str


@dataclass(frozen=True)
class _NodeSpec:
    site_id: str
    branch: CascadeBranch
    order: int
    parents: tuple[str, ...]
    is_key_regulator: bool


# 黄河上游干流 6 站 + 洮河支流 2 站（按严格上游→下游拓扑排序；石头峡属刘家峡下游湟水/大通河支流暂不并入）
CASCADE_NODES: tuple[_NodeSpec, ...] = (
    _NodeSpec("maerdang", "mainstem", 1, (), True),
    _NodeSpec("longyangxia", "mainstem", 2, ("maerdang",), True),
    _NodeSpec("laxiwa", "mainstem", 3, ("longyangxia",), False),
    _NodeSpec("lijiaxia", "mainstem", 4, ("laxiwa",), False),
    _NodeSpec("gongboxia", "mainstem", 5, ("lijiaxia",), False),
    _NodeSpec("jiudianxia", "taohe", 6, (), True),
    _NodeSpec("haidianxia", "taohe", 7, ("jiudianxia",), False),
    _NodeSpec("liujiaxia", "mainstem", 8, ("gongboxia", "haidianxia"), True),
)

CASCADE_EDGES: tuple[_ReachSpec, ...] = (
    _ReachSpec("maerdang", "longyangxia", "mainstem", 2, 0.35, "玛尔挡→龙羊峡干流段"),
    _ReachSpec("longyangxia", "laxiwa", "mainstem", 0, 0.15, "龙羊峡→拉西瓦峡谷段"),
    _ReachSpec("laxiwa", "lijiaxia", "mainstem", 0, 0.22, "拉西瓦→李家峡干流段"),
    _ReachSpec("lijiaxia", "gongboxia", "mainstem", 0, 0.25, "李家峡→公伯峡干流段"),
    _ReachSpec("gongboxia", "liujiaxia", "mainstem", 1, 0.35, "公伯峡→刘家峡干流段"),
    _ReachSpec("jiudianxia", "haidianxia", "taohe", 0, 0.18, "九甸峡→海甸峡洮河段"),
    _ReachSpec("haidianxia", "liujiaxia", "taohe", 1, 0.35, "海甸峡→刘家峡洮河汇口"),
)

EDGE_BY_PAIR: dict[tuple[str, str], _ReachSpec] = {
    (e.from_site_id, e.to_site_id): e for e in CASCADE_EDGES
}

CASCADE_PRESETS: tuple[CascadePresetMeta, ...] = (
    CascadePresetMeta(
        preset_id="baseline",
        label="常规梯级基线",
        description="全线 6+2 统一采用 Copernicus GloFAS v4.0 天然来水与各库标准规则串联运行",
        inflow_scale=1.0,
        taohe_inflow_scale=1.0,
        overrides=[],
    ),
    CascadePresetMeta(
        preset_id="mainstem_flood",
        label="干流洪水·龙刘联防",
        description="干流 1.35× 大洪水情景，龙羊峡汛前腾库 8 m 控泄 + 刘家峡腾库 6 m 拦洪协同保护下游",
        inflow_scale=1.35,
        taohe_inflow_scale=1.2,
        overrides=[
            CascadeNodeOverride(site_id="longyangxia", target_level_offset_m=-8.0, max_release_m3s=1350.0),
            CascadeNodeOverride(site_id="liujiaxia", target_level_offset_m=-6.0, max_release_m3s=1850.0),
        ],
    ),
    CascadePresetMeta(
        preset_id="confluence_stagger",
        label="干支遭遇·洮河错峰",
        description="干流 1.25× 叠加洮河 1.60× 暴雨洪水，九甸峡提前腾库错峰，龙刘协同控制汇口洪峰",
        inflow_scale=1.25,
        taohe_inflow_scale=1.60,
        overrides=[
            CascadeNodeOverride(site_id="jiudianxia", target_level_offset_m=-6.0, max_release_m3s=260.0),
            CascadeNodeOverride(site_id="longyangxia", target_level_offset_m=-7.0, max_release_m3s=1300.0),
            CascadeNodeOverride(site_id="liujiaxia", target_level_offset_m=-6.0, max_release_m3s=1800.0),
        ],
    ),
    CascadePresetMeta(
        preset_id="dry_supplement",
        label="枯水保蓄·梯级补水",
        description="流域 0.75× 偏枯情景，玛尔挡、龙羊峡、刘家峡联合抬高控蓄水位保兴利发电",
        inflow_scale=0.75,
        taohe_inflow_scale=0.75,
        overrides=[
            CascadeNodeOverride(site_id="maerdang", target_level_offset_m=2.0, max_release_m3s=None),
            CascadeNodeOverride(site_id="longyangxia", target_level_offset_m=2.0, max_release_m3s=None),
            CascadeNodeOverride(site_id="liujiaxia", target_level_offset_m=2.0, max_release_m3s=None),
        ],
    ),
)


def _route_series(values: list[float], lag_days: int, alpha: float) -> list[float]:
    """河道滞时与线性坦化演进（保持过程平滑与传播滞时，不引入负值）。"""
    n = len(values)
    if n == 0:
        return []
    lag = max(0, lag_days)
    a = min(0.9, max(0.0, alpha))
    shifted = [values[max(0, i - lag)] for i in range(n)]
    out: list[float] = []
    q_prev = shifted[0]
    for q in shifted:
        q_rt = (1.0 - a) * q + a * q_prev
        out.append(max(0.0, q_rt))
        q_prev = q_rt
    return out


class CascadeService:
    """黄河上游干支流 6+2 实景梯级水库联合调度求解服务（统一 GloFAS v4.0 口径 + 严格 H-A-V 水量守恒）。"""

    def __init__(self, db: AsyncSession) -> None:
        self._res_repo = ReservoirRepository(db)
        self._sim_repo = SimulationRepository(db)

    async def get_topology(self) -> CascadeTopologyOut:
        nodes: list[CascadeNodeMeta] = []
        total_storage = 0.0
        avail_start: date | None = None
        avail_end: date | None = None

        for spec in CASCADE_NODES:
            res = await self._res_repo.get_by_id(spec.site_id)
            if res is None:
                continue
            run = await self._sim_repo.get_run(f"{spec.site_id}_sop_glofas_2021_2026")
            if run is not None:
                avail_start = max(avail_start, run.start_date) if avail_start else run.start_date
                avail_end = min(avail_end, run.end_date) if avail_end else run.end_date
            if res.total_storage_mm3 is not None:
                total_storage += res.total_storage_mm3

            in_edge = EDGE_BY_PAIR.get((spec.parents[0], spec.site_id)) if spec.parents else None
            nodes.append(
                CascadeNodeMeta(
                    site_id=spec.site_id,
                    name=res.name,
                    branch=spec.branch,
                    order=spec.order,
                    parents=list(spec.parents),
                    lag_days=in_edge.lag_days if in_edge else 0,
                    alpha_route=in_edge.alpha_route if in_edge else 0.0,
                    dead_level_m=res.dead_level_m,
                    normal_level_m=res.normal_level_m,
                    total_storage_mm3=res.total_storage_mm3,
                    regulation_type=res.regulation_type,
                    longitude=res.longitude,
                    latitude=res.latitude,
                    is_key_regulator=spec.is_key_regulator,
                )
            )

        edges = [
            CascadeEdgeMeta(
                from_site_id=e.from_site_id,
                to_site_id=e.to_site_id,
                branch=e.branch,
                lag_days=e.lag_days,
                alpha_route=e.alpha_route,
                reach_label=e.reach_label,
            )
            for e in CASCADE_EDGES
        ]

        return CascadeTopologyOut(
            driver_code="glofas_v4",
            driver_source="Copernicus GloFAS v4.0 统一流域天然径流",
            available_start_date=avail_start,
            available_end_date=avail_end,
            total_storage_mm3=round(total_storage, 2),
            mainstem_count=sum(1 for n in nodes if n.branch == "mainstem"),
            tributary_count=sum(1 for n in nodes if n.branch == "taohe"),
            excluded_note=(
                "石头峡属大通河—湟水支流（位于刘家峡下游八盘峡汇口），"
                "暂不并入刘家峡以上 6+2 拓扑。"
            ),
            nodes=nodes,
            edges=edges,
            presets=list(CASCADE_PRESETS),
        )

    async def simulate_cascade(self, req: CascadeSimulateRequest) -> CascadeSimulateOut:
        if req.start_date and req.end_date and req.start_date > req.end_date:
            raise ValidationDomainError("INVALID_DATE_RANGE", "开始日期不能晚于结束日期")

        taohe_scale = req.taohe_inflow_scale if req.taohe_inflow_scale is not None else req.inflow_scale
        override_map = {ov.site_id: ov for ov in req.overrides}

        # 1. 加载全部 8 座梯级水库基础信息、H-A-V 曲线与统一 GloFAS v4 基准序列
        site_res = {}
        site_hav: dict[str, tuple[list[float], list[float], list[float]]] = {}
        site_runs = {}
        site_rows_by_date: dict[str, dict[date, object]] = {}
        common_dates: set[date] | None = None

        for spec in CASCADE_NODES:
            sid = spec.site_id
            res = await self._res_repo.get_by_id(sid)
            if res is None:
                raise NotFoundError("RESERVOIR_NOT_FOUND", f"梯级节点缺失水库台账：{sid}")
            hav_rows = await self._res_repo.get_hav_points(sid)
            if len(hav_rows) < 2:
                raise NotFoundError("HAV_CURVE_NOT_FOUND", f"梯级节点 {sid} 缺少 H-A-V 曲线")
            run_id = f"{sid}_sop_glofas_2021_2026"
            run = await self._sim_repo.get_run(run_id)
            if run is None:
                raise NotFoundError(
                    "CASCADE_DRIVER_RUN_MISSING",
                    f"梯级节点 {sid} 缺少统一口径驱动方案 {run_id}",
                )
            rows = await self._sim_repo.get_daily_series(run_id=run_id)
            if not rows:
                raise NotFoundError("SIMULATION_SERIES_EMPTY", f"方案 {run_id} 无日过程序列")

            site_res[sid] = res
            site_hav[sid] = (
                [p.elevation_m for p in hav_rows],
                [p.area_km2 for p in hav_rows],
                [p.storage_mm3 for p in hav_rows],
            )
            site_runs[sid] = run
            d_map = {r.obs_date: r for r in rows}
            site_rows_by_date[sid] = d_map
            d_set = set(d_map.keys())
            common_dates = d_set if common_dates is None else (common_dates & d_set)

        if not common_dates:
            raise ValidationDomainError("EMPTY_CASCADE_DATES", "8 座梯级水库无公共重叠模拟日期")

        sorted_all_dates = sorted(common_dates)
        if req.start_date is None and req.end_date is None:
            op_dates = [d for d in sorted_all_dates if d >= date(2024, 4, 1)]
            sim_dates = op_dates if len(op_dates) >= 30 else sorted_all_dates
        else:
            sim_dates = [
                d
                for d in sorted_all_dates
                if (req.start_date is None or d >= req.start_date)
                and (req.end_date is None or d <= req.end_date)
            ]
        if not sim_dates:
            raise ValidationDomainError("EMPTY_SCENARIO_WINDOW", "指定日期区间内无可用梯级驱动序列")

        n_days = len(sim_dates)

        # 2. 提取统一 GloFAS v4 天然流量，并按物理河道演进滞时剥离非负区间产流
        nat_series: dict[str, list[float]] = {}
        for spec in CASCADE_NODES:
            sid = spec.site_id
            d_map = site_rows_by_date[sid]
            nat_series[sid] = [
                max(0.0, float(getattr(d_map[d], "inflow_eff_m3s", 0.0) or 0.0))
                for d in sim_dates
            ]

        lateral_series: dict[str, list[float]] = {}
        for spec in CASCADE_NODES:
            sid = spec.site_id
            if not spec.parents:
                lateral_series[sid] = list(nat_series[sid])
            else:
                routed_nat_parents = [
                    _route_series(
                        nat_series[pid],
                        EDGE_BY_PAIR[(pid, sid)].lag_days,
                        EDGE_BY_PAIR[(pid, sid)].alpha_route,
                    )
                    for pid in spec.parents
                ]
                lat_vals: list[float] = []
                for idx in range(n_days):
                    parent_sum = sum(rp[idx] for rp in routed_nat_parents)
                    lat_vals.append(max(0.0, nat_series[sid][idx] - parent_sum))
                lateral_series[sid] = lat_vals

        # 3. 严格按拓扑顺序自上而下求解 8 座水库串联水量平衡与调控出流
        reg_outflow_series: dict[str, list[float]] = {}
        node_results: list[CascadeNodeResult] = []
        total_mb_err = 0.0

        for spec in CASCADE_NODES:
            sid = spec.site_id
            res = site_res[sid]
            elevs, areas, storages = site_hav[sid]
            run = site_runs[sid]
            d_map = site_rows_by_date[sid]
            ov = override_map.get(sid)
            branch_scale = taohe_scale if spec.branch == "taohe" else req.inflow_scale

            # 计算上游串联演进入流 + 区间放大来水
            if not spec.parents:
                up_routed = [0.0] * n_days
                lat_scaled = [q * branch_scale for q in lateral_series[sid]]
            else:
                parent_routed_list = [
                    _route_series(
                        reg_outflow_series[pid],
                        EDGE_BY_PAIR[(pid, sid)].lag_days,
                        EDGE_BY_PAIR[(pid, sid)].alpha_route,
                    )
                    for pid in spec.parents
                ]
                up_routed = [
                    sum(pr[idx] for pr in parent_routed_list) for idx in range(n_days)
                ]
                lat_scaled = [q * branch_scale for q in lateral_series[sid]]

            inflow_actual = [up_routed[i] + lat_scaled[i] for i in range(n_days)]
            nat_scaled = [
                nat_series[sid][i] * (taohe_scale if spec.branch == "taohe" else req.inflow_scale)
                for i in range(n_days)
            ]

            bounds = run.storage_bounds_json or {}
            s_lo = float(bounds.get("S_lower_mm3") or storages[0])
            s_hi = float(bounds.get("S_upper_mm3") or storages[-1])
            h_lo = float(bounds.get("H_lower_m") or elevs[0])
            h_hi = float(bounds.get("H_upper_m") or elevs[-1])
            s_lo = max(storages[0], min(s_lo, storages[-1]))
            s_hi = max(s_lo + 1.0, min(s_hi, storages[-1]))
            s_range = max(1.0, s_hi - s_lo)

            first_row = d_map[sim_dates[0]]
            first_storage = getattr(first_row, "storage_mm3", None)
            if first_storage is not None:
                s_cur = max(s_lo, min(s_hi, float(first_storage)))
            else:
                s_cur = s_lo + 0.65 * s_range

            # 预泄腾库偏移（target_level_offset_m < 0）按汛前降至汛限起调，严守水量平衡
            if ov is not None and ov.target_level_offset_m < -1e-6:
                _, h_init_base, _, _ = interpolate_hav_by_storage(elevs, areas, storages, s_cur)
                h_init_drawn = max(h_lo, min(h_hi, h_init_base + ov.target_level_offset_m))
                _, _, _, s_cur = interpolate_hav_linear(elevs, areas, storages, h_init_drawn)
                s_cur = max(s_lo, min(s_hi, s_cur))

            s_start = s_cur
            q_prev = inflow_actual[0]
            tot_in_mm3 = 0.0
            tot_out_mm3 = 0.0
            peak_nat = 0.0
            peak_in = 0.0
            peak_out = 0.0
            max_lvl = -1e9
            min_lvl = 1e9
            max_fill = 0.0
            cap_days = 0
            overtop_days = 0

            out_q_list: list[float] = []
            daily_pts: list[CascadeNodeDailyPoint] = []

            for i, obs_d in enumerate(sim_dates):
                r = d_map[obs_d]
                ex = getattr(r, "extra_json", None) or {}
                i_eff = inflow_actual[i]

                _, h_cur, a_cur, _ = interpolate_hav_by_storage(elevs, areas, storages, s_cur)
                fill_pct = max(0.0, min(100.0, (s_cur - s_lo) / s_range * 100.0))

                q_min = float(ex.get("Qmin_m3s") if ex.get("Qmin_m3s") is not None else 0.0)
                rpass = float(ex.get("rpass") if ex.get("rpass") is not None else 0.78)
                s_target_default = s_lo + 0.75 * s_range
                s_target_base = float(
                    ex.get("Starget_Mm3") if ex.get("Starget_Mm3") is not None else s_target_default
                )
                c_gate = float(ex.get("Cgate_m3s") if ex.get("Cgate_m3s") is not None else 300.0)
                h_spill_base = float(ex.get("Hspill_m") if ex.get("Hspill_m") is not None else (h_hi - 2.0))
                c_spill = float(ex.get("Cspill_m3s") if ex.get("Cspill_m3s") is not None else 450.0)
                tau_m = max(0.2, float(ex.get("tau_m") if ex.get("tau_m") is not None else 1.5))
                eta = min(0.92, max(0.0, float(ex.get("eta") if ex.get("eta") is not None else 0.25)))

                if ov is not None and abs(ov.target_level_offset_m) > 1e-6:
                    _, h_t_base, _, _ = interpolate_hav_by_storage(elevs, areas, storages, s_target_base)
                    h_t_new = max(h_lo, min(h_hi, h_t_base + ov.target_level_offset_m))
                    _, _, _, s_target = interpolate_hav_linear(elevs, areas, storages, h_t_new)
                    h_spill = max(h_lo, min(h_hi, h_spill_base + ov.target_level_offset_m))
                else:
                    s_target = s_target_base
                    h_spill = h_spill_base

                xg = (s_cur - s_target) / s_range
                q_gate = c_gate * (_softplus(12.0 * xg) / 12.0)
                xsp = (h_cur - h_spill) / tau_m
                q_spill = c_spill * (_softplus(8.0 * xsp) / 8.0)

                q_cmd = q_min + rpass * i_eff + q_gate + q_spill
                q_raw = eta * q_prev + (1.0 - eta) * q_cmd

                q_desired = q_raw
                if ov is not None and ov.max_release_m3s is not None and q_desired > ov.max_release_m3s:
                    q_desired = ov.max_release_m3s
                    cap_days += 1

                q_overtop = max(0.0, i_eff - (s_hi - s_cur) / SECONDS_PER_DAY_MM3)
                q_avail = max(0.0, i_eff + (s_cur - s_lo) / SECONDS_PER_DAY_MM3)
                q_out = min(q_avail, q_desired)
                if q_out < q_overtop - 1e-6:
                    q_out = q_overtop
                    overtop_days += 1

                tot_in_mm3 += i_eff * SECONDS_PER_DAY_MM3
                tot_out_mm3 += q_out * SECONDS_PER_DAY_MM3
                peak_nat = max(peak_nat, nat_scaled[i])
                peak_in = max(peak_in, i_eff)
                peak_out = max(peak_out, q_out)
                max_lvl = max(max_lvl, h_cur)
                min_lvl = min(min_lvl, h_cur)
                max_fill = max(max_fill, fill_pct)
                out_q_list.append(q_out)

                daily_pts.append(
                    CascadeNodeDailyPoint(
                        obs_date=obs_d,
                        natural_inflow_m3s=round(nat_scaled[i], 2),
                        upstream_routed_m3s=round(up_routed[i], 2),
                        lateral_inflow_m3s=round(lat_scaled[i], 2),
                        inflow_m3s=round(i_eff, 2),
                        outflow_m3s=round(q_out, 2),
                        storage_mm3=round(s_cur, 2),
                        area_km2=round(a_cur, 3),
                        level_m=round(h_cur, 2),
                        fill_ratio_pct=round(fill_pct, 1),
                    )
                )

                s_cur = max(s_lo, min(s_hi, s_cur + (i_eff - q_out) * SECONDS_PER_DAY_MM3))
                q_prev = q_out

            reg_outflow_series[sid] = out_q_list
            mb_err = (tot_in_mm3 - tot_out_mm3) - (s_cur - s_start)
            total_mb_err += abs(mb_err)
            shave_vs_nat = (1.0 - peak_out / peak_nat) * 100.0 if peak_nat > 1e-6 else 0.0
            shave_local = (1.0 - peak_out / peak_in) * 100.0 if peak_in > 1e-6 else 0.0

            risk: CascadeRiskLevel = "normal"
            if overtop_days >= 15 or max_fill >= 99.5:
                risk = "warning"
            elif overtop_days > 0 or max_fill >= 92.0:
                risk = "watch"

            node_results.append(
                CascadeNodeResult(
                    site_id=sid,
                    name=res.name,
                    branch=spec.branch,
                    order=spec.order,
                    regulation_type=res.regulation_type,
                    dead_level_m=res.dead_level_m,
                    normal_level_m=res.normal_level_m,
                    total_storage_mm3=res.total_storage_mm3,
                    peak_natural_m3s=round(peak_nat, 2),
                    peak_inflow_m3s=round(peak_in, 2),
                    peak_outflow_m3s=round(peak_out, 2),
                    peak_shaving_vs_natural_pct=round(shave_vs_nat, 2),
                    peak_shaving_local_pct=round(shave_local, 2),
                    max_level_m=round(max_lvl, 2),
                    min_level_m=round(min_lvl, 2),
                    end_level_m=round(daily_pts[-1].level_m, 2),
                    max_fill_ratio_pct=round(max_fill, 1),
                    mass_balance_error_mm3=round(mb_err, 4),
                    cap_active_days=cap_days,
                    overtop_guard_days=overtop_days,
                    risk_level=risk,
                    applied_override=ov,
                    points=daily_pts,
                )
            )

        outlet = next(n for n in node_results if n.site_id == "liujiaxia")
        preset_match = next((p for p in CASCADE_PRESETS if p.preset_id == req.preset_id), None)
        if preset_match is not None:
            label = preset_match.label
        elif not req.overrides and abs(req.inflow_scale - 1.0) < 1e-3 and abs(taohe_scale - 1.0) < 1e-3:
            label = "常规梯级基线"
        else:
            label = f"自定义梯级联调（干流{req.inflow_scale:.2f}× / 洮河{taohe_scale:.2f}×）"

        edges = [
            CascadeEdgeMeta(
                from_site_id=e.from_site_id,
                to_site_id=e.to_site_id,
                branch=e.branch,
                lag_days=e.lag_days,
                alpha_route=e.alpha_route,
                reach_label=e.reach_label,
            )
            for e in CASCADE_EDGES
        ]

        return CascadeSimulateOut(
            driver_code=req.driver_code,
            driver_source="Copernicus GloFAS v4.0 统一流域天然径流",
            scenario_label=label,
            start_date=sim_dates[0],
            end_date=sim_dates[-1],
            total_days=n_days,
            inflow_scale=req.inflow_scale,
            taohe_inflow_scale=taohe_scale,
            outlet_site_id="liujiaxia",
            system_peak_natural_m3s=outlet.peak_natural_m3s,
            system_peak_inflow_m3s=outlet.peak_inflow_m3s,
            system_peak_outflow_m3s=outlet.peak_outflow_m3s,
            system_peak_shaving_pct=outlet.peak_shaving_vs_natural_pct,
            total_mass_balance_error_mm3=round(total_mb_err, 4),
            edges=edges,
            nodes=node_results,
        )
