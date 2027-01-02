import os

from sqlalchemy import create_engine

from alembic import context
from app.config import settings

url = os.environ.get("BOUNDARY_MIGRATION_URL") or settings.database_url


def run() -> None:
    engine = create_engine(url)
    with engine.connect() as conn:
        context.configure(connection=conn, target_metadata=None)
        with context.begin_transaction():
            context.run_migrations()


run()
