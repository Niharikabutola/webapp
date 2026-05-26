import "./Summary.css";

function Summary({
  totalQLow,
  totalQHigh,
  totalMarksLow,
  totalMarksHigh,
  totalTime,
  hours
}) {
  return (
    <div className="summary-bar">
      <div>📘 Total Questions: {totalQLow} – {totalQHigh}</div>
      <div>🎯 Total Marks: {totalMarksLow} – {totalMarksHigh}</div>
      <div>
        ⏱ Total Time: {totalTime} hrs [{(totalTime / hours).toFixed(2)} Days]
      </div>
    </div>
  );
}

export default Summary;