// Purpose: Bar chart of incident counts per status (from /reports/summary incidentsByStatus).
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

export default function IncidentChart({ data = [] }) {
  if (!data.length) {
    return <p className="text-muted mb-0">No incidents yet. Create one from Network Events or Threat Analysis.</p>;
  }
  const chartData = data.map((item) => ({ name: item.status, count: item.count }));
  return (
    <div style={{ width: '100%', height: 280 }}>
      <ResponsiveContainer>
        <BarChart data={chartData} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="name" />
          <YAxis allowDecimals={false} />
          <Tooltip />
          <Bar dataKey="count" name="Incidents" fill="#123a6d" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
