from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    Time,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.db import Base


class StudyBlock(Base):
    __tablename__ = "study_blocks"

    id = Column(
        UUID(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()")
    )
    user_id = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    title = Column(String(200), nullable=False)
    category = Column(String(80))
    notes = Column(Text)
    starts_at = Column(DateTime(timezone=True), nullable=False)
    ends_at = Column(DateTime(timezone=True), nullable=False)
    status = Column(String(20), nullable=False, server_default="planned")
    created_at = Column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    subtasks = relationship(
        "StudyBlockSubtask",
        back_populates="block",
        cascade="all, delete-orphan",
        order_by="StudyBlockSubtask.created_at",
    )


class StudyBlockSubtask(Base):
    __tablename__ = "study_block_subtasks"

    id = Column(
        UUID(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()")
    )
    block_id = Column(
        UUID(as_uuid=True),
        ForeignKey("study_blocks.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    title = Column(String(200), nullable=False)
    is_completed = Column(Boolean, nullable=False, server_default="false")
    created_at = Column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    block = relationship("StudyBlock", back_populates="subtasks")


class PlannerTemplate(Base):
    __tablename__ = "planner_templates"

    id = Column(
        UUID(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()")
    )
    user_id = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    name = Column(String(120), nullable=False)
    created_at = Column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class TemplateBlock(Base):
    __tablename__ = "planner_template_blocks"

    id = Column(
        UUID(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()")
    )
    template_id = Column(
        UUID(as_uuid=True),
        ForeignKey("planner_templates.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    weekday = Column(Integer, nullable=False)
    title = Column(String(200), nullable=False)
    category = Column(String(80))
    notes = Column(Text)
    start_time = Column(Time, nullable=False)
    end_time = Column(Time, nullable=False)
