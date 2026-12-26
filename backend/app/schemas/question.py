from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

Difficulty = Literal["easy", "medium", "hard"]
QuestionStatus = Literal["pending", "done", "to review", "skipped"]


def normalize_choice(value: str | None) -> str | None:
    return value.strip().lower() if isinstance(value, str) else value


class QuestionCreate(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    platform: str | None = Field(default=None, max_length=100)
    url: str | None = Field(default=None, max_length=500)
    topic: str | None = Field(default=None, max_length=100)
    difficulty: Difficulty | None = None
    status: QuestionStatus = "pending"
    notes: str | None = None
    next_review_at: datetime | None = None

    @field_validator("difficulty", "status", mode="before")
    @classmethod
    def normalize_choices(cls, value):
        return normalize_choice(value)

    @field_validator("title")
    @classmethod
    def title_not_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Question title cannot be blank")
        return value


class QuestionUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    platform: str | None = Field(default=None, max_length=100)
    url: str | None = Field(default=None, max_length=500)
    topic: str | None = Field(default=None, max_length=100)
    difficulty: Difficulty | None = None
    status: QuestionStatus | None = None
    notes: str | None = None
    next_review_at: datetime | None = None

    @field_validator("difficulty", "status", mode="before")
    @classmethod
    def normalize_choices(cls, value):
        return normalize_choice(value)

    @field_validator("title")
    @classmethod
    def title_not_blank(cls, value: str | None) -> str | None:
        if value is not None and not value.strip():
            raise ValueError("Question title cannot be blank")
        return value.strip() if value is not None else value


class QuestionOut(BaseModel):
    id: UUID
    title: str
    platform: str | None = None
    url: str | None = None
    topic: str | None = None
    difficulty: str | None = None
    status: str
    notes: str | None = None
    next_review_at: datetime | None = None
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class BulkImportRow(BaseModel):
    topic: str = Field(min_length=1, max_length=100)
    title: str = Field(min_length=1, max_length=255)
    url: str | None = Field(default=None, max_length=500)

    @field_validator("topic", "title")
    @classmethod
    def required_text_not_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Topic and question title cannot be blank")
        return value


class BulkQuestionImport(BaseModel):
    difficulty: Difficulty
    questions: list[BulkImportRow] = Field(min_length=1)

    @field_validator("difficulty", mode="before")
    @classmethod
    def normalize_difficulty(cls, value):
        return normalize_choice(value)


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

class ReviewComplete(BaseModel):
    notes: str | None = None


class ReviewPostpone(BaseModel):
    next_review_at: datetime


class ReviewQueueOut(BaseModel):
    questions: list[QuestionOut]
    completed_today: int