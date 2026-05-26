from flask import Blueprint, request, jsonify

quiz_bp = Blueprint("quiz", __name__)


@quiz_bp.route("/quiz", methods=["POST"])
def create_quiz():
    from services.quiz_service import generate_quiz

    data = request.get_json(silent=True) or {}

    topic = data.get("topic")
    num_questions = data.get("num_questions", 5)
    difficulty = data.get("difficulty", "medium")
    variation_key = data.get("variation_key")

    if not topic:
        return jsonify({"error": "Topic is required"}), 400

    try:
        result = generate_quiz(topic, num_questions, difficulty, variation_key)
        return jsonify(result)
    except Exception as exc:
        return jsonify({"error": str(exc)}), 500