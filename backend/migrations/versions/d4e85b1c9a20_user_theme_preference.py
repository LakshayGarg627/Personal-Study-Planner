"""add user theme preference"""

from alembic import op
import sqlalchemy as sa


revision = "d4e85b1c9a20"
down_revision = "c2f91a7b4d60"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column(
            "theme",
            sa.String(length=5),
            server_default="light",
            nullable=False,
        ),
    )


def downgrade() -> None:
    op.drop_column("users", "theme")
