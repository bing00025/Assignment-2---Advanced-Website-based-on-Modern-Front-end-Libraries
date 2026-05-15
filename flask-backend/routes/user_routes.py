"""
admin-only user management endpoints.

GET    /api/users             - list all users (no password hashes)
POST   /api/users             - create a new user (admin adds an account)
PATCH  /api/users/<id>        - toggle role, reset password, update email
DELETE /api/users/<id>        - delete user and cascade to their expenses + activities
"""

from datetime import datetime, timezone

from bson import ObjectId
from bson.errors import InvalidId
from flask import Blueprint, g, jsonify, request
from pymongo.errors import DuplicateKeyError

from auth import admin_required, hash_password
from db import activities, db_ready, expenses, users
from utils.activity import log_activity


user_bp = Blueprint("users", __name__)

# shared validation rules so /register and admin-create stay in sync
USERNAME_MIN = 3
USERNAME_MAX = 30
PASSWORD_MIN = 6


def _public(doc: dict) -> dict:
    return {
        "id": str(doc["_id"]),
        "username": doc.get("username", ""),
        "email": doc.get("email", ""),
        "role": doc.get("role", "user"),
        "created_at": doc.get("created_at"),
        "last_login_at": doc.get("last_login_at"),
    }


def _validate_new_user(data: dict) -> tuple[list[str], str, str, str, str]:
    username = str(data.get("username", "")).strip()
    password = str(data.get("password", ""))
    email = str(data.get("email", "")).strip()
    role = str(data.get("role", "user")).strip() or "user"

    errors = []
    if len(username) < USERNAME_MIN or len(username) > USERNAME_MAX:
        errors.append(
            f"username must be between {USERNAME_MIN} and {USERNAME_MAX} characters"
        )
    if not username.replace("_", "").replace("-", "").isalnum():
        errors.append(
            "username may only contain letters, numbers, hyphens and underscores"
        )
    if len(password) < PASSWORD_MIN:
        errors.append(f"password must be at least {PASSWORD_MIN} characters")
    if email and ("@" not in email or "." not in email):
        errors.append("email address is not valid")
    if role not in ("admin", "user"):
        errors.append("role must be 'admin' or 'user'")

    return errors, username, password, email, role


@user_bp.route("", methods=["GET"])
@admin_required
def list_users():
    if not db_ready():
        return jsonify({"error": "database is unavailable"}), 503

    docs = list(users().find({}).sort("created_at", 1))
    return jsonify([_public(d) for d in docs])


@user_bp.route("", methods=["POST"])
@admin_required
def create_user():
    """admin adds a new user account (with an optional admin role)."""
    if not db_ready():
        return jsonify({"error": "database is unavailable"}), 503

    data = request.get_json(silent=True) or {}
    errors, username, password, email, role = _validate_new_user(data)
    if errors:
        return jsonify({"error": "; ".join(errors)}), 400

    doc = {
        "username": username,
        "email": email,
        "password_hash": hash_password(password),
        "role": role,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "last_login_at": None,
    }

    try:
        result = users().insert_one(doc)
    except DuplicateKeyError:
        return jsonify({"error": "username or email is already taken"}), 409

    doc["_id"] = result.inserted_id
    log_activity(
        "create_user",
        entity="user",
        entity_id=result.inserted_id,
        details=f"{username} ({role})",
    )
    return jsonify(_public(doc)), 201


@user_bp.route("/<user_id>", methods=["PATCH"])
@admin_required
def update_user(user_id: str):
    if not db_ready():
        return jsonify({"error": "database is unavailable"}), 503

    try:
        oid = ObjectId(user_id)
    except InvalidId:
        return jsonify({"error": "invalid user id"}), 400

    existing = users().find_one({"_id": oid})
    if not existing:
        return jsonify({"error": "user not found"}), 404

    data = request.get_json(silent=True) or {}
    update = {}

    if "role" in data:
        role = str(data["role"]).strip()
        if role not in ("admin", "user"):
            return jsonify({"error": "role must be 'admin' or 'user'"}), 400
        # prevent an admin from demoting themselves if they are the only admin left
        if role == "user" and str(existing["_id"]) == str(g.current_user["_id"]):
            other_admins = users().count_documents({
                "role": "admin",
                "_id": {"$ne": existing["_id"]},
            })
            if other_admins == 0:
                return jsonify({"error": "cannot demote the only remaining administrator"}), 400
        update["role"] = role

    if "password" in data:
        password = str(data["password"])
        if len(password) < 6:
            return jsonify({"error": "password must be at least 6 characters"}), 400
        update["password_hash"] = hash_password(password)

    if "email" in data:
        update["email"] = str(data["email"]).strip()

    if not update:
        return jsonify({"error": "no updatable fields provided"}), 400

    users().update_one({"_id": oid}, {"$set": update})
    log_activity("update_user", entity="user", entity_id=oid,
                 details=",".join(k for k in update if k != "password_hash"))
    refreshed = users().find_one({"_id": oid})
    return jsonify(_public(refreshed))


@user_bp.route("/<user_id>", methods=["DELETE"])
@admin_required
def delete_user(user_id: str):
    if not db_ready():
        return jsonify({"error": "database is unavailable"}), 503

    try:
        oid = ObjectId(user_id)
    except InvalidId:
        return jsonify({"error": "invalid user id"}), 400

    if str(oid) == str(g.current_user["_id"]):
        return jsonify({"error": "administrators cannot delete their own account"}), 400

    existing = users().find_one({"_id": oid})
    if not existing:
        return jsonify({"error": "user not found"}), 404

    if existing.get("role") == "admin":
        other_admins = users().count_documents({
            "role": "admin",
            "_id": {"$ne": oid},
        })
        if other_admins == 0:
            return jsonify({"error": "cannot delete the only remaining administrator"}), 400

    users().delete_one({"_id": oid})
    expenses().delete_many({"user_id": str(oid)})
    activities().delete_many({"user_id": str(oid)})

    log_activity("delete_user", entity="user", entity_id=oid,
                 details=existing.get("username", ""))
    return jsonify({"message": "user and related records deleted"})
