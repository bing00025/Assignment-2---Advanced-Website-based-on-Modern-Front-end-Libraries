"""
application configuration - loaded once at import time.

we read everything from environment variables with hardcoded fallbacks so the
app runs out-of-the-box without a .env file. override any value by setting it
in flask-backend/.env or in the shell.
"""

import os
from dotenv import load_dotenv

load_dotenv()


def _env(key: str, default: str) -> str:
    return os.environ.get(key, default)


MONGO_URI = _env("MONGO_URI", "mongodb://localhost:27017/")
MONGO_DB = _env("MONGO_DB", "expense_tracker")

JWT_SECRET = _env("JWT_SECRET", "dev-secret-not-for-production")
JWT_ALGORITHM = "HS256"
JWT_EXPIRES_MIN = int(_env("JWT_EXPIRES_MIN", "720"))

# pepper is concatenated with the password before bcrypt hashing. bcrypt supplies
# the per-user salt; the pepper is a server-side secret that is never stored in
# the database, so a leaked users collection alone cannot be cracked offline
# without also compromising the application secret.
PEPPER_SECRET = _env("PEPPER_SECRET", "pepper-default-change-me")

CORS_ORIGINS = [o.strip() for o in _env(
    "CORS_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173",
).split(",") if o.strip()]

PORT = int(_env("PORT", "5000"))
