import math
from datetime import date

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundError, ValidationDomainError
from app.modules.reservoirs.repository import ReservoirRepository
from app.modules.reservoirs.service import interpolate_hav_by_storage, interpolate_hav_linear
from app.modules.simulations.repository import SimulationRepository
from app.modules.simulations.schemas import (
    ScenarioRegulationOut,
    ScenarioRegulationRequest,
    ScenarioSummaryMetrics,
    SimulationDailyPointOut,
    SimulationRunOut,
    SimulationStageSummary,
    SimulationTimeseriesOut,
)
from app.shared.schemas import format_stage_label

SECONDS_PER_DAY_MM3 = 86400.0 / 1e6


def _softplus(x: float) -> float:
    if x > 30.0:
        return x
    if x < -30.0:
        return math.exp(x)
    return math.log1p(math.exp(x))


def _build_scenario_label(model_code: str, req: ScenarioRegulationRequest) -> str:
    tags: list[str] = []
    if abs(req.inflow_scale - 1.0) >= 0.01:
        tags.append(f"来水{req.inflow_scale:.2f}×")
    if abs(req.target_level_offset_m) >= 0.1:
        sign = "+" if req.target_level_offset_m > 0 else ""
        tags.append(f"控蓄{sign}{req.target_level_offset_m:.1f}m")
    if req.max_release_m3s is not None:
        tags.append(f"控泄≤{req.max_release_m3s:.0f}m³/s")
    if req.min_release_m3s is not None:
        tags.append(f"生态≥{req.min_release_m3s:.0f}m³/s")
    if req.initial_level_m is not None:
        tags.append(f"起调{req.initial_level_m:.1f}m")
    if not tags:
        return f"{model_code} 基准物理工况"
    return " · ".join(tags)


class SimulationService:
    """水文/水库调度模型结果查询、阶段统计与在线情景推演服务。"""

    def __init__(self, db: AsyncSession) -> None:
        self._repo = SimulationRepository(db)
        self._res_repo = ReservoirRepository(db)

    async def list_runs_for_site(self, site_id: str) -> list[SimulationRunOut]:
        runs = await self._repo.list_runs_by_site(site_id)
        return [SimulationRunOut.model_validate(r) for r in runs]

    async def get_run(self, run_id: str) -> SimulationRunOut:
        run = await self._repo.get_run(run_id)
        if run is None:
            raise NotFoundError("SIMULATION_RUN_NOT_FOUND", f"未找到模拟方案：{run_id}")
        return SimulationRunOut.model_validate(run)

    async def get_timeseries(
        self,
        run_id: str,
        start_date: date | None = None,
        end_date: date | None = None,
        stage_name: str | None = None,
        stride: int = 1,
    ) -> SimulationTimeseriesOut:
        if start_date and end_date and start_date > end_date:
            raise ValidationDomainError("INVALID_DATE_RANGE", "开始日期不能晚于结束日期")

        run = await self._repo.get_run(run_id)
        if run is None:
            raise NotFoundError("SIMULATION_RUN_NOT_FOUND", f"未找到模拟方案：{run_id}")

        rows = await self._repo.get_daily_series(
            run_id=run_id,
            start_date=start_date,
            end_date=end_date,
            stage_name=stage_name,
        )

        # 基于全量过滤结果汇总运行阶段区间
        stage_bounds: dict[str, list[date]] = {}
        stage_counts: dict[str, int] = {}
        for row in rows:
            if not row.stage_name:
                continue
            if row.stage_name not in stage_bounds:
                stage_bounds[row.stage_name] = [row.obs_date, row.obs_date]
                stage_counts[row.stage_name] = 1
            else:
                stage_bounds[row.stage_name][1] = row.obs_date
                stage_counts[row.stage_name] += 1

        stages = [
            SimulationStageSummary(
                stage_name=name,
                stage_label=format_stage_label(name) or name,
                start_date=bounds[0],
                end_date=bounds[1],
                days=stage_counts[name],
            )
            for name, bounds in stage_bounds.items()
        ]

        step = max(1, stride)
        sampled = rows[::step]
        if step > 1 and rows and sampled[-1].obs_date != rows[-1].obs_date:
            sampled.append(rows[-1])

        points = [
            SimulationDailyPointOut(
                obs_date=r.obs_date,
                stage_name=r.stage_name,
                stage_label=format_stage_label(r.stage_name),
                inflow_pre_m3s=r.inflow_pre_m3s,
                inflow_eff_m3s=r.inflow_eff_m3s,
                outflow_total_m3s=r.outflow_total_m3s,
                outflow_gate_m3s=r.outflow_gate_m3s,
                outflow_spill_m3s=r.outflow_spill_m3s,
                downstream_obs_m3s=r.downstream_obs_m3s,
                downstream_sim_m3s=r.downstream_sim_m3s,
                storage_mm3=r.storage_mm3,
                area_km2=r.area_km2,
                level_sim_m=r.level_sim_m,
                level_obs_m=r.level_obs_m,
            )
            for r in sampled
        ]

        return SimulationTimeseriesOut(
            run=SimulationRunOut.model_validate(run),
            count=len(points),
            stages=stages,
            points=points,
        )

    async def run_regulation_scenario(
        self,
        site_id: str,
        req: ScenarioRegulationRequest,
    ) -> ScenarioRegulationOut:
        """
        基于站点 26F 率定物理参数与单调 H-A-V 曲线，实时求解日尺度水量平衡与防洪/兴利调度情景：
        - 严格遵循 S(t+1) = clip(S(t) + (I'(t) - Q_out'(t)) * 0.0864, S_lo, S_hi) 质量守恒；
        - 按 26F 可微物理公式计算闸孔调节泄流、溢洪道泄流、操作惯性 η 与下游军功演进 α；
        - 基准参数下（scale=1.0, offset=0, 无控泄上限）高精度复现 26F 原序列。
        """
        if req.start_date and req.end_date and req.start_date > req.end_date:
            raise ValidationDomainError("INVALID_DATE_RANGE", "开始日期不能晚于结束日期")

        if req.base_run_id:
            run = await self._repo.get_run(req.base_run_id)
            if run is None or run.site_id != site_id:
                raise NotFoundError("SIMULATION_RUN_NOT_FOUND", f"未找到站点 {site_id} 的模拟方案：{req.base_run_id}")
        else:
            run = await self._repo.get_default_run_for_site(site_id)
            if run is None:
                raise NotFoundError("SIMULATION_RUN_NOT_FOUND", f"站点 {site_id} 尚未接入水库调度基准方案")

        hav_rows = await self._res_repo.get_hav_points(site_id)
        if len(hav_rows) < 2:
            raise NotFoundError("HAV_CURVE_NOT_FOUND", f"站点 {site_id} 缺少完整 H-A-V 曲线，无法开展水量平衡推演")

        elevs = [p.elevation_m for p in hav_rows]
        areas = [p.area_km2 for p in hav_rows]
        storages = [p.storage_mm3 for p in hav_rows]

        all_rows = await self._repo.get_daily_series(run_id=run.run_id)
        if not all_rows:
            raise NotFoundError("SIMULATION_SERIES_EMPTY", f"方案 {run.run_id} 无日过程数据")

        # 默认聚焦投产运行期（2024-04-01 起）以与前端推演时间轴一致；若无该区间则取全序列
        if req.start_date is None and req.end_date is None:
            op_rows = [r for r in all_rows if r.obs_date >= date(2024, 4, 1)]
            rows = op_rows if len(op_rows) >= 30 else all_rows
        else:
            rows = [
                r
                for r in all_rows
                if (req.start_date is None or r.obs_date >= req.start_date)
                and (req.end_date is None or r.obs_date <= req.end_date)
            ]
        if not rows:
            raise ValidationDomainError("EMPTY_SCENARIO_WINDOW", "指定日期区间内无可用入库驱动序列")

        # 解析库容与水位物理上下界
        bounds = run.storage_bounds_json or {}
        s_lo = float(bounds.get("S_lower_mm3") or storages[0])
        s_hi = float(bounds.get("S_upper_mm3") or storages[-1])
        h_lo = float(bounds.get("H_lower_m") or elevs[0])
        h_hi = float(bounds.get("H_upper_m") or elevs[-1])
        s_lo = max(storages[0], min(s_lo, storages[-1]))
        s_hi = max(s_lo + 1.0, min(s_hi, storages[-1]))
        s_range = max(1.0, s_hi - s_lo)

        # 确定初始起调库容与前一时刻出流（用于操作惯性 η 与下游演进 α）
        first_row = rows[0]
        if req.initial_level_m is not None:
            _, _, _, s_cur = interpolate_hav_linear(elevs, areas, storages, req.initial_level_m)
            s_cur = max(s_lo, min(s_hi, s_cur))
        elif first_row.storage_mm3 is not None:
            s_cur = max(s_lo, min(s_hi, float(first_row.storage_mm3)))
        elif first_row.level_sim_m is not None:
            _, _, _, s_cur = interpolate_hav_linear(elevs, areas, storages, float(first_row.level_sim_m))
            s_cur = max(s_lo, min(s_hi, s_cur))
        else:
            s_cur = 0.5 * (s_lo + s_hi)

        # 取起点前一日基准出流以保证首日连续性
        first_idx_in_all = next((idx for idx, r in enumerate(all_rows) if r.obs_date == first_row.obs_date), 0)
        prev_base = all_rows[first_idx_in_all - 1] if first_idx_in_all > 0 else first_row
        q_prev = float(prev_base.outflow_total_m3s or first_row.inflow_eff_m3s or 200.0)
        q_rt_prev = float(
            (prev_base.extra_json or {}).get("Q_routed_m3s")
            or prev_base.outflow_total_m3s
            or q_prev
        )

        s_start = s_cur
        total_inflow_mm3 = 0.0
        total_outflow_mm3 = 0.0
        peak_inflow = 0.0
        peak_outflow = 0.0
        peak_downstream = 0.0
        max_level = -1e9
        min_level = 1e9
        max_storage = -1e9
        min_storage = 1e9
        spill_days = 0
        cap_active_days = 0
        overtop_guard_days = 0

        baseline_peak_out = max(
            (float(r.outflow_total_m3s) for r in rows if r.outflow_total_m3s is not None),
            default=None,
        )
        baseline_max_lvl = max(
            (float(r.level_sim_m) for r in rows if r.level_sim_m is not None),
            default=None,
        )

        out_points: list[SimulationDailyPointOut] = []

        for r in rows:
            ex = r.extra_json or {}
            i_base = float(r.inflow_eff_m3s if r.inflow_eff_m3s is not None else (r.inflow_pre_m3s or 0.0))
            i_eff = max(0.0, i_base * req.inflow_scale)

            # 按日初库容 S(t) 反查实时水位 H(t) 与水面面积 A(t)
            _, h_cur, a_cur, _ = interpolate_hav_by_storage(elevs, areas, storages, s_cur)

            # 读取 26F 逐日率定物理参数（对不含 extra_json 的方案平稳回退至物理默认）
            q_min = float(ex.get("Qmin_m3s") if ex.get("Qmin_m3s") is not None else 65.0)
            if req.min_release_m3s is not None:
                q_min = max(q_min, req.min_release_m3s)
            rpass = float(ex.get("rpass") if ex.get("rpass") is not None else 0.76)
            s_target_base = float(ex.get("Starget_Mm3") if ex.get("Starget_Mm3") is not None else 0.85 * s_hi)
            c_gate = float(ex.get("Cgate_m3s") if ex.get("Cgate_m3s") is not None else 520.0)
            h_spill_base = float(ex.get("Hspill_m") if ex.get("Hspill_m") is not None else (h_hi - 5.0))
            c_spill = float(ex.get("Cspill_m3s") if ex.get("Cspill_m3s") is not None else 560.0)
            tau_m = max(0.2, float(ex.get("tau_m") if ex.get("tau_m") is not None else 1.5))
            eta = min(0.92, max(0.0, float(ex.get("eta") if ex.get("eta") is not None else 0.28)))
            alpha = min(0.95, max(0.0, float(ex.get("alpha_route") if ex.get("alpha_route") is not None else 0.47)))
            q_down_lat = max(0.0, float(ex.get("Q_downstream_m3s") if ex.get("Q_downstream_m3s") is not None else 0.0)) * req.inflow_scale

            # 目标控蓄水位偏移同步平移 Starget 与 Hspill（预泄腾库 / 蓄水保发电）
            if abs(req.target_level_offset_m) > 1e-6:
                _, h_target_base, _, _ = interpolate_hav_by_storage(elevs, areas, storages, s_target_base)
                h_target_new = max(h_lo, min(h_hi, h_target_base + req.target_level_offset_m))
                _, _, _, s_target = interpolate_hav_linear(elevs, areas, storages, h_target_new)
                h_spill = max(h_lo, min(h_hi, h_spill_base + req.target_level_offset_m))
            else:
                s_target = s_target_base
                h_spill = h_spill_base

            # 26F 可微物理出流公式
            xg = (s_cur - s_target) / s_range
            q_gate = c_gate * (_softplus(12.0 * xg) / 12.0)

            xsp = (h_cur - h_spill) / tau_m
            q_spill = c_spill * (_softplus(8.0 * xsp) / 8.0)

            q_cmd = q_min + rpass * i_eff + q_gate + q_spill
            q_raw = eta * q_prev + (1.0 - eta) * q_cmd

            # 应用下游控泄上限（未触及防漫顶红线前有效）
            q_desired = q_raw
            if req.max_release_m3s is not None and q_desired > req.max_release_m3s:
                q_desired = req.max_release_m3s
                cap_active_days += 1

            # 强制库容物理安全与水量平衡守恒边界
            q_overtop = max(0.0, i_eff - (s_hi - s_cur) / SECONDS_PER_DAY_MM3)
            q_avail = max(0.0, i_eff + (s_cur - s_lo) / SECONDS_PER_DAY_MM3)

            q_out = min(q_avail, q_desired)
            if q_out < q_overtop - 1e-6:
                # 即将漫顶时触发防漫顶安全泄洪，超额部分计入溢洪泄流
                extra_spill = q_overtop - q_out
                q_spill += extra_spill
                q_out = q_overtop
                overtop_guard_days += 1

            # 河道马斯京根/滞后演进至下游军功断面
            q_routed = (1.0 - alpha) * q_out + alpha * q_rt_prev
            q_jungong_sim = q_routed + q_down_lat

            # 统计与输出当前日状态（保持与 26F 日初库容口径完全一致）
            total_inflow_mm3 += i_eff * SECONDS_PER_DAY_MM3
            total_outflow_mm3 += q_out * SECONDS_PER_DAY_MM3
            peak_inflow = max(peak_inflow, i_eff)
            peak_outflow = max(peak_outflow, q_out)
            peak_downstream = max(peak_downstream, q_jungong_sim)
            max_level = max(max_level, h_cur)
            min_level = min(min_level, h_cur)
            max_storage = max(max_storage, s_cur)
            min_storage = min(min_storage, s_cur)
            if q_spill >= 10.0:
                spill_days += 1

            out_points.append(
                SimulationDailyPointOut(
                    obs_date=r.obs_date,
                    stage_name=r.stage_name,
                    stage_label=format_stage_label(r.stage_name),
                    inflow_pre_m3s=round(float(r.inflow_pre_m3s) * req.inflow_scale, 2)
                    if r.inflow_pre_m3s is not None
                    else None,
                    inflow_eff_m3s=round(i_eff, 2),
                    outflow_total_m3s=round(q_out, 2),
                    outflow_gate_m3s=round(q_gate, 2),
                    outflow_spill_m3s=round(q_spill, 2),
                    downstream_obs_m3s=r.downstream_obs_m3s,
                    downstream_sim_m3s=round(q_jungong_sim, 2),
                    storage_mm3=round(s_cur, 3),
                    area_km2=round(a_cur, 4),
                    level_sim_m=round(h_cur, 3),
                    level_obs_m=r.level_obs_m,
                )
            )

            # 推进至下一日库容
            s_cur = max(s_lo, min(s_hi, s_cur + (i_eff - q_out) * SECONDS_PER_DAY_MM3))
            q_prev = q_out
            q_rt_prev = q_routed

        s_end = s_cur
        storage_delta = s_end - s_start
        mb_err = (total_inflow_mm3 - total_outflow_mm3) - storage_delta
        peak_shaving_pct = (
            (1.0 - peak_outflow / peak_inflow) * 100.0 if peak_inflow > 1e-6 else 0.0
        )

        summary = ScenarioSummaryMetrics(
            peak_inflow_m3s=round(peak_inflow, 2),
            peak_outflow_m3s=round(peak_outflow, 2),
            peak_shaving_pct=round(peak_shaving_pct, 2),
            peak_downstream_m3s=round(peak_downstream, 2),
            max_level_m=round(max_level, 2),
            min_level_m=round(min_level, 2),
            end_level_m=round(out_points[-1].level_sim_m or min_level, 2),
            max_storage_mm3=round(max_storage, 2),
            min_storage_mm3=round(min_storage, 2),
            total_inflow_mm3=round(total_inflow_mm3, 2),
            total_outflow_mm3=round(total_outflow_mm3, 2),
            storage_delta_mm3=round(storage_delta, 2),
            mass_balance_error_mm3=round(mb_err, 4),
            spill_days=spill_days,
            cap_active_days=cap_active_days,
            overtop_guard_days=overtop_guard_days,
            baseline_peak_outflow_m3s=round(baseline_peak_out, 2) if baseline_peak_out is not None else None,
            baseline_max_level_m=round(baseline_max_lvl, 2) if baseline_max_lvl is not None else None,
        )

        return ScenarioRegulationOut(
            site_id=site_id,
            base_run_id=run.run_id,
            model_code=run.model_code,
            scenario_label=_build_scenario_label(run.model_code, req),
            params=req,
            summary=summary,
            count=len(out_points),
            points=out_points,
        )
