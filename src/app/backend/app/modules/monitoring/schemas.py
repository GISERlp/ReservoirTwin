from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class MonitoringChannelLatestOut(BaseModel):
    site_id: str
    channel_code: str
    channel_name: str
    metric_unit: str
    latest_value: float | None = None
    latest_observed_at: datetime | None = None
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
