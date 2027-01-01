import json
from datetime import datetime, timezone
from io import BytesIO

from fastapi import APIRouter, Depends
from fastapi.responses import Response
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.worksheet.table import Table, TableStyleInfo
from sqlalchemy.orm import Session, selectinload

from app.auth import get_current_user
from app.db import get_db
from app.models.user import User
from app.schemas.settings import UserSettingsOut, UserSettingsUpdate

from app.models.planner import PlannerTemplate, StudyBlock, TemplateBlock
from app.models.planner_task import PlannerTask
from app.models.question import Question
from app.models.topic_guide import TopicGuide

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
    user.theme = data.theme
    user.review_intervals = data.review_intervals
    user.review_reminders_enabled = data.review_reminders_enabled
    user.planner_reminders_enabled = data.planner_reminders_enabled
    user.planner_reminder_minutes = data.planner_reminder_minutes

    db.commit()
    db.refresh(user)

    return user


@router.get("/export.json")
def export_backup(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    questions = (
        db.query(Question)
        .options(selectinload(Question.attempts))
        .filter(Question.user_id == user.id)
        .order_by(Question.created_at)
        .all()
    )

    blocks = (
        db.query(StudyBlock)
        .options(selectinload(StudyBlock.subtasks))
        .filter(StudyBlock.user_id == user.id)
        .order_by(StudyBlock.starts_at)
        .all()
    )

    weekly_tasks = (
        db.query(PlannerTask)
        .filter(PlannerTask.user_id == user.id)
        .order_by(PlannerTask.week_start, PlannerTask.created_at)
        .all()
    )

    templates = (
        db.query(PlannerTemplate)
        .filter(PlannerTemplate.user_id == user.id)
        .order_by(PlannerTemplate.name)
        .all()
    )
    topic_guides = (
        db.query(TopicGuide)
        .filter(TopicGuide.user_id == user.id)
        .order_by(TopicGuide.topic)
        .all()
    )

    template_ids = [template.id for template in templates]
    template_blocks = (
        db.query(TemplateBlock)
        .filter(TemplateBlock.template_id.in_(template_ids))
        .order_by(TemplateBlock.template_id, TemplateBlock.weekday)
        .all()
        if template_ids
        else []
    )

    backup = {
        "format_version": 1,
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "account": {
            "email": user.email,
            "first_name": user.first_name,
            "last_name": user.last_name,
            "created_at": user.created_at.isoformat(),
        },
        "settings": {
            "week_start_day": user.week_start_day,
            "theme": user.theme,
            "review_intervals": user.review_intervals,
            "review_reminders_enabled": user.review_reminders_enabled,
            "planner_reminders_enabled": user.planner_reminders_enabled,
            "planner_reminder_minutes": user.planner_reminder_minutes,
        },
        "topic_guides": [
            {
                "topic": guide.topic,
                "how_to_spot": guide.how_to_spot,
                "key_idea": guide.key_idea,
            }
            for guide in topic_guides
        ],
        "questions": [
            {
                "id": str(question.id),
                "title": question.title,
                "platform": question.platform,
                "url": question.url,
                "topic": question.topic,
                "difficulty": question.difficulty,
                "status": question.status,
                "notes": question.notes,
                "next_review_at": (
                    question.next_review_at.isoformat()
                    if question.next_review_at
                    else None
                ),
                "created_at": question.created_at.isoformat(),
                "attempts": [
                    {
                        "id": str(attempt.id),
                        "attempted_at": attempt.attempted_at.isoformat(),
                        "outcome": attempt.outcome,
                        "duration_minutes": attempt.duration_minutes,
                        "notes": attempt.notes,
                    }
                    for attempt in question.attempts
                ],
            }
            for question in questions
        ],
        "timetable_blocks": [
            {
                "id": str(block.id),
                "title": block.title,
                "category": block.category,
                "notes": block.notes,
                "starts_at": block.starts_at.isoformat(),
                "ends_at": block.ends_at.isoformat(),
                "status": block.status,
                "created_at": block.created_at.isoformat(),
                "subtasks": [
                    {
                        "id": str(subtask.id),
                        "title": subtask.title,
                        "is_completed": subtask.is_completed,
                        "created_at": subtask.created_at.isoformat(),
                    }
                    for subtask in block.subtasks
                ],
            }
            for block in blocks
        ],
        "weekly_tasks": [
            {
                "id": str(task.id),
                "title": task.title,
                "details": task.details,
                "week_start": task.week_start.isoformat(),
                "is_completed": task.is_completed,
                "created_at": task.created_at.isoformat(),
            }
            for task in weekly_tasks
        ],
        "templates": [
            {
                "id": str(template.id),
                "name": template.name,
                "created_at": template.created_at.isoformat(),
                "blocks": [
                    {
                        "weekday": block.weekday,
                        "title": block.title,
                        "category": block.category,
                        "notes": block.notes,
                        "start_time": block.start_time.isoformat(),
                        "end_time": block.end_time.isoformat(),
                    }
                    for block in template_blocks
                    if block.template_id == template.id
                ],
            }
            for template in templates
        ],
    }

    export_date = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    return Response(
        content=json.dumps(backup, indent=2, ensure_ascii=False),
        media_type="application/json",
        headers={
            "Content-Disposition": (
                f'attachment; filename="study-planner-backup-{export_date}.json"'
            )
        },
    )


@router.get("/export/questions.xlsx")
def export_questions_excel(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    questions = (
        db.query(Question)
        .options(selectinload(Question.attempts))
        .filter(Question.user_id == user.id)
        .order_by(Question.topic, Question.title)
        .all()
    )

    workbook = Workbook()
    worksheet = workbook.active
    worksheet.title = "DSA Questions"
    worksheet.sheet_view.showGridLines = False
    worksheet.sheet_properties.tabColor = "4F46E5"

    headers = [
        "Question",
        "Platform",
        "Question Link",
        "Topic",
        "Difficulty",
        "Status",
        "Notes",
        "Next Review (UTC)",
        "Date Added (UTC)",
        "Attempts",
    ]

    last_column = len(headers)
    last_column_letter = worksheet.cell(row=1, column=last_column).column_letter

    worksheet.merge_cells(f"A1:{last_column_letter}1")
    title_cell = worksheet["A1"]
    title_cell.value = "DSA Question Tracker"
    title_cell.font = Font(name="Aptos Display", size=18, bold=True, color="FFFFFF")
    title_cell.fill = PatternFill("solid", fgColor="312E81")
    title_cell.alignment = Alignment(vertical="center")
    worksheet.row_dimensions[1].height = 34

    worksheet.merge_cells(f"A2:{last_column_letter}2")
    subtitle_cell = worksheet["A2"]
    subtitle_cell.value = (
        f"{len(questions)} questions · Exported "
        f"{datetime.now(timezone.utc).strftime('%d %b %Y at %H:%M UTC')}"
    )
    subtitle_cell.font = Font(name="Aptos", size=10, color="475569")
    subtitle_cell.alignment = Alignment(vertical="center")
    worksheet.row_dimensions[2].height = 22

    header_row = 4
    for column_index, header in enumerate(headers, start=1):
        cell = worksheet.cell(row=header_row, column=column_index, value=header)
        cell.font = Font(name="Aptos", size=10, bold=True, color="FFFFFF")
        cell.fill = PatternFill("solid", fgColor="4F46E5")
        cell.alignment = Alignment(vertical="center", wrap_text=True)
    worksheet.row_dimensions[header_row].height = 28

    body_font = Font(name="Aptos", size=10, color="0F172A")
    thin_bottom = Side(style="thin", color="E2E8F0")

    def excel_datetime(value):
        if value is None:
            return None
        if value.tzinfo is not None:
            return value.astimezone(timezone.utc).replace(tzinfo=None)
        return value

    for row_index, question in enumerate(questions, start=header_row + 1):
        values = [
            question.title,
            question.platform,
            question.url,
            question.topic,
            question.difficulty.title() if question.difficulty else None,
            question.status.replace("_", " ").title(),
            question.notes,
            excel_datetime(question.next_review_at),
            excel_datetime(question.created_at),
            len(question.attempts),
        ]

        for column_index, value in enumerate(values, start=1):
            cell = worksheet.cell(row=row_index, column=column_index, value=value)
            cell.font = body_font
            cell.alignment = Alignment(vertical="top", wrap_text=column_index in (1, 7))
            cell.border = Border(bottom=thin_bottom)

        link_cell = worksheet.cell(row=row_index, column=3)
        if question.url:
            link_cell.hyperlink = question.url
            link_cell.font = Font(
                name="Aptos",
                size=10,
                color="2563EB",
                underline="single",
            )

        review_cell = worksheet.cell(row=row_index, column=8)
        if review_cell.value:
            review_cell.number_format = "dd mmm yyyy, hh:mm"

        created_cell = worksheet.cell(row=row_index, column=9)
        created_cell.number_format = "dd mmm yyyy, hh:mm"

        status_cell = worksheet.cell(row=row_index, column=6)
        status_colors = {
            "Done": ("DCFCE7", "166534"),
            "Skipped": ("FFE4E6", "BE123C"),
            "To Review": ("FEF3C7", "92400E"),
            "Pending": ("F1F5F9", "475569"),
        }
        if status_cell.value in status_colors:
            background, foreground = status_colors[status_cell.value]
            status_cell.fill = PatternFill("solid", fgColor=background)
            status_cell.font = Font(name="Aptos", size=10, bold=True, color=foreground)
            status_cell.alignment = Alignment(vertical="center", horizontal="center")

        worksheet.row_dimensions[row_index].height = 32

    column_widths = {
        "A": 38,
        "B": 18,
        "C": 42,
        "D": 24,
        "E": 14,
        "F": 14,
        "G": 42,
        "H": 23,
        "I": 23,
        "J": 12,
    }
    for column, width in column_widths.items():
        worksheet.column_dimensions[column].width = width

    worksheet.freeze_panes = "A5"
    worksheet.auto_filter.ref = (
        f"A{header_row}:J{max(header_row, header_row + len(questions))}"
    )
    worksheet.sheet_view.zoomScale = 90
    worksheet.page_setup.orientation = "landscape"
    worksheet.page_setup.fitToWidth = 1
    worksheet.page_setup.fitToHeight = 0
    worksheet.sheet_properties.pageSetUpPr.fitToPage = True
    worksheet.print_title_rows = f"1:{header_row}"

    if questions:
        table = Table(
            displayName="DSAQuestions",
            ref=f"A{header_row}:J{header_row + len(questions)}",
        )
        table.tableStyleInfo = TableStyleInfo(
            name="TableStyleMedium2",
            showFirstColumn=False,
            showLastColumn=False,
            showRowStripes=True,
            showColumnStripes=False,
        )
        worksheet.add_table(table)

    output = BytesIO()
    workbook.save(output)
    output.seek(0)

    export_date = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    return Response(
        content=output.getvalue(),
        media_type=(
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        ),
        headers={
            "Content-Disposition": (
                f'attachment; filename="study-planner-questions-{export_date}.xlsx"'
            )
        },
    )
