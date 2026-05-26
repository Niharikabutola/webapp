import { useState } from "react";
import "./InputForm.css";
import "../index.css";

function InputForm({ setData }) {
  const [days, setDays] = useState("");
  const [hours, setHours] = useState("");
  const [exam, setExam] = useState("GATE"); // Default 
  const [loading, setLoading] = useState(false);

  const generatePlan = async () => {
    if (!exam) {
      alert("Please select an exam!");
      return;
    }

    if (hours > 24) {
      alert("You cannot study more than 24 hours per day!");
      return;
    }

    if (hours <= 0 || days <= 0) {
      alert("Days and Hours must be greater than 0!");
      return;
    }

    try {
      setLoading(true);

      const res = await fetch("http://127.0.0.1:5000/plan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          exam: exam, 
          days: parseInt(days),
          hours: parseInt(hours)
        })
      });

      if (!res.ok) {
        throw new Error("Failed to fetch plan");
      }

      const data = await res.json();

      // keep hours + days for frontend
      setData({ ...data, hours, days });

    } catch (err) {
      console.error(err);
      alert("Something went wrong. Check backend.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="input-box">
      <h2>Enter Details</h2>

      <div className="form-row">
        <span>Number of remaining days:</span>
        <input
          type="number"
          placeholder="Enter days"
          value={days}
          onChange={(e) => setDays(e.target.value)}
        />
      </div>

      <div className="form-row">
        <span>Hours you can study daily:</span>
        <input
          type="number"
          placeholder="Enter hours"
          value={hours}
          onChange={(e) => setHours(e.target.value)}
        />
      </div>

      <div className="form-row">
        <span>Select your exam:</span>
        <select
          value={exam}
          onChange={(e) => setExam(e.target.value)}
        >
          <option value="GATE">GATE</option>
          <option value="NDA">NDA</option>
          <option value="CDS">CDS</option>
          <option value="SSC-CGL">SSC-CGL</option>
        </select>
      </div>

      <button onClick={generatePlan} disabled={loading}>
        {loading ? "Generating..." : "Generate Plan"}
      </button>
    </div>
  );
}

export default InputForm;