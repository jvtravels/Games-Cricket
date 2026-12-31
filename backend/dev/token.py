"""LOCAL DEVELOPMENT ONLY: print a bearer token for a dev user.  python -m dev.token alice"""
import sys

from dev.devkeys import make_token

print(make_token(sys.argv[1] if len(sys.argv) > 1 else "dev-user"))
