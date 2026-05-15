"""
expense tracker - flask backend entry point.

serves a rest api on port 5000 that the react single-page application consumes.
authentication uses bcrypt + pepper for password storage and json web tokens for
session state. every mutating request is recorded in the user_activities
collection for the admin audit page.
"""

from flask import Flask, jsonify
from flask_cors import CORS

from config import CORS_ORIGINS, PORT
from db import db_ready
from routes.activity_routes import activity_bp
from routes.auth_routes import auth_bp
from routes.expense_routes import expense_bp
from routes.summary_routes import summary_bp
from routes.user_routes import user_bp


def create_app() -> Flask:
    app = Flask(__name__)

    CORS(app, resources={r"/api/*": {"origins": CORS_ORIGINS}}, supports_credentials=False)

    app.register_blueprint(auth_bp, url_prefix="/api/auth")
    app.register_blueprint(expense_bp, url_prefix="/api/expenses")
    app.register_blueprint(summary_bp, url_prefix="/api/summary")
    app.register_blueprint(user_bp, url_prefix="/api/users")
    app.register_blueprint(activity_bp, url_prefix="/api/activities")

    @app.route("/api/health", methods=["GET"])
    def health():
        return jsonify({
            "status": "ok",
            "database": "connected" if db_ready() else "unavailable",
        })

    @app.errorhandler(404)
    def not_found(_):
        return jsonify({"error": "resource not found"}), 404

    @app.errorhandler(405)
    def method_not_allowed(_):
        return jsonify({"error": "method not allowed"}), 405

    @app.errorhandler(500)
    def server_error(exc):
        return jsonify({"error": "internal server error", "detail": str(exc)}), 500

    return app


app = create_app()


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=PORT, debug=False)
