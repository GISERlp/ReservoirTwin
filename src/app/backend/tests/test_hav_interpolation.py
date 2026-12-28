import pytest

from app.modules.reservoirs.service import interpolate_hav_by_storage, interpolate_hav_linear


def test_hav_interpolation_midpoint() -> None:
    elevs = [3240.0, 3250.0, 3275.0]
    areas = [10.0, 12.0, 18.0]
    storages = [690.0, 800.0, 1217.0]

    h, clamped, area, storage = interpolate_hav_linear(elevs, areas, storages, 3245.0)
    assert h == pytest.approx(3245.0)
    assert clamped is False
    assert area == pytest.approx(11.0)
    assert storage == pytest.approx(745.0)

    # 反向库容查水位精确可逆
    s_back, h_back, a_back, s_clamped = interpolate_hav_by_storage(elevs, areas, storages, storage)
    assert s_clamped is False
    assert s_back == pytest.approx(745.0)
    assert h_back == pytest.approx(3245.0)
    assert a_back == pytest.approx(11.0)


def test_hav_interpolation_clamps_out_of_range() -> None:
    elevs = [3240.0, 3275.0]
    areas = [10.0, 18.27]
    storages = [693.69, 1217.12]

    h_low, clamped_low, a_low, s_low = interpolate_hav_linear(elevs, areas, storages, 3100.0)
    assert clamped_low is True
    assert h_low == pytest.approx(3240.0)
    assert a_low == pytest.approx(10.0)
    assert s_low == pytest.approx(693.69)

    h_hi, clamped_hi, a_hi, s_hi = interpolate_hav_linear(elevs, areas, storages, 3300.0)
    assert clamped_hi is True
    assert h_hi == pytest.approx(3275.0)
    assert a_hi == pytest.approx(18.27)
    assert s_hi == pytest.approx(1217.12)
