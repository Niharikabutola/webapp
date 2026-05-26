import pandas as pd
import numpy as np

# Load dataset
df_raw = pd.read_csv("datasets/final_csv_for_gate.csv")


# -------------------------------
# Knapsack
# -------------------------------
def knapsack_optimize(df_group, time_limit):
    n = len(df_group)
    W = int(time_limit)

    if n == 0 or W <= 0:
        return []

    dp = np.zeros((n + 1, W + 1))

    weights = df_group["Total_time_required"].astype(int).values
    values = df_group["Score"].values

    for i in range(1, n + 1):
        for w in range(W + 1):
            if weights[i - 1] <= w:
                dp[i][w] = max(
                    dp[i - 1][w],
                    dp[i - 1][w - weights[i - 1]] + values[i - 1]
                )
            else:
                dp[i][w] = dp[i - 1][w]

    selected = []
    w = W

    for i in range(n, 0, -1):
        if dp[i][w] != dp[i - 1][w]:
            selected.append(i - 1)
            w -= weights[i - 1]

    return df_group.iloc[selected].to_dict(orient="records")


# -------------------------------
# Scaling
# -------------------------------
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


# -------------------------------
# CLEAN VALUES (FIX YOUR BUG)
# -------------------------------
def clean_values(plan):
    for item in plan:
        item["Q_High"] = max(0, int(round(item["Q_High"])))
        item["Marks_High"] = max(0, int(round(item["Marks_High"])))
    return plan


# -------------------------------
# ADD RANGE
# -------------------------------
def add_ranges(plan):
    for item in plan:
        q = item["Q_High"]
        m = item["Marks_High"]

        item["Q_Low"] = max(0, q - 1)
        item["Q_High"] = q

        item["Marks_Low"] = max(0, m - 1)
        item["Marks_High"] = m

    return plan


# -------------------------------
# MAIN FUNCTION (IMPORTANT NAME)
# -------------------------------
def generate_gate_plan(days, hours):
    total_time = days * hours
    df = df_raw.copy()

    # -------------------------------
    # Clean
    # -------------------------------
    df["Time_required"] = pd.to_numeric(df["Time_required"], errors="coerce")
    df["Time_required"] = df["Time_required"].fillna(df["Time_required"].mean())

    # -------------------------------
    # Aggregate
    # -------------------------------
    df_agg = df.groupby(["Subject", "Chapter"]).agg({
        "Questions": "mean",
        "Time_required": "mean",
        "Priority": "mean"
    }).reset_index()

    df_agg.rename(columns={
        "Questions": "Total_Questions",
        "Time_required": "Total_time_required"
    }, inplace=True)

    df_agg.replace([np.inf, -np.inf], 0, inplace=True)
    df_agg.fillna(0, inplace=True)

    # -------------------------------
    # Normalize
    # -------------------------------
    TOTAL_Q = 65
    total_q_sum = df_agg["Total_Questions"].sum()

    if total_q_sum == 0:
        df_agg["Q_High"] = 0
    else:
        df_agg["Q_High"] = (
            df_agg["Total_Questions"] / total_q_sum
        ) * TOTAL_Q

    df_agg["Q_High"] = df_agg["Q_High"].clip(lower=0)

    # -------------------------------
    # Marks
    # -------------------------------
    df_agg["Marks_High"] = (df_agg["Q_High"] * 1.5).clip(lower=0)

    # -------------------------------
    # Score
    # -------------------------------
    df_agg["Score"] = (
        df_agg["Priority"] * df_agg["Q_High"]
    ) / (df_agg["Total_time_required"] + 1)

    df_agg["Score"] = df_agg["Score"].clip(lower=0)

    # -------------------------------
    # Split
    # -------------------------------
    core_df = df_agg[df_agg["Subject"] != "General Aptitude"]
    apt_df = df_agg[df_agg["Subject"] == "General Aptitude"]

    core_time = total_time * 0.85
    apt_time = total_time * 0.15

    # -------------------------------
    # Optimize
    # -------------------------------
    core_plan = knapsack_optimize(core_df, core_time)
    apt_plan = knapsack_optimize(apt_df, apt_time)

    # -------------------------------
    # Scale
    # -------------------------------
    core_plan = scale_plan(core_plan, 55, 85)
    apt_plan = scale_plan(apt_plan, 10, 15)

    # -------------------------------
    # 🔥 FIX (IMPORTANT)
    # -------------------------------
    core_plan = clean_values(core_plan)
    apt_plan = clean_values(apt_plan)

    # -------------------------------
    # Range
    # -------------------------------
    core_plan = add_ranges(core_plan)
    apt_plan = add_ranges(apt_plan)

    # -------------------------------
    # Sort
    # -------------------------------
    core_plan = sorted(core_plan, key=lambda x: x["Score"], reverse=True)
    apt_plan = sorted(apt_plan, key=lambda x: x["Score"], reverse=True)

    # -------------------------------
    # Response
    # -------------------------------
    return {
        "Core CS": core_plan,
        "Aptitude": apt_plan,
        "days": days,
        "hours": hours
    }