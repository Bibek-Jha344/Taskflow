from alembic import command
from alembic.config import Config
from sqlalchemy import text

from app.core.config import settings
from app.db import engine

LOCK_NAME = "taskflow_schema_migration"
LOCK_TIMEOUT_SECONDS = 120


def upgrade_database() -> None:
    with engine.connect() as lock_connection:
        acquired = lock_connection.execute(
            text("SELECT GET_LOCK(:lock_name, :timeout)"),
            {"lock_name": LOCK_NAME, "timeout": LOCK_TIMEOUT_SECONDS},
        ).scalar_one()
        if acquired != 1:
            raise RuntimeError("Could not acquire the database migration lock.")
        try:
            command.upgrade(Config("alembic.ini"), "head")
        finally:
            lock_connection.execute(
                text("SELECT RELEASE_LOCK(:lock_name)"),
                {"lock_name": LOCK_NAME},
            )


if __name__ == "__main__":
    if not settings.database_url.startswith("mysql"):
        raise RuntimeError("The startup migration lock requires a MySQL database.")
    upgrade_database()
