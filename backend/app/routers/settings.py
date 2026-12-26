from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.db import get_db
from app.models.user import User
from app.schemas.settings import UserSettingsOut, UserSettingsUpdate

router = APIRouter(prefix="/api/settings", tags=["settings"])


@router.get("/", response_model=UserSettingsOut)
def get_settings(
    user: User = Depends(get_current_user),
):
    return user


@router.patch("/", response_model=UserSettingsOut)
def update_settings(
    data: UserSettingsUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    user.week_start_day = data.week_start_day
    user.review_intervals = data.review_intervals
    user.review_reminders_enabled = data.review_reminders_enabled
    user.planner_reminders_enabled = data.planner_reminders_enabled
    user.planner_reminder_minutes = data.planner_reminder_minutes

    db.commit()
    db.refresh(user)

    return user
