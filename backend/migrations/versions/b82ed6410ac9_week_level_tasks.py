"""assign weekly tasks to a week instead of a due day"""

from alembic import op

revision = "b82ed6410ac9"
down_revision = "ab79c3d52e14"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.drop_index("ix_planner_tasks_due_date", table_name="planner_tasks")
    op.alter_column("planner_tasks", "due_date", new_column_name="week_start")
    op.create_index("ix_planner_tasks_week_start", "planner_tasks", ["week_start"])
    op.execute(
        "UPDATE planner_tasks SET week_start = date_trunc('week', week_start)::date"
    )


def downgrade() -> None:
    op.drop_index("ix_planner_tasks_week_start", table_name="planner_tasks")
    op.alter_column("planner_tasks", "week_start", new_column_name="due_date")
    op.create_index("ix_planner_tasks_due_date", "planner_tasks", ["due_date"])
