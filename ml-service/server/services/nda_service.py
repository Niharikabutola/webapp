import pandas as pd

df = pd.read_csv("datasets/final_csv_for_nda.csv")

df["Total_time_required"] = pd.to_numeric(df["Total_time_required"], errors="coerce")
df["Total_time_required"] = df["Total_time_required"].fillna(df["Total_time_required"].mean())


def add_marks(df):
    df = df.copy()

    df["Per_Exam_Q"] = df["Avg_Question(past-10-year)"] / 2

    df["Q_Low"] = df["Per_Exam_Q"].astype(int)
    df["Q_High"] = df["Q_Low"] + 1

    df.loc[df["Subject"] == "Maths", "Marks_Low"] = df["Q_Low"] * 2.5
    df.loc[df["Subject"] == "Maths", "Marks_High"] = df["Q_High"] * 2.5

    df.loc[df["Subject"] == "GAT", "Marks_Low"] = df["Q_Low"] * 4
    df.loc[df["Subject"] == "GAT", "Marks_High"] = df["Q_High"] * 4

    return df


def knapsack(df, max_time):
    n = len(df)
    max_time = int(max_time)

    dp = [[0]*(max_time+1) for _ in range(n+1)]

    for i in range(1, n+1):
        time = int(df.iloc[i-1]["Total_time_required"])
        marks = df.iloc[i-1]["Marks_High"]

        for t in range(max_time+1):
            if time <= t:
                dp[i][t] = max(dp[i-1][t], dp[i-1][t-time] + marks)
            else:
                dp[i][t] = dp[i-1][t]

    result = []
    t = max_time

    for i in range(n, 0, -1):
        if dp[i][t] != dp[i-1][t]:
            row = df.iloc[i-1]
            result.append(row.to_dict())
            t -= int(row["Total_time_required"])

    return result


def generate_nda_plan(days, hours):
    total_time = days * hours

    maths_df = df[df["Subject"] == "Maths"].copy()
    gat_df = df[df["Subject"] == "GAT"].copy()

    maths_df = add_marks(maths_df)
    gat_df = add_marks(gat_df)

    maths_score = maths_df["Marks_High"].sum()
    gat_score = gat_df["Marks_High"].sum()

    maths_time = total_time * (maths_score / (maths_score + gat_score))
    gat_time = total_time * (gat_score / (maths_score + gat_score))

    maths_plan = knapsack(maths_df, maths_time)
    gat_plan = knapsack(gat_df, gat_time)

    return {
        "Maths": sorted(maths_plan, key=lambda x: x["Marks_High"], reverse=True),
        "GAT": sorted(gat_plan, key=lambda x: x["Marks_High"], reverse=True),
        "days": days,
        "hours": hours
    }