from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.db import get_db
from app.models.topic_guide import TopicGuide
from app.models.user import User
from app.schemas.topic_guide import TopicGuideOut, TopicGuideUpdate

router = APIRouter(prefix="/api/topic-guides", tags=["topic guides"])


@router.get("/", response_model=list[TopicGuideOut])
def list_topic_guides(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return (
        db.query(TopicGuide)
        .filter(TopicGuide.user_id == user.id)
        .order_by(TopicGuide.topic)
        .all()
    )


@router.put("/", response_model=TopicGuideOut)
def save_topic_guide(
    data: TopicGuideUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    guide = (
        db.query(TopicGuide)
        .filter_by(user_id=user.id, topic=data.topic)
        .first()
    )

    if guide is None:
        guide = TopicGuide(user_id=user.id, topic=data.topic)
        db.add(guide)

    guide.how_to_spot = data.how_to_spot
    guide.key_idea = data.key_idea

    db.commit()
    db.refresh(guide)

    return guide
