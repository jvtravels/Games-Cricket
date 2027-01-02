"""LOCAL DEVELOPMENT ONLY: run the API with a locally signed-token verifier.

  ENVIRONMENT=local DATABASE_URL=postgresql+psycopg://... python -m dev.server [--port 8000]

Refuses to start unless ENVIRONMENT is local/test. Runs migrations first."""
import argparse
import sys

import uvicorn
from alembic.config import Config

from alembic import command
from app.config import settings
from app.main import create_app
from app.security import Verifier
from dev.devkeys import AUD, ISS, private_key


class _LocalResolver:
    def signing_key(self, token: str) -> object:
        return private_key().public_key()


def main() -> None:
    if settings.environment not in ("local", "test"):
        sys.exit("dev.server refuses to run outside ENVIRONMENT=local|test")
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8000)
    ap.add_argument("--host", default="127.0.0.1")
    ap.add_argument("--no-migrate", action="store_true")
    a = ap.parse_args()
    if not a.no_migrate:
        command.upgrade(Config("alembic.ini"), "head")
    app = create_app(verifier=Verifier(_LocalResolver(), ISS, AUD))  # type: ignore[arg-type]
    uvicorn.run(app, host=a.host, port=a.port, log_level="info")


if __name__ == "__main__":
    main()
