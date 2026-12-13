// Purpose: Bar chart of prediction counts per threat category (from /reports/summary threatCategories).
// Connects to: Dashboard page. Uses Recharts; empty data shows an explicit empty state.
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export default function ThreatChart({ data = [] }) {
  if (!data.length) {
    return <p className="text-muted mb-0">No predictions yet. Upload a CSV and run analysis to see threat categories.</p>;
  }
  const chartData = data.map((item) => ({ name: item.label, count: item.count }));
  return (
    <div style={{ width: '100%', height: 280 }}>
      <ResponsiveContainer>
        <BarChart data={chartData} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="name" />
          <YAxis allowDecimals={false} />
          <Tooltip />
          <Bar dataKey="count" name="Predictions" fill="#1f6fd6" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
