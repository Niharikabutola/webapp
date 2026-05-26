from flask import Blueprint, request, jsonify
from services.quiz_service import generate_quiz

quiz_bp = Blueprint("quiz", __name__)

@quiz_bp.route("/quiz", methods=["POST"])
def create_quiz():
    data = request.get_json()

    topic = data.get("topic")
    num_questions = data.get("num_questions", 5)
    difficulty = data.get("difficulty", "medium")

    if not topic:
        return jsonify({"error": "Topic is required"}), 400

    result = generate_quiz(topic, num_questions, difficulty)

    return jsonify(result)