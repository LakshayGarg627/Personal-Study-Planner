"""add per-user topic guidance"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision = "e9a6c14b2f70"
down_revision = "d4e85b1c9a20"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "topic_guides",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            server_default=sa.text("gen_random_uuid()"),
            nullable=False,
        ),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("topic", sa.String(length=100), nullable=False),
        sa.Column(
            "how_to_spot",
            sa.Text(),
            server_default=sa.text("''"),
            nullable=False,
        ),
        sa.Column(
            "key_idea",
            sa.Text(),
            server_default=sa.text("''"),
            nullable=False,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "topic", name="uq_topic_guides_user_topic"),
    )
    op.create_index("ix_topic_guides_user_id", "topic_guides", ["user_id"])


def downgrade() -> None:
    op.drop_index("ix_topic_guides_user_id", table_name="topic_guides")
    op.drop_table("topic_guides")
