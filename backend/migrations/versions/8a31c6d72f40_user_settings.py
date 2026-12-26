"""add saved planner preferences to users"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "8a31c6d72f40"
down_revision = "c5a10e82b634"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column(
            "week_start_day",
            sa.String(length=10),
            server_default="monday",
            nullable=False,
        ),
    )
    op.add_column(
        "users",
        sa.Column(
            "review_intervals",
            postgresql.JSONB(),
            server_default=sa.text("'[1, 3, 7, 14]'::jsonb"),
            nullable=False,
        ),
    )


def downgrade() -> None:
    op.drop_column("users", "review_intervals")
    op.drop_column("users", "week_start_day")
