from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

WeekStartDay = Literal[
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
    "sunday",
]
Theme = Literal["light", "dark"]


class UserSettingsOut(BaseModel):
    week_start_day: WeekStartDay
    theme: Theme = "light"
    review_intervals: list[int]
    review_reminders_enabled: bool = True
    planner_reminders_enabled: bool = True
    planner_reminder_minutes: int = Field(default=30, ge=5, le=240)

    model_config = ConfigDict(from_attributes=True)


class UserSettingsUpdate(BaseModel):
    week_start_day: WeekStartDay
    theme: Theme = "light"
    review_intervals: list[int] = Field(min_length=4, max_length=4)
    review_reminders_enabled: bool = True
    planner_reminders_enabled: bool = True
    planner_reminder_minutes: int = Field(default=30, ge=5, le=240)

    @field_validator("review_intervals")
    @classmethod
    def validate_review_intervals(cls, values: list[int]) -> list[int]:
        if any(value < 1 or value > 365 for value in values):
            raise ValueError("Review intervals must be between 1 and 365 days")

        if values != sorted(values) or len(set(values)) != len(values):
            raise ValueError("Review intervals must be unique and increasing")

        return values
