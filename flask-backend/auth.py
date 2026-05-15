"""
password hashing (bcrypt + pepper) and json web token handling.

password storage uses a two-layer defence:
  1. bcrypt supplies a per-user salt embedded in the hash itself, defeating
     rainbow-table attacks against the stored hashes.
  2. a server-side pepper (PEPPER_SECRET) is concatenated with the password
     before hashing. the pepper never enters the database, so a leaked
     users collection alone is not enough to crack passwords offline.

jwt payloads carry two custom claims beyond the standard sub, exp, iat:
  _n : a random nonce, 16 hex chars, new on every token issue
  _s : hmac-sha256(PEPPER_SECRET, _n) as hex
the nonce makes each token look different on the wire; _s binds the nonce to
the server pepper for this deployment.
"""

import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone
from functools import wraps

import bcrypt
import jwt
from bson import ObjectId
from bson.errors import InvalidId
from flask import g, jsonify, request

from config import (
    JWT_ALGORITHM,
    JWT_EXPIRES_MIN,
    JWT_SECRET,
    PEPPER_SECRET,
)
from db import users


def hash_password(plain: str) -> str:
    """bcrypt-hash a peppered password. returns a utf-8 string for db storage."""
    seasoned = (plain + PEPPER_SECRET).encode("utf-8")
    return bcrypt.hashpw(seasoned, bcrypt.gensalt(12)).decode("utf-8")


def verify_password(plain: str, stored_hash: str) -> bool:
    if not plain or not stored_hash:
        return False
    seasoned = (plain + PEPPER_SECRET).encode("utf-8")
    try:
        return bcrypt.checkpw(seasoned, stored_hash.encode("utf-8"))
    except (ValueError, TypeError):
        return False


def _nonce_signature(nonce: str) -> str:
    return hmac.new(
        PEPPER_SECRET.encode("utf-8"),
        nonce.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def issue_token(user_id: str, username: str, role: str) -> str:
    now = datetime.now(timezone.utc)
    nonce = secrets.token_hex(8)
    payload = {
        "sub": user_id,
        "usr": username,
        "rol": role,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=JWT_EXPIRES_MIN)).timestamp()),
        "_n": nonce,
        "_s": _nonce_signature(nonce),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def decode_token(token: str):
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.PyJWTError:
        return None


def _extract_token():
    header = request.headers.get("Authorization", "")
    if header.startswith("Bearer "):
        return header[7:].strip()
    return None


def _load_user(user_id: str):
    col = users()
    if col is None:
        return None
    try:
        oid = ObjectId(user_id)
    except InvalidId:
        return None
    return col.find_one({"_id": oid})


def token_required(view):
    """attaches the authenticated user to flask's g before the view runs."""
    @wraps(view)
    def wrapper(*args, **kwargs):
        token = _extract_token()
        if not token:
            return jsonify({"error": "authentication required"}), 401
        payload = decode_token(token)
        if not payload:
            return jsonify({"error": "invalid or expired token"}), 401
        user = _load_user(payload.get("sub", ""))
        if not user:
            return jsonify({"error": "user no longer exists"}), 401
        g.current_user = user
        g.token_payload = payload
        return view(*args, **kwargs)
    return wrapper


def admin_required(view):
    @wraps(view)
    @token_required
    def wrapper(*args, **kwargs):
        if g.current_user.get("role") != "admin":
            return jsonify({"error": "administrator access required"}), 403
        return view(*args, **kwargs)
    return wrapper
