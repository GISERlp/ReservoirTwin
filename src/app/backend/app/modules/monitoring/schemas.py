from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

MonitoringConnectionStatus = Literal["online", "offline_archive", "unconnected"]
MonitoringQuality = Literal["valid", "stale", "missing", "invalid", "unknown"]
MonitoringSource = Literal["observed", "satellite", "reanalysis", "simulated", "demo"]


class MonitoringChannelLatestOut(BaseModel):
    site_id: str
    channel_code: str
    channel_name: str
    metric_unit: str
    latest_value: float | None = None
    latest_observed_at: datetime | None = None
    reference_date: date = Field(description="后端核查所依据的今日日期（UTC+8）")
    is_live_today: bool = Field(description="最新观测是否已更新至今日")
    stale_days: int | None = Field(default=None, description="最新观测距今日天数（0=今日已更新）")
    connection_status: MonitoringConnectionStatus = Field(
        description="实时通道连接状态：online=今日已更新，offline_archive=设备离线仅存历史归档，unconnected=未接入"
    )
    quality: str
    source: str
    observation_count: int
    note: str | None = None


class MonitoringPointOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    observed_at: datetime
    value: float | None = None
    quality: str
    source: str
    note: str | None = None


class MonitoringSeriesOut(BaseModel):
    site_id: str
    channel_code: str
    channel_name: str | None = None
    metric_unit: str | None = None
    count: int
    points: list[MonitoringPointOut] = Field(default_factory=list)


class MonitoringObservationIn(BaseModel):
    site_id: str = Field(..., min_length=1, max_length=64, description="目标水库 site_id")
    channel_code: str = Field(..., min_length=1, max_length=64, description="监测通道编码")
    channel_name: str = Field(..., min_length=1, max_length=128, description="监测通道中文名称")
    metric_unit: str = Field(..., min_length=1, max_length=32, description="量纲单位（m / m³/s / mm）")
    observed_at: datetime = Field(..., description="观测时间戳（无时区默认按 UTC+8 解析）")
    value: float | None = Field(default=None, description="观测数值（缺测传 null，严禁补零）")
    quality: MonitoringQuality = Field(default="valid", description="数据质量标记")
    source: MonitoringSource = Field(default="observed", description="数据来源标记")
    note: str | None = Field(default=None, max_length=255, description="备注或测站说明")


class MonitoringIngestRequest(BaseModel):
    records: list[MonitoringObservationIn] = Field(
        ..., min_length=1, max_length=2000, description="批量实时/历史监测写入记录"
    )


class MonitoringIngestOut(BaseModel):
    accepted_count: int
    site_ids: list[str]
    reference_date: date
