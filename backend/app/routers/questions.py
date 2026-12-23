from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session
from sqlalchemy import or_
from uuid import UUID
from datetime import datetime, timezone

from app.db import get_db
from app.models.question import Question, QuestionAttempt
from app.schemas.question import (
    QuestionCreate,
    QuestionOut,
    QuestionUpdate,
    AttemptCreate,
    AttemptOut,
)

router = APIRouter(prefix="/api/questions", tags=["questions"])


@router.get("/", response_model=list[QuestionOut])
def list_questions(
    db: Session = Depends(get_db),
    search: str | None = None,
    topic: str | None = None,
    difficulty: str | None = None,
    status_filter: str | None = None,
):
    query = db.query(Question)
    if search:
        query = query.filter(
            or_(
                Question.title.ilike(f"%{search}%"),
                Question.platform.ilike(f"%{search}%"),
            )
        )
    if topic:
        query = query.filter(Question.topic == topic)
    if difficulty:
        query = query.filter(Question.difficulty == difficulty)
    if status_filter:
        query = query.filter(Question.status == status_filter)
    return query.order_by(Question.created_at.desc()).all()


@router.get("/due", response_model=list[QuestionOut])
def due_reviews(db: Session = Depends(get_db)):
    return (
        db.query(Question)
        .filter(Question.next_review_at <= datetime.now(timezone.utc))
        .order_by(Question.next_review_at)
        .all()
    )


@router.post("/", response_model=QuestionOut, status_code=status.HTTP_201_CREATED)
def create_question(data: QuestionCreate, db: Session = Depends(get_db)):
    question = Question(**data.model_dump())
    db.add(question)
    db.commit()
    db.refresh(question)
    return question


@router.get("/{question_id}", response_model=QuestionOut)
def get_question(question_id: UUID, db: Session = Depends(get_db)):
    question = db.get(Question, question_id)
    if question is None:
        raise HTTPException(status_code=404, detail="Question not found")
    return question


@router.patch("/{question_id}", response_model=QuestionOut)
def update_question(
    question_id: UUID, data: QuestionUpdate, db: Session = Depends(get_db)
):
    question = db.get(Question, question_id)
    if question is None:
        raise HTTPException(status_code=404, detail="Question not found")
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(question, field, value)
    db.commit()
    db.refresh(question)
    return question


@router.post(
    "/{question_id}/attempts",
    response_model=AttemptOut,
    status_code=status.HTTP_201_CREATED,
)
def add_attempt(question_id: UUID, data: AttemptCreate, db: Session = Depends(get_db)):
    question = db.get(Question, question_id)
    if question is None:
        raise HTTPException(status_code=404, detail="Question not found")
    attempt = QuestionAttempt(
        question_id=question_id, **data.model_dump(exclude_none=True)
    )
    db.add(attempt)
    db.commit()
    db.refresh(attempt)
    return attempt


@router.get("/{question_id}/attempts", response_model=list[AttemptOut])
def list_attempts(question_id: UUID, db: Session = Depends(get_db)):
    if db.get(Question, question_id) is None:
        raise HTTPException(status_code=404, detail="Question not found")
    return (
        db.query(QuestionAttempt)
        .filter_by(question_id=question_id)
        .order_by(QuestionAttempt.attempted_at.desc())
        .all()
    )


@router.delete("/{question_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_question(question_id: UUID, db: Session = Depends(get_db)):
    question = db.get(Question, question_id)
    if question is None:
        raise HTTPException(status_code=404, detail="Question not found")
    db.delete(question)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
