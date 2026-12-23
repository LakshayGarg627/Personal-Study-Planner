"""add attempt history and review dates

Revision ID: 7c2e91ad4f30
Revises: 4b9f1d2c8a61
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "7c2e91ad4f30"
down_revision = "4b9f1d2c8a61"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "questions",
        sa.Column("next_review_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_table(
        "question_attempts",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            server_default=sa.text("gen_random_uuid()"),
            nullable=False,
        ),
        sa.Column("question_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column(
            "attempted_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column("outcome", sa.String(50), nullable=False),
        sa.Column("duration_minutes", sa.Integer(), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(["question_id"], ["questions.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_question_attempts_question_id", "question_attempts", ["question_id"]
    )


def downgrade() -> None:
    op.drop_index("ix_question_attempts_question_id", table_name="question_attempts")
    op.drop_table("question_attempts")
    op.drop_column("questions", "next_review_at")
