"""
admin-only activity log endpoint with filtering and pagination.

GET /api/activities?user_id=&action=&from=&to=&limit=&offset=
"""

from flask import Blueprint, jsonify, request

from auth import admin_required
from db import activities, db_ready
from utils.activity import activity_to_dict


activity_bp = Blueprint("activities", __name__)


@activity_bp.route("", methods=["GET"])
@admin_required
def list_activities():
    if not db_ready():
        return jsonify({"error": "database is unavailable"}), 503

    query = {}

    user_id = request.args.get("user_id", "").strip()
    if user_id:
        query["user_id"] = user_id

    action = request.args.get("action", "").strip()
    if action:
        query["action"] = action

    ts = {}
    if request.args.get("from", "").strip():
        ts["$gte"] = request.args.get("from").strip()
    if request.args.get("to", "").strip():
        ts["$lte"] = request.args.get("to").strip()
    if ts:
        query["timestamp"] = ts

    try:
        limit = max(1, min(500, int(request.args.get("limit", "100"))))
        offset = max(0, int(request.args.get("offset", "0")))
    except ValueError:
        return jsonify({"error": "limit and offset must be integers"}), 400

    total = activities().count_documents(query)
    cursor = (activities().find(query)
              .sort("timestamp", -1)
              .skip(offset)
              .limit(limit))

    return jsonify({
        "total": total,
        "limit": limit,
        "offset": offset,
        "items": [activity_to_dict(d) for d in cursor],
    })
