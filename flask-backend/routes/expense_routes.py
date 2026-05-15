"""
expense crud endpoints, scoped to the authenticated user.

GET    /api/expenses           - list (supports q=, category=, sort=)
POST   /api/expenses           - create
PUT    /api/expenses/<id>      - update
DELETE /api/expenses/<id>      - delete

live-search behaviour: the q= parameter is a case-insensitive regex applied to
title, category, and description. no extra round-trip is needed - a single
mongodb query returns the filtered set on every keystroke from the client.
"""

import re
from datetime import datetime, timezone

from bson import ObjectId
from bson.errors import InvalidId
from flask import Blueprint, g, jsonify, request
from pymongo import ASCENDING, DESCENDING

from auth import token_required
from db import db_ready, expenses
from utils.activity import log_activity


expense_bp = Blueprint("expenses", __name__)


def doc_to_dict(doc: dict) -> dict:
    return {
        "id": str(doc["_id"]),
        "user_id": doc.get("user_id"),
        "title": doc.get("title", ""),
        "category": doc.get("category", ""),
        "amount": doc.get("amount", 0),
        "date": doc.get("date", ""),
        "description": doc.get("description", ""),
        "created_at": doc.get("created_at"),
        "updated_at": doc.get("updated_at"),
    }


def _validate(data: dict):
    errors = []
    if not str(data.get("title", "")).strip():
        errors.append("title is required")
    if not str(data.get("category", "")).strip():
        errors.append("category is required")
    date_str = str(data.get("date", "")).strip()
    if not date_str:
        errors.append("date is required")
    elif not re.match(r"^\d{4}-\d{2}-\d{2}$", date_str):
        errors.append("date must be in yyyy-mm-dd format")
    try:
        amount = float(data.get("amount", 0))
        if amount <= 0:
            errors.append("amount must be greater than zero")
    except (TypeError, ValueError):
        errors.append("amount must be a valid number")
    return errors


def _scope_query(admin_override: bool = False) -> dict:
    """regular users see their own expenses only. admins can pass ?user_id=
    to view any user's expenses; otherwise they still default to their own."""
    user = g.current_user
    requested = request.args.get("user_id")
    if user.get("role") == "admin" and admin_override and requested:
        return {"user_id": requested}
    return {"user_id": str(user["_id"])}


@expense_bp.route("", methods=["GET"])
@token_required
def list_expenses():
    if not db_ready():
        return jsonify({"error": "database is unavailable"}), 503

    query = _scope_query(admin_override=True)

    category = request.args.get("category", "").strip()
    if category and category.lower() != "all":
        query["category"] = category

    q = request.args.get("q", "").strip()
    if q:
        # escape regex metacharacters so a user typing '.' or '*' searches literals
        pattern = re.escape(q)
        query["$or"] = [
            {"title": {"$regex": pattern, "$options": "i"}},
            {"category": {"$regex": pattern, "$options": "i"}},
            {"description": {"$regex": pattern, "$options": "i"}},
        ]

    sort_key = request.args.get("sort", "date_desc")
    sort_map = {
        "date_desc": [("date", DESCENDING)],
        "date_asc": [("date", ASCENDING)],
        "amount_desc": [("amount", DESCENDING)],
        "amount_asc": [("amount", ASCENDING)],
        "title_asc": [("title", ASCENDING)],
    }
    sort_spec = sort_map.get(sort_key, sort_map["date_desc"])

    docs = list(expenses().find(query).sort(sort_spec))
    return jsonify([doc_to_dict(d) for d in docs])


@expense_bp.route("", methods=["POST"])
@token_required
def create_expense():
    if not db_ready():
        return jsonify({"error": "database is unavailable"}), 503

    data = request.get_json(silent=True) or {}
    errors = _validate(data)
    if errors:
        return jsonify({"error": "; ".join(errors)}), 400

    now = datetime.now(timezone.utc).isoformat()
    doc = {
        "user_id": str(g.current_user["_id"]),
        "title": str(data["title"]).strip(),
        "category": str(data["category"]).strip(),
        "amount": float(data["amount"]),
        "date": str(data["date"]).strip(),
        "description": str(data.get("description", "")).strip(),
        "created_at": now,
        "updated_at": now,
    }
    result = expenses().insert_one(doc)
    doc["_id"] = result.inserted_id
    log_activity("create_expense", entity="expense", entity_id=result.inserted_id,
                 details=doc["title"])
    return jsonify(doc_to_dict(doc)), 201


def _owned_expense(expense_id: str):
    try:
        oid = ObjectId(expense_id)
    except InvalidId:
        return None, (jsonify({"error": "invalid expense id"}), 400)

    query = {"_id": oid}
    # admins may touch any expense; regular users only their own
    if g.current_user.get("role") != "admin":
        query["user_id"] = str(g.current_user["_id"])

    doc = expenses().find_one(query)
    if not doc:
        return None, (jsonify({"error": "expense not found"}), 404)
    return doc, None


@expense_bp.route("/<expense_id>", methods=["PUT"])
@token_required
def update_expense(expense_id: str):
    if not db_ready():
        return jsonify({"error": "database is unavailable"}), 503

    existing, err = _owned_expense(expense_id)
    if err:
        return err

    data = request.get_json(silent=True) or {}
    errors = _validate(data)
    if errors:
        return jsonify({"error": "; ".join(errors)}), 400

    update_doc = {
        "title": str(data["title"]).strip(),
        "category": str(data["category"]).strip(),
        "amount": float(data["amount"]),
        "date": str(data["date"]).strip(),
        "description": str(data.get("description", "")).strip(),
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    expenses().update_one({"_id": existing["_id"]}, {"$set": update_doc})
    log_activity("update_expense", entity="expense", entity_id=existing["_id"],
                 details=update_doc["title"])
    refreshed = expenses().find_one({"_id": existing["_id"]})
    return jsonify(doc_to_dict(refreshed))


@expense_bp.route("/<expense_id>", methods=["DELETE"])
@token_required
def delete_expense(expense_id: str):
    if not db_ready():
        return jsonify({"error": "database is unavailable"}), 503

    existing, err = _owned_expense(expense_id)
    if err:
        return err

    expenses().delete_one({"_id": existing["_id"]})
    log_activity("delete_expense", entity="expense", entity_id=existing["_id"],
                 details=existing.get("title", ""))
    return jsonify({"message": "expense deleted"})
