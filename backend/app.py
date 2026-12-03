from flask import Flask, jsonify
from config import Config
from extensions import jwt, cors
import mongoengine as me

def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)

    # Connect to MongoDB
    me.connect(
        db=app.config["MONGODB_SETTINGS"]["db"],
        host=app.config["MONGODB_SETTINGS"]["host"]
    )

    # Initialize extensions
    jwt.init_app(app)
    cors.init_app(app, resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}})

    # Import models
    from database import models

    # Register blueprints
    from routes.auth import auth_bp
    from routes.exams import exams_bp
    from routes.attempts import attempts_bp

    app.register_blueprint(auth_bp, url_prefix="/api/auth")
    app.register_blueprint(exams_bp, url_prefix="/api/exams")
    app.register_blueprint(attempts_bp, url_prefix="/api/attempts")

    @app.route("/api/health")
    def health():
        return jsonify({
            "status": "ok",
            "message": "ExamPro backend is alive",
            "database": "mongodb",
            "version": "0.2.0"
        })

    return app


if __name__ == "__main__":
    app = create_app()
    app.run(debug=True, host="0.0.0.0", port=5000)