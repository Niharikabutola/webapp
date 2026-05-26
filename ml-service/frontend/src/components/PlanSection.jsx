import Card from "./Card";
import Summary from "./Summary";
import "./PlanSection.css";

function PlanSection({ title, data = [], hours, startDay, totalDays }) {
  let currentDay = startDay;

  let totalQLow = 0;
  let totalQHigh = 0;

  let totalMarksLow = 0;
  let totalMarksHigh = 0;

  let totalTime = 0;

  let cards = [];

  if (!data || data.length === 0) {
    return (
      <div className="section-container">
        <h2 className="section-title">{title}</h2>
        <p style={{ textAlign: "center" }}>No data available</p>
      </div>
    );
  }

  for (let i = 0; i < data.length; i++) {
    const item = data[i];

    const timeRequired = item.Total_time_required || 0;

    const qLow = item.Q_Low || 0;
    const qHigh = item.Q_High || 0;

    const mLow = item.Marks_Low || 0;
    const mHigh = item.Marks_High || 0;

    const daysNeeded =
      hours > 0 ? Math.ceil(timeRequired / hours) : 0;

    if (currentDay + daysNeeded - 1 > totalDays) break;

    cards.push(
      <Card
        key={i}
        item={item}
        startDay={currentDay}
        daysNeeded={daysNeeded}
        hours={hours}
      />
    );

    currentDay += daysNeeded;

    // ✅ RANGE SUM
    totalQLow += qLow;
    totalQHigh += qHigh;

    totalMarksLow += mLow;
    totalMarksHigh += mHigh;

    totalTime += timeRequired;
  }

  return (
    <div className="section-container">
      <h2 className="section-title">{title}</h2>

      <div className="card-grid">{cards}</div>

      <Summary
        totalQLow={Math.round(totalQLow)}
        totalQHigh={Math.round(totalQHigh)}
        totalMarksLow={Math.round(totalMarksLow)}
        totalMarksHigh={Math.round(totalMarksHigh)}
        totalTime={Math.round(totalTime)}
        hours={hours}
      />
    </div>
  );
}

export default PlanSection;