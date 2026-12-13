// Purpose: Frontend constants mirroring backend enums (roles, incident statuses/severities, threat labels).
// Connects to: Sidebar/RoleRoute (roles), StatusBadge, filters, IncidentForm, ThreatAnalysis severity suggestions.
// These strings must stay in sync with backend/src/common/constants.ts and the dataset schema classes.

export const ROLES = {
  ADMIN: 'Administrator',
  ANALYST: 'Security Analyst',
  VIEWER: 'Viewer',
};

export const INCIDENT_STATUSES = ['open', 'investigating', 'resolved', 'closed', 'reopened'];

export const INCIDENT_SEVERITIES = ['low', 'medium', 'high', 'critical'];

// Threat/prediction labels produced by the model (see ai-service feature_schema.json classes).
export const THREAT_LABELS = ['BENIGN', 'Botnet', 'DoS', 'Infiltration', 'PortScan'];

// Application rule (documented in docs/architecture.md): suggested severity when an analyst
// creates an incident from a prediction. This is a UI suggestion only - the analyst can change it.
export const SUGGESTED_SEVERITY_BY_LABEL = {
  BENIGN: 'low',
  PortScan: 'medium',
  Botnet: 'high',
  Infiltration: 'high',
  DoS: 'critical',
};

export const TOKEN_STORAGE_KEY = 'vigilant_token';
