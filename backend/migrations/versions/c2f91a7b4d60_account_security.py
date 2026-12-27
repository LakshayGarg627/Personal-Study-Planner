"""add auth version for session revocation"""

from alembic import op
import sqlalchemy as sa

revision = "c2f91a7b4d60"
down_revision = "b1937e42c610"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column(
            "auth_version",
            sa.Integer(),
            server_default=sa.text("0"),
            nullable=False,
        ),
    )


def downgrade() -> None:
    op.drop_column("users", "auth_version")