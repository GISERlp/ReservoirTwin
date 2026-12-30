from datetime import UTC, date, datetime

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.main import create_app
from app.modules.monitoring.models import MonitoringObservation
from app.modules.reservoirs.models import Reservoir, ReservoirHavCurve
from app.modules.simulations.models import SimulationDailySeries, SimulationRun
from app.modules.watershed.models import WatershedDailyProcess, WatershedSubbasin


async def seed_maerdang_fixture(db: AsyncSession) -> None:
    db.add_all(
        [
            Reservoir(
                site_id="maerdang",
                name="玛尔挡水电站",
                river="黄河干流",
                region="青海",
                kind="水电站",
                dam_type="混凝土面板堆石坝",
                regulation_type="季调节",
                longitude=100.69961,
                latitude=34.67117,
                has_real_3d_model=True,
                has_basin_extension=True,
                gate_count=3,
                dead_level_m=3240.0,
                normal_level_m=3275.0,
                dead_storage_mm3=693.6854,
                total_storage_mm3=1217.1183,
            ),
            Reservoir(
                site_id="longyangxia",
                name="龙羊峡水库",
                river="黄河干流",
                region="青海",
                kind="水库",
                dam_type="混凝土重力拱坝",
                regulation_type="多年调节",
                longitude=100.91694,
                latitude=36.1213,
                has_real_3d_model=True,
                has_basin_extension=True,
                gate_count=5,
                dead_level_m=2530.0,
                normal_level_m=2592.0,
            ),
        ]
    )
    await db.flush()

    db.add_all(
        [
            ReservoirHavCurve(
                site_id="maerdang",
                source_tag="test_hav",
                elevation_m=3240.0,
                area_km2=11.0,
                storage_mm3=693.6854,
                is_monotonic=True,
            ),
            ReservoirHavCurve(
                site_id="maerdang",
                source_tag="test_hav",
                elevation_m=3275.0,
                area_km2=18.271,
                storage_mm3=1217.1183,
                is_monotonic=True,
            ),
        ]
    )

    db.add(
        SimulationRun(
            run_id="maerdang_26f_test",
            site_id="maerdang",
            model_code="26F",
            display_name="26F 通用可微水库调度模型",
            start_date=date(2025, 5, 1),
            end_date=date(2025, 5, 3),
            total_days=3,
            obs_level_days=2,
            is_default=True,
            metrics_json={"overall": {"Q_NSE": 0.972, "H_RMSE_m": 1.092}},
            storage_bounds_json={"H_lower_m": 3237.49, "H_upper_m": 3275.0},
        )
    )
    await db.flush()

    db.add_all(
        [
            SimulationDailySeries(
                run_id="maerdang_26f_test",
                obs_date=date(2025, 5, 1),
                stage_name="full_operation",
                inflow_pre_m3s=400.0,
                inflow_eff_m3s=412.5,
                outflow_total_m3s=390.0,
                outflow_gate_m3s=12.0,
                outflow_spill_m3s=0.0,
                downstream_obs_m3s=395.0,
                downstream_sim_m3s=392.1,
                storage_mm3=720.0,
                area_km2=11.4,
                level_sim_m=3241.5,
                level_obs_m=3240.05,
            ),
            SimulationDailySeries(
                run_id="maerdang_26f_test",
                obs_date=date(2025, 5, 2),
                stage_name="full_operation",
                inflow_pre_m3s=410.0,
                inflow_eff_m3s=425.0,
                outflow_total_m3s=400.0,
                outflow_gate_m3s=25.0,
                outflow_spill_m3s=0.0,
                downstream_obs_m3s=402.0,
                downstream_sim_m3s=401.2,
                storage_mm3=725.0,
                area_km2=11.5,
                level_sim_m=3242.0,
                level_obs_m=None,  # 缺测必须保持 None，绝不补零
            ),
            SimulationDailySeries(
                run_id="maerdang_26f_test",
                obs_date=date(2025, 5, 3),
                stage_name="full_operation",
                inflow_pre_m3s=430.0,
                inflow_eff_m3s=440.0,
                outflow_total_m3s=420.0,
                outflow_gate_m3s=35.0,
                outflow_spill_m3s=5.0,
                downstream_obs_m3s=418.0,
                downstream_sim_m3s=421.0,
                storage_mm3=730.0,
                area_km2=11.6,
                level_sim_m=3242.4,
                level_obs_m=3241.9,
            ),
        ]
    )

    db.add(
        MonitoringObservation(
            site_id="maerdang",
            channel_code="level_obs",
            channel_name="坝前库水位站",
            metric_unit="m",
            observed_at=datetime(2025, 5, 3, 8, 0, tzinfo=UTC),
            value=3241.9,
            quality="valid",
            source="observed",
        )
    )
    await db.commit()


@pytest.mark.asyncio
async def test_health_endpoint(client: AsyncClient) -> None:
    for path in ("/health", "/api/v1/health"):
        resp = await client.get(path)
        assert resp.status_code == 200
        body = resp.json()
        assert body["status"] == "ok"
        assert body["database"] == "ok"


def test_production_mode_hides_docs_and_supports_root_path() -> None:
    prod_app = create_app(Settings(app_env="production", app_root_path="/reservoir-twin"))
    assert prod_app.docs_url is None
    assert prod_app.openapi_url is None
    assert prod_app.root_path == "/reservoir-twin"

    dev_app = create_app(Settings(app_env="development"))
    assert dev_app.docs_url == "/docs"
    assert dev_app.openapi_url == "/openapi.json"


@pytest.mark.asyncio
async def test_reservoir_summary_and_hav_interpolation(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    await seed_maerdang_fixture(db_session)

    list_resp = await client.get("/api/v1/reservoirs")
    assert list_resp.status_code == 200
    items = list_resp.json()
    assert len(items) == 2
    by_id = {x["site_id"]: x for x in items}
    assert by_id["maerdang"]["has_simulation_data"] is True
    assert by_id["maerdang"]["has_hav_curve"] is True
    assert by_id["longyangxia"]["has_simulation_data"] is False

    # 验证按工程类型（水电站 vs 水库）精确区分筛选
    plant_resp = await client.get("/api/v1/reservoirs", params={"kind": "水电站"})
    assert plant_resp.status_code == 200
    assert [x["site_id"] for x in plant_resp.json()] == ["maerdang"]

    res_resp = await client.get("/api/v1/reservoirs", params={"kind": "水库"})
    assert res_resp.status_code == 200
    assert [x["site_id"] for x in res_resp.json()] == ["longyangxia"]

    dam_resp = await client.get("/api/v1/reservoirs", params={"dam_type": "混凝土面板堆石坝"})
    assert dam_resp.status_code == 200
    assert [x["site_id"] for x in dam_resp.json()] == ["maerdang"]

    reg_resp = await client.get("/api/v1/reservoirs", params={"regulation_type": "多年调节"})
    assert reg_resp.status_code == 200
    assert [x["site_id"] for x in reg_resp.json()] == ["longyangxia"]

    sum_resp = await client.get("/api/v1/reservoirs/maerdang/summary")
    assert sum_resp.status_code == 200
    summary = sum_resp.json()
    assert summary["has_simulation_data"] is True
    assert summary["latest_observed_level_m"] == pytest.approx(3241.9)
    assert summary["latest_simulated_level_m"] == pytest.approx(3242.4)
    assert summary["latest_stage_label"] == "全面投产运行期"

    interp_resp = await client.get(
        "/api/v1/reservoirs/maerdang/hav/interpolate",
        params={"elevation_m": 3257.5},
    )
    assert interp_resp.status_code == 200
    interp = interp_resp.json()
    assert interp["is_clamped"] is False
    assert interp["fill_ratio_pct"] == pytest.approx(50.0, abs=0.05)


@pytest.mark.asyncio
async def test_simulation_timeseries_preserves_missing_obs_null(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    await seed_maerdang_fixture(db_session)

    resp = await client.get("/api/v1/simulations/runs/maerdang_26f_test/timeseries")
    assert resp.status_code == 200
    data = resp.json()
    assert data["count"] == 3
    assert data["points"][0]["level_obs_m"] == pytest.approx(3240.05)
    assert data["points"][1]["level_obs_m"] is None  # 严禁对缺测补零
    assert data["points"][2]["level_obs_m"] == pytest.approx(3241.9)

    bad_range = await client.get(
        "/api/v1/simulations/runs/maerdang_26f_test/timeseries",
        params={"start_date": "2025-05-10", "end_date": "2025-05-01"},
    )
    assert bad_range.status_code == 422
    assert bad_range.json()["error"]["code"] == "INVALID_DATE_RANGE"


@pytest.mark.asyncio
async def test_monitoring_and_snapshot_crud(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    await seed_maerdang_fixture(db_session)

    # 插入一条非实测再分析通道，验证运行监测默认排除再分析，仅留真实观测
    db_session.add(
        MonitoringObservation(
            site_id="longyangxia",
            channel_code="glofas_inflow_m3s",
            channel_name="GloFAS v4 流域径流",
            metric_unit="m³/s",
            observed_at=datetime(2025, 5, 3, 8, 0, tzinfo=UTC),
            value=880.0,
            quality="valid",
            source="reanalysis",
        )
    )
    await db_session.commit()

    ch_resp = await client.get("/api/v1/monitoring/reservoirs/maerdang/channels")
    assert ch_resp.status_code == 200
    channels = ch_resp.json()
    assert len(channels) == 1
    assert channels[0]["channel_code"] == "level_obs"
    assert channels[0]["source"] == "observed"
    assert channels[0]["latest_value"] == pytest.approx(3241.9)
    assert channels[0]["is_live_today"] is False
    assert channels[0]["connection_status"] == "offline_archive"
    assert channels[0]["stale_days"] > 0

    lyx_default = await client.get("/api/v1/monitoring/reservoirs/longyangxia/channels")
    assert lyx_default.status_code == 200
    assert lyx_default.json() == []

    lyx_all = await client.get(
        "/api/v1/monitoring/reservoirs/longyangxia/channels",
        params={"include_non_observed": "true"},
    )
    assert lyx_all.status_code == 200
    assert len(lyx_all.json()) == 1
    assert lyx_all.json()[0]["source"] == "reanalysis"

    # 通过实时写入接口推送今日观测，通道状态立即切换为 online
    now_iso = datetime.now(UTC).isoformat()
    ingest_resp = await client.post(
        "/api/v1/monitoring/ingest",
        json={
            "records": [
                {
                    "site_id": "maerdang",
                    "channel_code": "level_obs",
                    "channel_name": "坝前库水位站",
                    "metric_unit": "m",
                    "observed_at": now_iso,
                    "value": 3255.6,
                    "quality": "valid",
                    "source": "observed",
                    "note": "实时遥测测试推送",
                }
            ]
        },
    )
    assert ingest_resp.status_code == 201
    assert ingest_resp.json()["accepted_count"] == 1

    ch_live_resp = await client.get("/api/v1/monitoring/reservoirs/maerdang/channels")
    assert ch_live_resp.status_code == 200
    live_ch = ch_live_resp.json()[0]
    assert live_ch["latest_value"] == pytest.approx(3255.6)
    assert live_ch["is_live_today"] is True
    assert live_ch["stale_days"] == 0
    assert live_ch["connection_status"] == "online"

    create_resp = await client.post(
        "/api/v1/snapshots/reservoirs/maerdang",
        json={
            "title": "玛尔挡汛期试验工况",
            "run_id": "maerdang_26f_test",
            "sim_date": "2025-05-03",
            "water_level_m": 3268.5,
            "gate_states": [True, True, False],
            "weather": "rain",
            "water_mode": "normal",
            "camera_view": "dam",
        },
    )
    assert create_resp.status_code == 201
    created = create_resp.json()
    snap_id = created["snapshot_id"]
    assert snap_id.startswith("SNAP-MAERDANG-")
    assert created["gate_states_json"] == [True, True, False]

    list_resp = await client.get("/api/v1/snapshots/reservoirs/maerdang")
    assert list_resp.status_code == 200
    assert len(list_resp.json()) == 1

    del_resp = await client.delete(f"/api/v1/snapshots/{snap_id}")
    assert del_resp.status_code == 204

    list_after = await client.get("/api/v1/snapshots/reservoirs/maerdang")
    assert list_after.status_code == 200
    assert list_after.json() == []


@pytest.mark.asyncio
async def test_watershed_full_chain_endpoints(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    await seed_maerdang_fixture(db_session)
    db_session.add_all(
        [
            WatershedSubbasin(
                site_id="maerdang",
                subbasin_id="B001",
                sub_index=1,
                area_km2=1377.91,
                dominant_zone="natural_before_conf",
                dominant_zone_label="天然产流汇流前",
                contribution_percent=12.66,
                mean_precip_mmday=2.53,
                mean_snowmelt_mmday=0.28,
                mean_q_lateral_m3s=5.92,
                centroid_lon=101.42,
                centroid_lat=35.0,
                weights_json={"w_to_reservoir_total": 1.0},
            ),
            WatershedDailyProcess(
                site_id="maerdang",
                obs_date=date(2025, 5, 1),
                stage_name="full_operation",
                precip_mmday=4.2,
                tmean_c=3.1,
                snowfall_mmday=0.4,
                snowmelt_mmday=1.1,
                snow_storage_mm=12.5,
                upstream_obs_m3s=355.0,
                downstream_obs_m3s=395.0,
                lateral_total_m3s=52.3,
                lateral_to_reservoir_m3s=51.8,
                lateral_upstream_path_m3s=45.0,
                lateral_direct_m3s=6.8,
                lateral_downstream_m3s=0.5,
                flow_zones_json={"natural_before_conf": 22.1},
                subbasin_q_json={"B001": 6.4},
            ),
        ]
    )
    await db_session.commit()

    sum_resp = await client.get("/api/v1/watershed/reservoirs/maerdang/summary")
    assert sum_resp.status_code == 200
    body = sum_resp.json()
    assert body["has_watershed_chain"] is True
    assert body["subbasin_count"] == 1
    assert body["total_days"] == 1
    assert len(body["stations"]) == 3

    empty_resp = await client.get("/api/v1/watershed/reservoirs/longyangxia/summary")
    assert empty_resp.status_code == 200
    assert empty_resp.json()["has_watershed_chain"] is False

    day_resp = await client.get("/api/v1/watershed/reservoirs/maerdang/daily/2025-05-01")
    assert day_resp.status_code == 200
    day = day_resp.json()
    assert day["upstream_obs_m3s"] == pytest.approx(355.0)
    assert day["subbasin_q_json"]["B001"] == pytest.approx(6.4)


@pytest.mark.asyncio
async def test_online_regulation_scenario_mass_balance_and_controls(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    await seed_maerdang_fixture(db_session)

    # 1) 偏丰来水 + 控泄限流情景：严格满足水量平衡且削减洪峰
    resp = await client.post(
        "/api/v1/simulations/reservoirs/maerdang/scenario",
        json={
            "inflow_scale": 1.35,
            "target_level_offset_m": -4.0,
            "max_release_m3s": 380.0,
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["site_id"] == "maerdang"
    assert body["count"] == 3
    summary = body["summary"]
    assert abs(summary["mass_balance_error_mm3"]) < 0.05
    assert summary["peak_inflow_m3s"] == pytest.approx(440.0 * 1.35, abs=0.2)
    assert summary["peak_outflow_m3s"] <= 380.5
    assert summary["cap_active_days"] >= 1
    assert body["points"][1]["level_obs_m"] is None  # 严禁对缺测实测水位补零

    # 2) 无调度模型的站点返回 404
    missing = await client.post(
        "/api/v1/simulations/reservoirs/longyangxia/scenario",
        json={"inflow_scale": 1.2},
    )
    assert missing.status_code == 404


@pytest.mark.asyncio
async def test_cascade_6plus2_topology_mass_balance_and_downstream_coupling(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    cascade_specs = [
        ("maerdang", "玛尔挡水电站", "黄河干流", "季调节", 3240.0, 3275.0, 1217.0, 100.7, 34.67, 500.0),
        ("longyangxia", "龙羊峡水库", "黄河干流", "多年调节", 2530.0, 2600.0, 27400.0, 100.92, 36.12, 620.0),
        ("laxiwa", "拉西瓦水电站", "黄河干流", "日调节", 2440.0, 2452.0, 1079.0, 101.18, 36.07, 630.0),
        ("lijiaxia", "李家峡水电站", "黄河干流", "日调节", 2163.0, 2180.0, 1650.0, 101.81, 36.12, 650.0),
        ("gongboxia", "公伯峡水电站", "黄河干流", "日调节", 1998.0, 2005.0, 620.0, 102.22, 35.87, 700.0),
        ("jiudianxia", "九甸峡水库", "洮河", "季调节", 2166.0, 2202.0, 943.0, 103.85, 34.97, 120.0),
        ("haidianxia", "海甸峡水电站", "洮河", "日调节", 1990.0, 2002.0, 23.0, 103.81, 35.1, 140.0),
        ("liujiaxia", "刘家峡水库", "黄河干流", "不完全年调节", 1694.0, 1735.0, 5700.0, 103.35, 35.93, 960.0),
    ]
    for sid, name, river, reg, h_lo, h_hi, v_max, lon, lat, q_base in cascade_specs:
        v_lo = round(v_max * 0.25, 2)
        db_session.add(
            Reservoir(
                site_id=sid,
                name=name,
                river=river,
                region="青海" if river == "黄河干流" and sid != "liujiaxia" else "甘肃",
                kind="水库",
                regulation_type=reg,
                longitude=lon,
                latitude=lat,
                has_real_3d_model=True,
                dead_level_m=h_lo,
                normal_level_m=h_hi,
                dead_storage_mm3=v_lo,
                total_storage_mm3=v_max,
            )
        )
        db_session.add_all(
            [
                ReservoirHavCurve(
                    site_id=sid, source_tag="test_hav", elevation_m=h_lo, area_km2=10.0, storage_mm3=v_lo
                ),
                ReservoirHavCurve(
                    site_id=sid, source_tag="test_hav", elevation_m=h_hi, area_km2=60.0, storage_mm3=v_max
                ),
            ]
        )
        run_id = f"{sid}_sop_glofas_2021_2026"
        db_session.add(
            SimulationRun(
                run_id=run_id,
                site_id=sid,
                model_code="SOP-G4",
                display_name="GloFAS v4 规则基线",
                start_date=date(2024, 7, 1),
                end_date=date(2024, 7, 10),
                total_days=10,
                obs_level_days=0,
                is_default=True,
                storage_bounds_json={
                    "H_lower_m": h_lo,
                    "H_upper_m": h_hi,
                    "S_lower_mm3": v_lo,
                    "S_upper_mm3": v_max,
                },
            )
        )
        peak_shift = 0 if sid == "maerdang" else 2 if sid != "liujiaxia" else 3
        for day_idx in range(10):
            # 模拟自上而下传播并在刘家峡干支流汇交的洪峰过程
            mult = 2.6 if (2 + peak_shift) <= day_idx <= (4 + peak_shift) else 1.0
            q_in = q_base * mult
            db_session.add(
                SimulationDailySeries(
                    run_id=run_id,
                    obs_date=date(2024, 7, 1 + day_idx),
                    stage_name="public_reanalysis_sop",
                    inflow_pre_m3s=q_in,
                    inflow_eff_m3s=q_in,
                    outflow_total_m3s=q_in,
                    storage_mm3=round(v_lo + 0.6 * (v_max - v_lo), 2),
                    area_km2=30.0,
                    level_sim_m=round(h_lo + 0.6 * (h_hi - h_lo), 2),
                    extra_json={
                        "Qmin_m3s": 0.0,
                        "rpass": 0.55 if reg in ("多年调节", "不完全年调节") else 0.9,
                        "Starget_Mm3": round(v_lo + 0.72 * (v_max - v_lo), 2),
                        "Cgate_m3s": round(q_base * 0.4, 2),
                        "Hspill_m": h_hi - 1.5,
                        "Cspill_m3s": round(q_base * 0.8, 2),
                        "tau_m": 1.2,
                        "eta": 0.25,
                    },
                )
            )
    await db_session.commit()

    topo_resp = await client.get("/api/v1/cascade/topology")
    assert topo_resp.status_code == 200
    topo = topo_resp.json()
    assert topo["mainstem_count"] == 6
    assert topo["tributary_count"] == 2
    assert len(topo["nodes"]) == 8
    assert len(topo["edges"]) == 7
    assert len(topo["presets"]) == 4

    # 1) 偏丰大洪水梯级基线
    base_resp = await client.post(
        "/api/v1/cascade/simulate",
        json={"start_date": "2024-07-01", "end_date": "2024-07-10", "inflow_scale": 1.6},
    )
    assert base_resp.status_code == 200
    base = base_resp.json()
    assert base["total_days"] == 10
    assert base["total_mass_balance_error_mm3"] < 0.05
    base_by_id = {n["site_id"]: n for n in base["nodes"]}

    # 2) 对龙头水库龙羊峡实施控泄限流：验证下游拉西瓦、公伯峡、刘家峡入库洪峰同步连锁下降
    ctrl_resp = await client.post(
        "/api/v1/cascade/simulate",
        json={
            "start_date": "2024-07-01",
            "end_date": "2024-07-10",
            "inflow_scale": 1.6,
            "overrides": [
                {"site_id": "longyangxia", "target_level_offset_m": 0.0, "max_release_m3s": 550.0},
            ],
        },
    )
    assert ctrl_resp.status_code == 200
    ctrl = ctrl_resp.json()
    assert ctrl["total_mass_balance_error_mm3"] < 0.05
    ctrl_by_id = {n["site_id"]: n for n in ctrl["nodes"]}

    assert ctrl_by_id["longyangxia"]["peak_outflow_m3s"] <= 550.5
    assert ctrl_by_id["laxiwa"]["peak_inflow_m3s"] < base_by_id["laxiwa"]["peak_inflow_m3s"] - 150.0
    assert ctrl_by_id["gongboxia"]["peak_inflow_m3s"] < base_by_id["gongboxia"]["peak_inflow_m3s"] - 80.0
    assert ctrl_by_id["liujiaxia"]["peak_inflow_m3s"] < base_by_id["liujiaxia"]["peak_inflow_m3s"] - 40.0
