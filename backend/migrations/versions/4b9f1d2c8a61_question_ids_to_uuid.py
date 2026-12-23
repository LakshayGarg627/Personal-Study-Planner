"""convert question ids to database-generated UUIDs

Revision ID: 4b9f1d2c8a61
Revises: e051ecbb7a5e
Create Date: 2026-12-23
"""
from alembic import op

revision = "4b9f1d2c8a61"
down_revision = "e051ecbb7a5e"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TABLE questions ALTER COLUMN id DROP DEFAULT")
    op.execute("DROP INDEX IF EXISTS ix_questions_id")
    op.execute(
        "ALTER TABLE questions ALTER COLUMN id TYPE UUID USING gen_random_uuid()"
    )
    op.execute("DROP SEQUENCE IF EXISTS questions_id_seq")
    op.execute(
        "ALTER TABLE questions ALTER COLUMN id SET DEFAULT gen_random_uuid()"
    )


def downgrade() -> None:
    op.execute("ALTER TABLE questions ALTER COLUMN id DROP DEFAULT")
    op.execute("ALTER TABLE questions ADD COLUMN id_integer INTEGER")
    op.execute(
        "WITH numbered AS ("
        "SELECT id, row_number() OVER (ORDER BY id) AS n FROM questions) "
        "UPDATE questions q SET id_integer = numbered.n "
        "FROM numbered WHERE q.id = numbered.id"
    )
    op.drop_constraint("questions_pkey", "questions", type_="primary")
    op.drop_column("questions", "id")
    op.alter_column("questions", "id_integer", new_column_name="id")
    op.alter_column("questions", "id", nullable=False)
    op.create_primary_key("questions_pkey", "questions", ["id"])
    op.execute("CREATE SEQUENCE questions_id_seq OWNED BY questions.id")
    op.execute(
        "ALTER TABLE questions ALTER COLUMN id SET DEFAULT "
        "nextval('questions_id_seq'::regclass)"
    )
