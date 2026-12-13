// Purpose: Controlled filter bar for the events list (search, prediction category, protocol, port, dates).
// Connects to: NetworkEvents page (owns filter state and refetching). Purely presentational.
import { THREAT_LABELS } from '../../utils/constants.js';

export default function EventFilters({ filters, onChange }) {
  const set = (name) => (event) => onChange({ ...filters, [name]: event.target.value });
  return (
    <form className="row g-2" onSubmit={(e) => e.preventDefault()}>
      <div className="col-12 col-md-3">
        <label className="form-label" htmlFor="event-search">Search</label>
        <input id="event-search" className="form-control" placeholder="IP, label, protocol..." value={filters.search || ''} onChange={set('search')} />
      </div>
      <div className="col-6 col-md-2">
        <label className="form-label" htmlFor="event-label">Prediction</label>
        <select id="event-label" className="form-select" value={filters.predictedLabel || ''} onChange={set('predictedLabel')}>
          <option value="">All</option>
          {THREAT_LABELS.map((label) => (
            <option key={label} value={label}>{label}</option>
          ))}
        </select>
      </div>
      <div className="col-6 col-md-2">
        <label className="form-label" htmlFor="event-protocol">Protocol</label>
        <input id="event-protocol" className="form-control" placeholder="TCP / UDP" value={filters.protocol || ''} onChange={set('protocol')} />
      </div>
      <div className="col-6 col-md-2">
        <label className="form-label" htmlFor="event-port">Destination port</label>
        <input id="event-port" className="form-control" inputMode="numeric" placeholder="443" value={filters.destinationPort || ''} onChange={set('destinationPort')} />
      </div>
      <div className="col-6 col-md-3 col-lg-3">
        <label className="form-label" htmlFor="event-from">From</label>
        <input id="event-from" type="date" className="form-control" value={filters.dateFrom || ''} onChange={set('dateFrom')} />
      </div>
      <div className="col-6 col-md-3">
        <label className="form-label" htmlFor="event-to">To</label>
        <input id="event-to" type="date" className="form-control" value={filters.dateTo || ''} onChange={set('dateTo')} />
      </div>
    </form>
  );
}
