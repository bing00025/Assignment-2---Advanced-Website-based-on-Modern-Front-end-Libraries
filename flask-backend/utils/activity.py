"""
user activity logger. every mutating route calls log_activity() so the admin
activity page can render a full audit trail of logins, logouts, and crud events.
"""

from datetime import datetime, timezone

from flask import g, request

from db import activities


def _client_ip() -> str:
    forwarded = request.headers.get("X-Forwarded-For", "")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.remote_addr or "unknown"


def log_activity(action: str, entity: str = None, entity_id: str = None,
                 details: str = None, user=None) -> None:
    """insert a single activity document. silently skips if the database is
    unavailable - we never want logging to break the primary request."""
    col = activities()
    if col is None:
        return

    actor = user if user is not None else getattr(g, "current_user", None)
    if actor is None:
        user_id = None
        username = "anonymous"
    else:
        user_id = str(actor.get("_id")) if actor.get("_id") is not None else None
        username = actor.get("username", "unknown")

    doc = {
        "user_id": user_id,
        "username": username,
        "action": action,
        "entity": entity,
        "entity_id": str(entity_id) if entity_id else None,
        "details": details,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "ip": _client_ip(),
    }
    try:
        col.insert_one(doc)
    except Exception:
        # logging failure must not propagate
        pass


def activity_to_dict(doc: dict) -> dict:
    return {
        "id": str(doc.get("_id")),
        "user_id": doc.get("user_id"),
        "username": doc.get("username"),
        "action": doc.get("action"),
        "entity": doc.get("entity"),
        "entity_id": doc.get("entity_id"),
        "details": doc.get("details"),
        "timestamp": doc.get("timestamp"),
        "ip": doc.get("ip"),
    }
