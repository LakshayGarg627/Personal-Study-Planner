from datetime import date, datetime, time
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class StudyBlockSubtaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)


class StudyBlockSubtaskUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    is_completed: bool | None = None


class StudyBlockSubtaskOut(BaseModel):
    id: UUID
    title: str
    is_completed: bool
    model_config = ConfigDict(from_attributes=True)


class StudyBlockCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    category: str | None = None
    notes: str | None = None
    starts_at: datetime
    ends_at: datetime
    status: Literal["planned", "completed", "missed"] = "planned"
    subtasks: list[StudyBlockSubtaskCreate] = Field(default_factory=list)


class StudyBlockUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    category: str | None = None
    notes: str | None = None
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    status: Literal["planned", "completed", "missed"] | None = None


class StudyBlockOut(BaseModel):
    id: UUID
    title: str
    category: str | None = None
    notes: str | None = None
    starts_at: datetime
    ends_at: datetime
    status: str
    created_at: datetime
    subtasks: list[StudyBlockSubtaskOut] = Field(default_factory=list)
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


class PlannerTaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    details: str | None = None
    week_start: date


class PlannerTaskUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    details: str | None = None
    week_start: date | None = None
    is_completed: bool | None = None


class PlannerTaskOut(BaseModel):
    id: UUID
    title: str
    details: str | None = None
    week_start: date
    is_completed: bool
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)
