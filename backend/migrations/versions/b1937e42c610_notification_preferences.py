"""add reminder preferences"""

from alembic import op
import sqlalchemy as sa

revision = "b1937e42c610"
down_revision = "8a31c6d72f40"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column(
            "review_reminders_enabled",
            sa.Boolean(),
            server_default=sa.text("true"),
            nullable=False,
        ),
    )
    op.add_column(
        "users",
        sa.Column(
            "planner_reminders_enabled",
            sa.Boolean(),
            server_default=sa.text("true"),
            nullable=False,
        ),
    )
    op.add_column(
        "users",
        sa.Column(
            "planner_reminder_minutes",
            sa.Integer(),
            server_default=sa.text("30"),
            nullable=False,
        ),
    )


def downgrade() -> None:
    op.drop_column("users", "planner_reminder_minutes")
    op.drop_column("users", "planner_reminders_enabled")
    op.drop_column("users", "review_reminders_enabled")