import csv
from pathlib import Path

_BASE_DIR = Path(__file__).resolve().parent.parent
_NDA_CSV = _BASE_DIR / "datasets" / "final_csv_for_nda.csv"
_rows_cache = None


def _safe_float(value, default=0.0):
    try:
        number = float(value)
    except (TypeError, ValueError):
        return default
    if number != number or number in (float("inf"), float("-inf")):
        return default
    return number


def _load_nda_rows():
    global _rows_cache
    if _rows_cache is not None:
        return _rows_cache

    rows = []
    with open(_NDA_CSV, newline="", encoding="utf-8") as handle:
        for row in csv.DictReader(handle):
            rows.append(
                {
                    "Subject": row["Subject"],
                    "Chapter": row["Chapter"],
                    "Avg Importance": _safe_float(row.get("Avg Importance")),
                    "Avg Priority": _safe_float(row.get("Avg Priority")),
                    "Avg_Question(past-10-year)": _safe_float(
                        row.get("Avg_Question(past-10-year)")
                    ),
                    "Total_time_required": _safe_float(
                        row.get("Total_time_required")
                    ),
                }
            )

    time_values = [row["Total_time_required"] for row in rows if row["Total_time_required"]]
    time_fallback = sum(time_values) / len(time_values) if time_values else 0.0

    for row in rows:
        if not row["Total_time_required"]:
            row["Total_time_required"] = time_fallback

    _rows_cache = rows
    return rows


def add_marks(rows):
    enriched = []
    for row in rows:
        item = dict(row)
        per_exam_q = item["Avg_Question(past-10-year)"] / 2
        item["Per_Exam_Q"] = per_exam_q
        item["Q_Low"] = int(per_exam_q)
        item["Q_High"] = item["Q_Low"] + 1

        if item["Subject"] == "Maths":
            item["Marks_Low"] = item["Q_Low"] * 2.5
            item["Marks_High"] = item["Q_High"] * 2.5
        else:
            item["Marks_Low"] = item["Q_Low"] * 4
            item["Marks_High"] = item["Q_High"] * 4

        enriched.append(item)
    return enriched


def knapsack(rows, max_time):
    n = len(rows)
    capacity = int(max_time)

    if n == 0 or capacity <= 0:
        return []

    dp = [[0.0] * (capacity + 1) for _ in range(n + 1)]

    for i in range(1, n + 1):
        time_cost = int(rows[i - 1]["Total_time_required"])
        marks = rows[i - 1]["Marks_High"]
        for t in range(capacity + 1):
            if time_cost <= t:
                dp[i][t] = max(dp[i - 1][t], dp[i - 1][t - time_cost] + marks)
            else:
                dp[i][t] = dp[i - 1][t]

    result = []
    t = capacity
    for i in range(n, 0, -1):
        if dp[i][t] != dp[i - 1][t]:
            result.append(rows[i - 1])
            t -= int(rows[i - 1]["Total_time_required"])

    return result


def generate_nda_plan(days, hours):
    total_time = days * hours
    all_rows = _load_nda_rows()

    maths_rows = add_marks([row for row in all_rows if row["Subject"] == "Maths"])
    gat_rows = add_marks([row for row in all_rows if row["Subject"] == "GAT"])

    maths_score = sum(row["Marks_High"] for row in maths_rows)
    gat_score = sum(row["Marks_High"] for row in gat_rows)
    score_total = maths_score + gat_score

    if score_total <= 0:
        maths_time = total_time / 2
        gat_time = total_time / 2
    else:
        maths_time = total_time * (maths_score / score_total)
        gat_time = total_time * (gat_score / score_total)

    maths_plan = knapsack(maths_rows, maths_time)
    gat_plan = knapsack(gat_rows, gat_time)

    return {
        "Maths": sorted(maths_plan, key=lambda item: item["Marks_High"], reverse=True),
        "GAT": sorted(gat_plan, key=lambda item: item["Marks_High"], reverse=True),
        "days": days,
        "hours": hours,
    }
