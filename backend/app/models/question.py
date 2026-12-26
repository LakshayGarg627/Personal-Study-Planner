from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text, func, text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.db import Base


class Question(Base):
    __tablename__ = "questions"

    id = Column(
        UUID(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()")
    )
    user_id = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    title = Column(String(255), nullable=False)
    platform = Column(String(100))
    url = Column(String(500))
    topic = Column(String(100))
    difficulty = Column(String(30))
    status = Column(String(30), nullable=False, default="pending")
    notes = Column(Text)
    next_review_at = Column(DateTime(timezone=True))
    created_at = Column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    attempts = relationship(
        "QuestionAttempt",
        back_populates="question",
        cascade="all, delete-orphan",
        order_by="QuestionAttempt.attempted_at.desc()",
    )


class QuestionAttempt(Base):
    __tablename__ = "question_attempts"

    id = Column(
        UUID(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()")
    )
    question_id = Column(
        UUID(as_uuid=True),
        ForeignKey("questions.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    attempted_at = Column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    outcome = Column(String(50), nullable=False)
    duration_minutes = Column(Integer)
    notes = Column(Text)
    question = relationship("Question", back_populates="attempts")
