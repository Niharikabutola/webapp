import "./Card.css";

function Card({ item, hours }) {
  const lowDays = Math.floor(item.Total_time_required / hours);
  const highDays = Math.ceil(item.Total_time_required / hours);

  const dayRange =
    lowDays === highDays ? `${lowDays}` : `${lowDays} - ${highDays}`;

  return (
    <div className="card">
      <h3 className="title">{item.Chapter}</h3>

      <table className="card-table">
        <tbody>
          <tr>
            <td>📘 Questions</td>
            <td>{item.Q_Low} - {item.Q_High}</td>
          </tr>
          <tr>
            <td>🎯 Marks</td>
            <td>{item.Marks_Low} - {item.Marks_High}</td>
          </tr>
          <tr>
            <td>⏱ Time Required</td>
            <td>{item.Total_time_required} hrs</td>
          </tr>
          <tr>
            <td>📅 Days Needed</td>
            <td>{dayRange} days</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export default Card;