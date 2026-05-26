import csv
from collections import defaultdict
from pathlib import Path

_BASE_DIR = Path(__file__).resolve().parent.parent
_GATE_CSV = _BASE_DIR / "datasets" / "final_csv_for_gate.csv"
_agg_cache = None


def _safe_float(value, default=0.0):
    try:
        number = float(value)
    except (TypeError, ValueError):
        return default
    if number != number or number in (float("inf"), float("-inf")):
        return default
    return number


def _mean(values):
    if not values:
        return 0.0
    return sum(values) / len(values)


def _load_gate_agg():
    global _agg_cache
    if _agg_cache is not None:
        return _agg_cache

    groups = defaultdict(
        lambda: {"Questions": [], "Time_required": [], "Priority": []}
    )

    with open(_GATE_CSV, newline="", encoding="utf-8") as handle:
        for row in csv.DictReader(handle):
            key = (row["Subject"], row["Chapter"])
            groups[key]["Questions"].append(_safe_float(row.get("Questions")))
            groups[key]["Time_required"].append(_safe_float(row.get("Time_required")))
            groups[key]["Priority"].append(_safe_float(row.get("Priority")))

    time_values = [
        _mean(values["Time_required"])
        for values in groups.values()
        if values["Time_required"]
    ]
    time_fallback = _mean(time_values)

    aggregated = []
    for (subject, chapter), values in groups.items():
        time_required = _mean(values["Time_required"]) or time_fallback
        aggregated.append(
            {
                "Subject": subject,
                "Chapter": chapter,
                "Total_Questions": _mean(values["Questions"]),
                "Total_time_required": time_required,
                "Priority": _mean(values["Priority"]),
            }
        )

    _agg_cache = aggregated
    return aggregated


def knapsack_optimize(items, time_limit):
    n = len(items)
    capacity = int(time_limit)

    if n == 0 or capacity <= 0:
        return []

    dp = [[0.0] * (capacity + 1) for _ in range(n + 1)]
    weights = [int(item["Total_time_required"]) for item in items]
    values = [item["Score"] for item in items]

    for i in range(1, n + 1):
        weight = weights[i - 1]
        value = values[i - 1]
        for w in range(capacity + 1):
            if weight <= w:
                dp[i][w] = max(dp[i - 1][w], dp[i - 1][w - weight] + value)
            else:
                dp[i][w] = dp[i - 1][w]

    selected = []
    w = capacity
    for i in range(n, 0, -1):
        if dp[i][w] != dp[i - 1][w]:
            selected.append(items[i - 1])
            w -= weights[i - 1]

    return selected


def scale_plan(plan, max_q, max_m):
    total_q = sum(item["Q_High"] for item in plan)
    total_m = sum(item["Marks_High"] for item in plan)

    if total_q <= 0 or total_m <= 0:
        return plan

    scale = min(max_q / total_q, max_m / total_m)

    for item in plan:
        item["Q_High"] = max(0, item["Q_High"] * scale)
        item["Marks_High"] = max(0, item["Marks_High"] * scale)

    return plan


def clean_values(plan):
    for item in plan:
        item["Q_High"] = max(0, int(round(item["Q_High"])))
        item["Marks_High"] = max(0, int(round(item["Marks_High"])))
    return plan


def add_ranges(plan):
    for item in plan:
        q = item["Q_High"]
        m = item["Marks_High"]

        item["Q_Low"] = max(0, q - 1)
        item["Q_High"] = q

        item["Marks_Low"] = max(0, m - 1)
        item["Marks_High"] = m

    return plan


def generate_gate_plan(days, hours):
    total_time = days * hours
    rows = [dict(row) for row in _load_gate_agg()]

    total_q_sum = sum(row["Total_Questions"] for row in rows)
    total_q = 65

    for row in rows:
        if total_q_sum == 0:
            row["Q_High"] = 0
        else:
            row["Q_High"] = max(0, (row["Total_Questions"] / total_q_sum) * total_q)

        row["Marks_High"] = max(0, row["Q_High"] * 1.5)
        row["Score"] = max(
            0,
            (row["Priority"] * row["Q_High"]) / (row["Total_time_required"] + 1),
        )

    core_rows = [row for row in rows if row["Subject"] != "General Aptitude"]
    apt_rows = [row for row in rows if row["Subject"] == "General Aptitude"]

    core_time = total_time * 0.85
    apt_time = total_time * 0.15

    core_plan = knapsack_optimize(core_rows, core_time)
    apt_plan = knapsack_optimize(apt_rows, apt_time)

    core_plan = scale_plan(core_plan, 55, 85)
    apt_plan = scale_plan(apt_plan, 10, 15)

    core_plan = clean_values(core_plan)
    apt_plan = clean_values(apt_plan)

    core_plan = add_ranges(core_plan)
    apt_plan = add_ranges(apt_plan)

    core_plan = sorted(core_plan, key=lambda item: item["Score"], reverse=True)
    apt_plan = sorted(apt_plan, key=lambda item: item["Score"], reverse=True)

    return {
        "Core CS": core_plan,
        "Aptitude": apt_plan,
        "days": days,
        "hours": hours,
    }
