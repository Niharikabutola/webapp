from flask import Blueprint, request, jsonify
from services.gate_service import generate_gate_plan
from services.nda_service import generate_nda_plan

planner_bp = Blueprint("planner", __name__)


def _make_json_safe(data):
    """Convert numpy/pandas types so Flask jsonify works."""
    import math

    if isinstance(data, dict):
        return {k: _make_json_safe(v) for k, v in data.items()}
    if isinstance(data, list):
        return [_make_json_safe(v) for v in data]
    if isinstance(data, float):
        if math.isnan(data) or math.isinf(data):
            return 0
        return data

    type_name = type(data).__name__
    if type_name in ("int64", "int32", "int"):
        return int(data)
    if type_name in ("float64", "float32", "float"):
        value = float(data)
        if math.isnan(value) or math.isinf(value):
            return 0
        return value

    return data


@planner_bp.route("/plan", methods=["POST"])
def plan():
    data = request.get_json(silent=True) or request.json or {}

    exam = data.get("exam")
    days = int(data.get("days") or 0)
    hours = int(data.get("hours") or 0)

    if not exam:
        return jsonify({"error": "Exam type is required"}), 400
    if days <= 0 or hours <= 0:
        return jsonify({"error": "Enter valid days and hours"}), 400

    if exam == "GATE":
        result = generate_gate_plan(days, hours)
        return jsonify(_make_json_safe(result))

    if exam == "NDA":
        result = generate_nda_plan(days, hours)
        return jsonify(_make_json_safe(result))

    return jsonify({"error": "Invalid exam. Use GATE or NDA."}), 400
