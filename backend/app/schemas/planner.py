from datetime import date, datetime, time
from uuid import UUID
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field


class StudyBlockCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    category: str | None = None
    notes: str | None = None
    starts_at: datetime
    ends_at: datetime
    status: Literal["planned", "completed", "missed"] = "planned"


class StudyBlockUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    category: str | None = None
    notes: str | None = None
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    status: Literal["planned", "completed", "missed"] | None = None


class StudyBlockOut(StudyBlockCreate):
    id: UUID
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class TemplateBlockInput(BaseModel):
    weekday: int = Field(ge=0, le=6)
    title: str = Field(min_length=1, max_length=200)
    category: str | None = None
    notes: str | None = None
    start_time: time
    end_time: time


class TemplateCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    blocks: list[TemplateBlockInput]


class TemplateOut(BaseModel):
    id: UUID
    name: str
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class ApplyTemplateRequest(BaseModel):
    week_start: date


class CopyWeekRequest(BaseModel):
    source_week: date
    target_week: date
