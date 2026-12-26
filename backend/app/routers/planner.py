from datetime import date, datetime, time, timedelta, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.db import get_db
from app.models.planner import (
    PlannerTemplate,
    StudyBlock,
    StudyBlockSubtask,
    TemplateBlock,
)
from app.models.planner_task import PlannerTask
from app.models.user import User
from app.schemas.planner import (
    ApplyTemplateRequest,
    CopyWeekRequest,
    StudyBlockCreate,
    StudyBlockOut,
    StudyBlockUpdate,
    TemplateCreate,
    TemplateOut,
    PlannerTaskCreate,
    PlannerTaskOut,
    PlannerTaskUpdate,
    StudyBlockSubtaskCreate,
    StudyBlockSubtaskUpdate,
)

router = APIRouter(prefix="/api/planner", tags=["weekly planner"])


@router.get("/blocks", response_model=list[StudyBlockOut])
def list_blocks(
    week_start: datetime,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    start = (
        week_start.astimezone(timezone.utc)
        if week_start.tzinfo
        else week_start.replace(tzinfo=timezone.utc)
    )
    return (
        db.query(StudyBlock)
        .filter(
            StudyBlock.user_id == user.id,
            StudyBlock.starts_at >= start,
            StudyBlock.starts_at < start + timedelta(days=7),
        )
        .order_by(StudyBlock.starts_at)
        .all()
    )


@router.post(
    "/blocks", response_model=StudyBlockOut, status_code=status.HTTP_201_CREATED
)
def create_block(
    data: StudyBlockCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    if data.ends_at <= data.starts_at:
        raise HTTPException(status_code=422, detail="End time must be after start time")
    values = data.model_dump(exclude={"subtasks"})
    block = StudyBlock(**values, user_id=user.id)
    block.subtasks = [
        StudyBlockSubtask(title=item.title.strip()) for item in data.subtasks
    ]
    db.add(block)
    db.commit()
    db.refresh(block)
    return block


@router.patch("/blocks/{block_id}", response_model=StudyBlockOut)
def update_block(
    block_id: UUID,
    data: StudyBlockUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    block = db.query(StudyBlock).filter_by(id=block_id, user_id=user.id).first()
    if block is None:
        raise HTTPException(status_code=404, detail="Study block not found")
    changes = data.model_dump(exclude_unset=True)
    starts_at = changes.get("starts_at", block.starts_at)
    ends_at = changes.get("ends_at", block.ends_at)
    if ends_at <= starts_at:
        raise HTTPException(status_code=422, detail="End time must be after start time")
    for field, value in changes.items():
        setattr(block, field, value)
    db.commit()
    db.refresh(block)
    return block


@router.delete("/blocks/{block_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_block(
    block_id: UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    block = db.query(StudyBlock).filter_by(id=block_id, user_id=user.id).first()
    if block is None:
        raise HTTPException(status_code=404, detail="Study block not found")
    db.delete(block)
    db.commit()


@router.get("/templates", response_model=list[TemplateOut])
def list_templates(
    db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    return (
        db.query(PlannerTemplate)
        .filter_by(user_id=user.id)
        .order_by(PlannerTemplate.name)
        .all()
    )


@router.post(
    "/templates", response_model=TemplateOut, status_code=status.HTTP_201_CREATED
)
def create_template(
    data: TemplateCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    template = PlannerTemplate(name=data.name, user_id=user.id)
    db.add(template)
    db.flush()
    for block in data.blocks:
        db.add(TemplateBlock(template_id=template.id, **block.model_dump()))
    db.commit()
    db.refresh(template)
    return template


@router.post("/templates/{template_id}/apply", response_model=list[StudyBlockOut])
def apply_template(
    template_id: UUID,
    data: ApplyTemplateRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    template = (
        db.query(PlannerTemplate).filter_by(id=template_id, user_id=user.id).first()
    )
    if template is None:
        raise HTTPException(status_code=404, detail="Template not found")
    blocks = db.query(TemplateBlock).filter_by(template_id=template.id).all()
    created = []
    for item in blocks:
        day = data.week_start + timedelta(days=item.weekday)
        starts = datetime.combine(day, item.start_time, tzinfo=timezone.utc)
        ends = datetime.combine(day, item.end_time, tzinfo=timezone.utc)
        created.append(
            StudyBlock(
                user_id=user.id,
                title=item.title,
                category=item.category,
                notes=item.notes,
                starts_at=starts,
                ends_at=ends,
            )
        )
    db.add_all(created)
    db.commit()
    for item in created:
        db.refresh(item)
    return created


@router.post("/copy-week", response_model=list[StudyBlockOut])
def copy_week(
    data: CopyWeekRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    source_start = datetime.combine(data.source_week, time.min, tzinfo=timezone.utc)
    target_start = datetime.combine(data.target_week, time.min, tzinfo=timezone.utc)
    delta = target_start - source_start
    source = (
        db.query(StudyBlock)
        .filter(
            StudyBlock.user_id == user.id,
            StudyBlock.starts_at >= source_start,
            StudyBlock.starts_at < source_start + timedelta(days=7),
        )
        .all()
    )
    copied = [
        StudyBlock(
            user_id=user.id,
            title=b.title,
            category=b.category,
            notes=b.notes,
            starts_at=b.starts_at + delta,
            ends_at=b.ends_at + delta,
            status="planned",
        )
        for b in source
    ]
    db.add_all(copied)
    db.commit()
    for block in copied:
        db.refresh(block)
    return copied


@router.get("/tasks", response_model=list[PlannerTaskOut])
def list_weekly_tasks(
    week_start: date,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return (
        db.query(PlannerTask)
        .filter(PlannerTask.user_id == user.id, PlannerTask.week_start == week_start)
        .order_by(PlannerTask.is_completed, PlannerTask.created_at)
        .all()
    )


@router.post(
    "/tasks", response_model=PlannerTaskOut, status_code=status.HTTP_201_CREATED
)
def create_weekly_task(
    data: PlannerTaskCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    task = PlannerTask(
        user_id=user.id,
        title=data.title.strip(),
        details=data.details,
        week_start=data.week_start,
    )
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


@router.patch("/tasks/{task_id}", response_model=PlannerTaskOut)
def update_weekly_task(
    task_id: UUID,
    data: PlannerTaskUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    task = db.query(PlannerTask).filter_by(id=task_id, user_id=user.id).first()
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found")
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(task, field, value.strip() if field == "title" and value else value)
    db.commit()
    db.refresh(task)
    return task


@router.delete("/tasks/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_weekly_task(
    task_id: UUID, db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    task = db.query(PlannerTask).filter_by(id=task_id, user_id=user.id).first()
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found")
    db.delete(task)
    db.commit()


@router.post(
    "/blocks/{block_id}/subtasks",
    response_model=StudyBlockOut,
    status_code=status.HTTP_201_CREATED,
)
def add_block_subtask(
    block_id: UUID,
    data: StudyBlockSubtaskCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    block = db.query(StudyBlock).filter_by(id=block_id, user_id=user.id).first()
    if block is None:
        raise HTTPException(status_code=404, detail="Study block not found")
    block.subtasks.append(StudyBlockSubtask(title=data.title.strip()))
    db.commit()
    db.refresh(block)
    return block


@router.patch("/blocks/{block_id}/subtasks/{subtask_id}", response_model=StudyBlockOut)
def update_block_subtask(
    block_id: UUID,
    subtask_id: UUID,
    data: StudyBlockSubtaskUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    block = db.query(StudyBlock).filter_by(id=block_id, user_id=user.id).first()
    if block is None:
        raise HTTPException(status_code=404, detail="Study block not found")
    subtask = next((item for item in block.subtasks if item.id == subtask_id), None)
    if subtask is None:
        raise HTTPException(status_code=404, detail="Subtask not found")
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(subtask, field, value.strip() if field == "title" and value else value)
    db.commit()
    db.refresh(block)
    return block


@router.delete("/blocks/{block_id}/subtasks/{subtask_id}", response_model=StudyBlockOut)
def delete_block_subtask(
    block_id: UUID,
    subtask_id: UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    block = db.query(StudyBlock).filter_by(id=block_id, user_id=user.id).first()
    if block is None:
        raise HTTPException(status_code=404, detail="Study block not found")
    subtask = next((item for item in block.subtasks if item.id == subtask_id), None)
    if subtask is None:
        raise HTTPException(status_code=404, detail="Subtask not found")
    db.delete(subtask)
    db.commit()
    db.refresh(block)
    return block
