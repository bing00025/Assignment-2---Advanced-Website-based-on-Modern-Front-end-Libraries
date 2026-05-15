"""
dashboard aggregation. returns spend totals by category and by month for the
current user (admins may override via ?user_id=). reuses the $substr trick
from assignment 1 to extract YYYY-MM from the date string.
"""

from flask import Blueprint, g, jsonify, request

from auth import token_required
from db import db_ready, expenses


summary_bp = Blueprint("summary", __name__)


@summary_bp.route("", methods=["GET"])
@token_required
def get_summary():
    if not db_ready():
        return jsonify({"error": "database is unavailable"}), 503

    user = g.current_user
    requested = request.args.get("user_id")
    if user.get("role") == "admin" and requested:
        scope = {"user_id": requested}
    else:
        scope = {"user_id": str(user["_id"])}

    cat_pipeline = [
        {"$match": scope},
        {"$group": {
            "_id": "$category",
            "total": {"$sum": "$amount"},
            "count": {"$sum": 1},
        }},
        {"$sort": {"total": -1}},
    ]
    by_category = list(expenses().aggregate(cat_pipeline))

    month_pipeline = [
        {"$match": scope},
        {"$project": {
            "month": {"$substr": ["$date", 0, 7]},
            "amount": 1,
        }},
        {"$group": {
            "_id": "$month",
            "total": {"$sum": "$amount"},
            "count": {"$sum": 1},
        }},
        {"$sort": {"_id": 1}},
    ]
    by_month = list(expenses().aggregate(month_pipeline))

    overall_total = sum(row["total"] for row in by_category)
    overall_count = sum(row["count"] for row in by_category)

    return jsonify({
        "total": overall_total,
        "count": overall_count,
        "average": (overall_total / overall_count) if overall_count else 0,
        "by_category": [
            {
                "category": row["_id"] or "Uncategorised",
                "total": row["total"],
                "count": row["count"],
            }
            for row in by_category
        ],
        "by_month": [
            {
                "month": row["_id"] or "Unknown",
                "total": row["total"],
                "count": row["count"],
            }
            for row in by_month
        ],
    })
