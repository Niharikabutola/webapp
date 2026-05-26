from flask import Blueprint, request, jsonify
from services.gate_service import generate_gate_plan
from services.nda_service import generate_nda_plan

planner_bp = Blueprint("planner", __name__)

@planner_bp.route("/plan", methods=["POST"])
def plan():
    data = request.json

    exam = data.get("exam")
    days = data.get("days")
    hours = data.get("hours")

    if exam == "GATE":
        return jsonify(generate_gate_plan(days, hours))

    elif exam == "NDA":
        return jsonify(generate_nda_plan(days, hours))

    else:
        return jsonify({"error": "Invalid exam"}), 400