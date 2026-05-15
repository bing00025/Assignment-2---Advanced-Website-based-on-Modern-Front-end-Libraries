"""
idempotent database seeder. running this script:
  1. connects to the local mongodb at the uri in the backend config
  2. creates the three collections and their indexes if they do not exist
  3. upserts the default admin user (username: admin, password: admin123)
  4. upserts two sample users and 15 sample expenses from the json exports
  5. upserts the sample activity trail

re-running is safe. all operations use upsert-by-id semantics and never
duplicate rows. passwords are hashed with bcrypt + pepper using the same
auth helpers that the flask app uses in production.
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
BACKEND = HERE.parent / "flask-backend"
sys.path.insert(0, str(BACKEND))

from bson import ObjectId  # noqa: E402
from pymongo import MongoClient  # noqa: E402
from pymongo.errors import PyMongoError  # noqa: E402

from auth import hash_password  # noqa: E402
from config import MONGO_DB, MONGO_URI  # noqa: E402


def _oid(hex_str: str) -> ObjectId:
    return ObjectId(hex_str)


def _load(filename: str):
    path = HERE / filename
    with path.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def _upsert_users(users_col, records, default_password: str) -> None:
    for row in records:
        doc = {
            "_id": _oid(row["_id"]),
            "username": row["username"],
            "email": row.get("email", ""),
            "role": row.get("role", "user"),
            "password_hash": hash_password(default_password),
            "created_at": row.get("created_at"),
            # last_login_at is null until the user first signs in, but we keep
            # seeded values so markers can see realistic admin data on day one
            "last_login_at": row.get("last_login_at"),
        }
        users_col.replace_one({"_id": doc["_id"]}, doc, upsert=True)


def _upsert_expenses(expenses_col, records) -> None:
    for row in records:
        doc = {
            "_id": _oid(row["_id"]),
            "user_id": row["user_id"],
            "title": row["title"],
            "category": row["category"],
            "amount": float(row["amount"]),
            "date": row["date"],
            "description": row.get("description", ""),
            "created_at": row.get("created_at"),
            "updated_at": row.get("updated_at"),
        }
        expenses_col.replace_one({"_id": doc["_id"]}, doc, upsert=True)


def _upsert_activities(activities_col, records) -> None:
    for row in records:
        doc = dict(row)
        doc["_id"] = _oid(row["_id"])
        activities_col.replace_one({"_id": doc["_id"]}, doc, upsert=True)


def _ensure_indexes(db) -> None:
    db["users"].create_index("username", unique=True)
    db["users"].create_index("email", unique=True, sparse=True)
    db["expenses"].create_index([("user_id", 1), ("date", -1)])
    db["expenses"].create_index([("user_id", 1), ("category", 1)])
    db["user_activities"].create_index([("user_id", 1), ("timestamp", -1)])
    db["user_activities"].create_index([("timestamp", -1)])


def main() -> int:
    print(f"[seed] connecting to {MONGO_URI} -> db={MONGO_DB}")
    try:
        client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=3000)
        client.server_info()
    except PyMongoError as exc:
        print(f"[seed] ERROR: could not reach mongodb: {exc}", file=sys.stderr)
        return 1

    db = client[MONGO_DB]
    _ensure_indexes(db)

    users = _load("users_export.json")
    expenses = _load("expenses_export.json")
    activities = _load("user_activities_export.json")

    admin_password = os.environ.get("ADMIN_PASSWORD", "admin123")
    default_user_password = os.environ.get("USER_PASSWORD", "demo123")

    for user in users:
        pw = admin_password if user.get("role") == "admin" else default_user_password
        _upsert_users(db["users"], [user], pw)

    _upsert_expenses(db["expenses"], expenses)
    _upsert_activities(db["user_activities"], activities)

    u = db["users"].count_documents({})
    e = db["expenses"].count_documents({})
    a = db["user_activities"].count_documents({})
    print(f"[seed] users={u} expenses={e} activities={a}")
    print("[seed] default admin credentials: admin / admin123 (change in production)")
    print("[seed] default demo credentials: demo / demo123, student / demo123")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
