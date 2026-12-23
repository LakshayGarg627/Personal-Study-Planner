from datetime import datetime
from uuid import UUID
from pydantic import BaseModel, ConfigDict


class QuestionCreate(BaseModel):
    title: str
    platform: str | None = None
    url: str | None = None
    topic: str | None = None
    difficulty: str | None = None
    status: str = "pending"
    notes: str | None = None
    next_review_at: datetime | None = None


class QuestionUpdate(BaseModel):
    title: str | None = None
    platform: str | None = None
    url: str | None = None
    topic: str | None = None
    difficulty: str | None = None
    status: str | None = None
    notes: str | None = None
    next_review_at: datetime | None = None


class QuestionOut(QuestionCreate):
    id: UUID
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class AttemptCreate(BaseModel):
    outcome: str
    duration_minutes: int | None = None
    notes: str | None = None
    attempted_at: datetime | None = None


class AttemptOut(BaseModel):
    id: UUID
    question_id: UUID
    attempted_at: datetime
    outcome: str
    duration_minutes: int | None = None
    notes: str | None = None
    model_config = ConfigDict(from_attributes=True)
