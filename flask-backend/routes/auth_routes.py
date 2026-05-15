"""
authentication endpoints:
  POST /api/auth/register  - create a new user
  POST /api/auth/login     - exchange username+password for a jwt
  POST /api/auth/logout    - invalidate client-side token and log activity
  GET  /api/auth/me        - who am i
"""

from datetime import datetime, timezone

from flask import Blueprint, g, jsonify, request
from pymongo.errors import DuplicateKeyError

from auth import hash_password, issue_token, token_required, verify_password
from db import db_ready, users
from utils.activity import log_activity


auth_bp = Blueprint("auth", __name__)


def _user_public(user) -> dict:
    return {
        "id": str(user["_id"]),
        "username": user["username"],
        "email": user.get("email", ""),
        "role": user.get("role", "user"),
        "created_at": user.get("created_at"),
        "last_login_at": user.get("last_login_at"),
    }


def _validate_credentials(data, require_email: bool = False):
    errors = []
    username = str(data.get("username", "")).strip()
    password = str(data.get("password", ""))
    email = str(data.get("email", "")).strip()

    if len(username) < 3 or len(username) > 30:
        errors.append("username must be between 3 and 30 characters")
    if not username.replace("_", "").replace("-", "").isalnum():
        errors.append("username may only contain letters, numbers, hyphens and underscores")
    if len(password) < 6:
        errors.append("password must be at least 6 characters")
    if require_email and ("@" not in email or "." not in email):
        errors.append("a valid email address is required")

    return errors, username, password, email


@auth_bp.route("/register", methods=["POST"])
def register():
    if not db_ready():
        return jsonify({"error": "database is unavailable - please start mongodb"}), 503

    data = request.get_json(silent=True) or {}
    errors, username, password, email = _validate_credentials(data, require_email=True)
    if errors:
        return jsonify({"error": "; ".join(errors)}), 400

    doc = {
        "username": username,
        "email": email,
        "password_hash": hash_password(password),
        "role": "user",
        "created_at": datetime.now(timezone.utc).isoformat(),
    }

    try:
        result = users().insert_one(doc)
    except DuplicateKeyError:
        return jsonify({"error": "username or email is already taken"}), 409

    doc["_id"] = result.inserted_id
    log_activity("register", entity="user", entity_id=result.inserted_id, user=doc)

    token = issue_token(str(result.inserted_id), username, "user")
    return jsonify({"token": token, "user": _user_public(doc)}), 201


@auth_bp.route("/login", methods=["POST"])
def login():
    if not db_ready():
        return jsonify({"error": "database is unavailable - please start mongodb"}), 503

    data = request.get_json(silent=True) or {}
    username = str(data.get("username", "")).strip()
    password = str(data.get("password", ""))

    if not username or not password:
        return jsonify({"error": "username and password are required"}), 400

    user = users().find_one({"username": username})
    if not user or not verify_password(password, user.get("password_hash", "")):
        return jsonify({"error": "invalid username or password"}), 401

    # stamp the last login so admins can see who has signed in recently.
    # we update both the database and the in-memory user dict so the response
    # returned to the client reflects the timestamp we just wrote.
    now_iso = datetime.now(timezone.utc).isoformat()
    users().update_one({"_id": user["_id"]}, {"$set": {"last_login_at": now_iso}})
    user["last_login_at"] = now_iso

    log_activity("login", entity="user", entity_id=user["_id"], user=user)

    token = issue_token(str(user["_id"]), user["username"], user.get("role", "user"))
    return jsonify({"token": token, "user": _user_public(user)})


@auth_bp.route("/logout", methods=["POST"])
@token_required
def logout():
    log_activity("logout", entity="user", entity_id=g.current_user["_id"])
    return jsonify({"message": "logged out"})


@auth_bp.route("/me", methods=["GET"])
@token_required
def me():
    return jsonify({"user": _user_public(g.current_user)})
