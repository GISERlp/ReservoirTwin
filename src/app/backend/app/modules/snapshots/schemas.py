from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class SnapshotCreateIn(BaseModel):
    title: str | None = Field(default=None, max_length=160)
    run_id: str | None = Field(default=None, max_length=128)
    sim_date: date | None = None
    water_level_m: float = Field(..., ge=0.0, le=6000.0)
    gate_states: list[bool] = Field(default_factory=list, max_length=20)
    weather: Literal["sunny", "overcast", "rain", "fog"] = "sunny"
    water_mode: Literal["normal", "translucent", "hidden"] = "normal"
    camera_view: str = Field(default="dam", max_length=32)
    note: str | None = Field(default=None, max_length=1000)


class SnapshotOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    snapshot_id: str
    site_id: str
    title: str
    run_id: str | None = None
    sim_date: date | None = None
    water_level_m: float
    gate_states_json: list[bool] = Field(default_factory=list)
    weather: str
    water_mode: str
    camera_view: str
    note: str | None = None
    created_at: datetime
