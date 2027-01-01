from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.db import get_db
from app.models.question import Question, QuestionAttempt
from app.models.user import User
from app.schemas.question import (
    AttemptCreate,
    AttemptOut,
    BulkQuestionImport,
    QuestionCreate,
    QuestionOut,
    QuestionUpdate,
    ReviewComplete,
    ReviewPostpone,
    ReviewQueueOut,
)

router = APIRouter(prefix="/api/questions", tags=["questions"])


def owned_question(db: Session, user: User, question_id: UUID) -> Question:
    question = db.query(Question).filter_by(id=question_id, user_id=user.id).first()
    if question is None:
        raise HTTPException(status_code=404, detail="Question not found")
    return question


@router.get("/", response_model=list[QuestionOut])
def list_questions(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    search: str | None = None,
    topic: str | None = None,
    difficulty: str | None = None,
    status_filter: str | None = None,
):
    query = db.query(Question).filter(Question.user_id == user.id)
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
def due_reviews(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return (
        db.query(Question)
        .filter(
            Question.user_id == user.id,
            Question.next_review_at <= datetime.now(timezone.utc),
        )
        .order_by(Question.next_review_at)
        .all()
    )


@router.post("/", response_model=QuestionOut, status_code=status.HTTP_201_CREATED)
def create_question(
    data: QuestionCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    question = Question(**data.model_dump(), user_id=user.id)
    db.add(question)
    db.commit()
    db.refresh(question)
    return question


@router.post(
    "/bulk", response_model=list[QuestionOut], status_code=status.HTTP_201_CREATED
)
def bulk_import_questions(
    data: BulkQuestionImport,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    questions = [
        Question(
            topic=row.topic,
            title=row.title,
            url=row.url,
            difficulty=data.difficulty,
            status="pending",
            user_id=user.id,
        )
        for row in data.questions
    ]
    try:
        db.add_all(questions)
        db.commit()
        for question in questions:
            db.refresh(question)
    except Exception:
        db.rollback()
        raise
    return questions


@router.get("/reviews", response_model=ReviewQueueOut)
def list_scheduled_reviews(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    now = datetime.now(timezone.utc)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)

    questions = (
        db.query(Question)
        .filter(
            Question.user_id == user.id,
            Question.next_review_at.isnot(None),
        )
        .order_by(Question.next_review_at)
        .all()
    )

    completed_today = (
        db.query(QuestionAttempt)
        .join(Question, Question.id == QuestionAttempt.question_id)
        .filter(
            Question.user_id == user.id,
            QuestionAttempt.outcome == "reviewed",
            QuestionAttempt.attempted_at >= today_start,
        )
        .count()
    )

    return {
        "questions": questions,
        "completed_today": completed_today,
    }


@router.get("/attempts/all", response_model=list[AttemptOut])
def list_all_attempts(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return (
        db.query(QuestionAttempt)
        .join(Question, Question.id == QuestionAttempt.question_id)
        .filter(Question.user_id == user.id)
        .order_by(QuestionAttempt.attempted_at.desc())
        .all()
    )


@router.post(
    "/reviews/{question_id}/complete",
    response_model=QuestionOut,
)
def complete_question_review(
    question_id: UUID,
    data: ReviewComplete,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    question = owned_question(db, user, question_id)
    now = datetime.now(timezone.utc)

    completed_reviews = (
        db.query(QuestionAttempt)
        .filter_by(question_id=question.id, outcome="reviewed")
        .count()
    )

    intervals = user.review_intervals or [1, 3, 7, 14]
    interval_days = intervals[min(completed_reviews, len(intervals) - 1)]

    question.next_review_at = now + timedelta(days=interval_days)

    db.add(
        QuestionAttempt(
            question_id=question.id,
            attempted_at=now,
            outcome="reviewed",
            notes=data.notes,
        )
    )

    db.commit()
    db.refresh(question)
    return question


@router.post(
    "/reviews/{question_id}/postpone",
    response_model=QuestionOut,
)
def postpone_question_review(
    question_id: UUID,
    data: ReviewPostpone,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    question = owned_question(db, user, question_id)
    now = datetime.now(timezone.utc)
    scheduled_at = data.next_review_at

    if scheduled_at.tzinfo is None:
        scheduled_at = scheduled_at.replace(tzinfo=timezone.utc)

    if scheduled_at <= now:
        raise HTTPException(
            status_code=422,
            detail="The new review date must be in the future",
        )

    question.next_review_at = scheduled_at
    db.commit()
    db.refresh(question)
    return question


@router.post(
    "/reviews/{question_id}/skip",
    response_model=QuestionOut,
)
def skip_question_review(
    question_id: UUID,
    data: ReviewComplete,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    question = owned_question(db, user, question_id)
    question.next_review_at = None

    db.add(
        QuestionAttempt(
            question_id=question.id,
            attempted_at=datetime.now(timezone.utc),
            outcome="review skipped",
            notes=data.notes,
        )
    )

    db.commit()
    db.refresh(question)
    return question


@router.get("/{question_id}", response_model=QuestionOut)
def get_question(
    question_id: UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return owned_question(db, user, question_id)


@router.patch("/{question_id}", response_model=QuestionOut)
def update_question(
    question_id: UUID,
    data: QuestionUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    question = owned_question(db, user, question_id)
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
def add_attempt(
    question_id: UUID,
    data: AttemptCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    owned_question(db, user, question_id)
    attempt = QuestionAttempt(
        question_id=question_id, **data.model_dump(exclude_none=True)
    )
    db.add(attempt)
    db.commit()
    db.refresh(attempt)
    return attempt


@router.get("/{question_id}/attempts", response_model=list[AttemptOut])
def list_attempts(
    question_id: UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    owned_question(db, user, question_id)
    return (
        db.query(QuestionAttempt)
        .filter_by(question_id=question_id)
        .order_by(QuestionAttempt.attempted_at.desc())
        .all()
    )


@router.delete("/{question_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_question(
    question_id: UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    question = owned_question(db, user, question_id)
    db.delete(question)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
