"""
mongodb client and collection accessors. indexes are created idempotently the
first time the module is imported and the connection is healthy.
"""

from pymongo import MongoClient, ASCENDING, DESCENDING
from pymongo.errors import PyMongoError

from config import MONGO_URI, MONGO_DB


_client = None
_db = None


def _connect():
    """lazy-connect to mongodb. 3-second timeout so the app fails fast if the
    database is down rather than hanging on every request."""
    global _client, _db
    if _db is not None:
        return _db
    try:
        _client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=3000)
        _client.server_info()
        _db = _client[MONGO_DB]
        _ensure_indexes(_db)
        print(f"[ok] connected to mongodb at {MONGO_URI}, db={MONGO_DB}")
        return _db
    except PyMongoError as exc:
        print(f"[warn] could not connect to mongodb: {exc}")
        _client = None
        _db = None
        return None


def _ensure_indexes(db):
    db["users"].create_index([("username", ASCENDING)], unique=True)
    db["users"].create_index([("email", ASCENDING)], unique=True, sparse=True)
    db["expenses"].create_index([("user_id", ASCENDING), ("date", DESCENDING)])
    db["expenses"].create_index([("user_id", ASCENDING), ("category", ASCENDING)])
    db["user_activities"].create_index([("user_id", ASCENDING), ("timestamp", DESCENDING)])
    db["user_activities"].create_index([("timestamp", DESCENDING)])


def get_db():
    return _connect()


def db_ready() -> bool:
    return _connect() is not None


def users():
    d = get_db()
    return d["users"] if d is not None else None


def expenses():
    d = get_db()
    return d["expenses"] if d is not None else None


def activities():
    d = get_db()
    return d["user_activities"] if d is not None else None
