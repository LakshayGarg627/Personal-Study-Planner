from sqlalchemy import Column, DateTime, String, func, text, Boolean, Integer
from sqlalchemy.dialects.postgresql import UUID, JSONB


from app.db import Base


class User(Base):
    __tablename__ = "users"

    id = Column(
        UUID(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()")
    )
    email = Column(String(320), nullable=False, unique=True, index=True)
    first_name = Column(String(100), nullable=False, default="")
    last_name = Column(String(100), nullable=False, default="")
    password_hash = Column(String(255), nullable=False)
    week_start_day = Column(
        String(10),
        nullable=False,
        server_default="monday",
    )

    review_intervals = Column(
        JSONB,
        nullable=False,
        server_default=text("'[1, 3, 7, 14]'::jsonb"),
    )
    review_reminders_enabled = Column(
        Boolean,
        nullable=False,
        server_default=text("true"),
    )

    planner_reminders_enabled = Column(
        Boolean,
        nullable=False,
        server_default=text("true"),
    )

    planner_reminder_minutes = Column(
        Integer,
        nullable=False,
        server_default=text("30"),
    )
    theme = Column(
        String(5),
        nullable=False,
        server_default="light",
    )
    auth_version = Column(
        Integer,
        nullable=False,
        server_default=text("0"),
    )
    created_at = Column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
