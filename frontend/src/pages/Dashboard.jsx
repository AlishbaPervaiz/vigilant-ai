// Purpose: Dashboard page. Every number/chart comes from GET /reports/summary (database-driven).
// Connects to: reportService, StatCard/ThreatChart/IncidentChart/RecentActivity, useFetch.
import { useFetch } from '../hooks/useFetch.js';
import reportService from '../services/reportService.js';
import Loader from '../components/common/Loader.jsx';
import StatCard from '../components/dashboard/StatCard.jsx';
import ThreatChart from '../components/dashboard/ThreatChart.jsx';
import IncidentChart from '../components/dashboard/IncidentChart.jsx';
import RecentActivity from '../components/dashboard/RecentActivity.jsx';
import Button from '../components/common/Button.jsx';

export default function Dashboard() {
  const { data, loading, error, refetch } = useFetch(() => reportService.getSummary(), []);

  if (loading) return <Loader label="Loading dashboard..." />;
  if (error) {
    return (
      <div className="alert alert-danger" role="alert">
        <div className="mb-2">{error}</div>
        <Button variant="outline" onClick={() => refetch().catch(() => undefined)}>Retry</Button>
      </div>
    );
  }

  const totals = data?.totals || {};
  return (
    <div>
      <div className="row g-3 mb-4">
        <div className="col-12 col-sm-6 col-xl-3"><StatCard title="Total network events" value={totals.networkEvents} icon="≋" /></div>
        <div className="col-12 col-sm-6 col-xl-3"><StatCard title="Threat detections" value={totals.threatDetections} subtitle="Non-BENIGN predictions" icon="◎" /></div>
        <div className="col-12 col-sm-6 col-xl-3"><StatCard title="Open incidents" value={totals.openIncidents} icon="⚑" /></div>
        <div className="col-12 col-sm-6 col-xl-3"><StatCard title="Resolved incidents" value={totals.resolvedIncidents} icon="✓" /></div>
      </div>
      <div className="row g-3">
        <div className="col-12 col-xl-6">
          <div className="card h-100">
            <div className="card-header fw-semibold">Threat categories (predictions)</div>
            <div className="card-body"><ThreatChart data={data?.threatCategories || []} /></div>
          </div>
        </div>
        <div className="col-12 col-xl-6">
          <div className="card h-100">
            <div className="card-header fw-semibold">Incidents by status</div>
            <div className="card-body"><IncidentChart data={data?.incidentsByStatus || []} /></div>
          </div>
        </div>
        <div className="col-12">
          <div className="card">
            <div className="card-header fw-semibold">Recent activity</div>
            <div className="card-body">
              <RecentActivity audit={data?.recentActivity || []} events={data?.recentEvents || []} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
