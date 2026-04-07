import {
  Chart as ChartJS,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Tooltip,
  Legend
} from "chart.js";
import { Line } from "react-chartjs-2";

ChartJS.register(LineElement, PointElement, LinearScale, CategoryScale, Tooltip, Legend);

export default function LiveSignalChart({ series, title = "Gyro gx" }) {
  const labels = series.map((p) => {
    // show seconds relative to newest point
    return (p.tRelSec ?? 0).toFixed(2);
  });

  const data = {
    labels,
    datasets: [
      {
        label: title,
        data: series.map((p) => p.y),
        borderColor: "rgba(99, 102, 241, 1)",
        backgroundColor: "rgba(99, 102, 241, 0.15)",
        tension: 0.2,
        pointRadius: 0
      }
    ]
  };

  const options = {
    responsive: true,
    animation: false,
    plugins: {
      legend: { display: false },
      tooltip: { mode: "index", intersect: false }
    },
    scales: {
      x: {
        title: { display: true, text: "time (s, recent)" },
        ticks: { maxTicksLimit: 6 }
      },
      y: {
        title: { display: true, text: "deg/s" },
        ticks: { maxTicksLimit: 6 }
      }
    }
  };

  return (
    <div className="card">
      <div className="card-title">Live gyro</div>
      <div className="chartWrap">
        <Line data={data} options={options} />
      </div>
    </div>
  );
}

