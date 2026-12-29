from datetime import datetime

from pydantic import BaseModel

STAGE_DISPLAY_LABELS: dict[str, str] = {
    "pre_impoundment": "蓄水前天然河道期",
    "impoundment_before_generation": "初期下闸蓄水期",
    "partial_operation": "部分机组投产运行期",
    "full_operation": "全面投产运行期",
    "public_reanalysis_sop": "再分析推演期",
}


def format_stage_label(stage_name: str | None) -> str | None:
    if not stage_name:
        return None
    return STAGE_DISPLAY_LABELS.get(stage_name, stage_name)


class HealthResponse(BaseModel):
    status: str
    service: str
    version: str
    database: str
    timestamp: datetime
