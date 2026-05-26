import { useState } from "react";
import InputForm from "./components/InputForm";
import PlanSection from "./components/PlanSection";
import "./app.css";

function App() {
  const [data, setData] = useState(null);

  return (
    <div className="app">
      <InputForm setData={setData} />

      {data && (
        <>
          {Object.keys(data)
            .filter((key) => key !== "hours" && key !== "days")
            .map((section, index) => (
              <PlanSection
                key={index}
                title={section + " Plan"}
                data={data[section]}
                hours={data.hours}
                startDay={1}
                totalDays={data.days}
              />
            ))}
        </>
      )}
    </div>
  );
}

export default App;